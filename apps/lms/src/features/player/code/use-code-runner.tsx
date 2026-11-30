"use client"

import { lmsRuntimesQuery, type CodeRuntime } from "@ihsp/api"
import { useQuery } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  MISSING_RESULT,
  PILOT_RUNTIMES,
  RuntimeMissingError,
  STOPPED_RESULT,
  appendOutput,
  compileRequest,
  isRunnable,
  runRequest,
  runtimeAsset,
  runtimeKey,
  type RunResult,
  type RunnerMessage,
  type RunnerTest,
  type RuntimeAsset,
} from "../utils/code-runner"
import { runnerHost, whenIdle, type WarmStatus } from "./runner-host"

export type RunPhase = "idle" | "loading" | "running" | "done"

export type RunState = {
  phase: RunPhase
  stdout: string
  stderr: string
  truncated: boolean
  result: RunResult | null
  /** The block's runtime being prepared ahead of the first run ("loading") or ready to run at once. */
  warm?: WarmStatus
}

export type RunOptions = { source: string; stdin: string; timeLimitMs: number; tests?: RunnerTest[] }

const IDLE: RunState = { phase: "idle", stdout: "", stderr: "", truncated: false, result: null }

type Pending =
  | { kind: "run"; id: string; resolve: (result: RunResult) => void }
  | { kind: "compile"; id: string; resolve: (wasm: Uint8Array) => void; reject: (error: Error) => void }

/**
 * The code runner of one block on the tab's shared runner frame (runner-host.ts). The block's runtime, from
 * GET /v1/lms/runtimes, starts loading in idle time once the block is shown, so the first Run does not wait for the
 * download; later runs and other blocks of the same runtime reuse the started runtime.
 */
export function useCodeRunner(title: string, runtime: CodeRuntime) {
  const runtimes = useQuery(lmsRuntimesQuery())
  const [state, setState] = useState<RunState>(IDLE)
  const [warm, setWarm] = useState<WarmStatus>("idle")
  const pending = useRef<Pending | null>(null)
  /** The stdout of the run in flight, so its result can carry it (state updates land a render later). */
  const stdoutRef = useRef("")
  const installed = useRef(runtimes)
  installed.current = runtimes

  // Warm-up: the runtime of a shown block is loaded while the learner reads the task.
  const list = runtimes.data
  useEffect(() => {
    if (!isRunnable(runtime) || !list) return
    const asset = runtimeAsset(runtime, list, window.location.origin)
    if (asset === "missing") return setWarm("idle")
    if (asset === null) return setWarm("ready")
    const host = runnerHost()
    const key = runtimeKey(runtime, asset)
    setWarm(host.warmStatus(key))
    const off = host.onWarm(key, setWarm)
    const cancel = whenIdle(() => host.warm(title, runtime, asset))
    return () => {
      off()
      cancel()
    }
  }, [list, runtime, title])

  /** Settles whatever is in flight: a run as stopped, a compile as an error. */
  const settle = useCallback(() => {
    const job = pending.current
    pending.current = null
    if (!job) return
    runnerHost().release(job.id)
    if (job.kind === "run") job.resolve(STOPPED_RESULT)
    else job.reject(new Error("stopped"))
  }, [])

  // A block that goes away stops its run (the shared frame and its runtimes stay).
  useEffect(
    () => () => {
      const job = pending.current
      if (!job) return
      pending.current = null
      runnerHost().stop(job.id)
    },
    [],
  )

  const onMessage = useCallback((message: RunnerMessage) => {
    const job = pending.current
    if (!job || !("id" in message) || job.id !== message.id) return
    if (message.kind === "compiled") {
      if (job.kind !== "compile") return
      pending.current = null
      if (message.wasm) job.resolve(message.wasm)
      else job.reject(new Error(message.error ?? "Compilation failed"))
      return
    }
    if (job.kind !== "run") return
    if (message.kind === "status") {
      setState((current) => ({ ...current, phase: message.status }))
    } else if (message.kind === "output") {
      if (message.stream === "stdout") stdoutRef.current = appendOutput(stdoutRef.current, message.text).text
      setState((current) => {
        const isOut = message.stream === "stdout"
        const next = appendOutput(isOut ? current.stdout : current.stderr, message.text)
        const truncated = current.truncated || next.truncated
        return isOut ? { ...current, stdout: next.text, truncated } : { ...current, stderr: next.text, truncated }
      })
    } else if (message.kind === "result") {
      const { kind: _kind, id: _id, ...result } = message
      pending.current = null
      setState((current) => ({ ...current, phase: "done", truncated: current.truncated || result.truncated, result }))
      job.resolve({ ...result, stdout: stdoutRef.current })
    }
  }, [])

  /** A run or compile of another block replaced this one's in the shared frame. */
  const superseded = useCallback((id: string) => {
    const job = pending.current
    if (!job || job.id !== id) return
    pending.current = null
    if (job.kind === "run") {
      setState((current) => ({ ...current, phase: "done", result: STOPPED_RESULT }))
      job.resolve(STOPPED_RESULT)
    } else job.reject(new Error("stopped"))
  }, [])

  /** The asset of this block's runtime once the list is known; "missing" when it is not installed. */
  const resolveAsset = useCallback(async (): Promise<RuntimeAsset | null | "missing"> => {
    if (!isRunnable(runtime)) return "missing"
    const query = installed.current
    const found = query.data ?? (await query.refetch()).data ?? []
    return runtimeAsset(runtime, found, window.location.origin)
  }, [runtime])

  const run = useCallback(
    async ({ source, stdin, timeLimitMs, tests = [] }: RunOptions): Promise<RunResult> => {
      // A newer run (or Reset) supersedes the previous one: settle it so no caller waits forever.
      settle()
      setState({ ...IDLE, phase: "loading" })
      const asset = await resolveAsset()
      if (asset === "missing" || !isRunnable(runtime)) {
        setState({ ...IDLE, phase: "done", result: MISSING_RESULT })
        return MISSING_RESULT
      }
      settle()
      const id = crypto.randomUUID()
      const { promise, resolve } = Promise.withResolvers<RunResult>()
      stdoutRef.current = ""
      pending.current = { kind: "run", id, resolve }
      void runnerHost().start(
        title,
        { id, onMessage, onSuperseded: () => superseded(id) },
        runRequest(id, runtime, asset, source, stdin, tests, timeLimitMs),
      )
      return promise
    },
    [onMessage, resolveAsset, runtime, settle, superseded, title],
  )

  /** Compiles C/C++ to a wasm32-wasi module in the frame (for isolated grading); throws on a compile error. */
  const compileWasm = useCallback(
    async (source: string, lang: "c" | "cpp"): Promise<Uint8Array> => {
      const found = installed.current.data ?? (await installed.current.refetch()).data ?? []
      const asset = runtimeAsset(lang, found, window.location.origin)
      if (asset === "missing" || asset === null) throw new RuntimeMissingError(lang)
      settle()
      const id = crypto.randomUUID()
      const { promise, resolve, reject } = Promise.withResolvers<Uint8Array>()
      pending.current = { kind: "compile", id, resolve, reject }
      void runnerHost().start(
        title,
        { id, onMessage, onSuperseded: () => superseded(id) },
        compileRequest(id, lang, asset, source),
      )
      return promise
    },
    [onMessage, settle, superseded, title],
  )

  const stop = useCallback(() => {
    const job = pending.current
    if (!job) return
    // The frame terminates the worker (an endless loop cannot be interrupted otherwise) and starts the runtime again.
    runnerHost().stop(job.id)
    settle()
    setState((current) => ({ ...current, phase: "done", result: STOPPED_RESULT }))
  }, [settle])

  const reset = useCallback(() => {
    settle()
    setState(IDLE)
  }, [settle])

  const view = useMemo<RunState>(() => ({ ...state, warm }), [state, warm])

  return {
    state: view,
    status: view.phase,
    output: { stdout: view.stdout, stderr: view.stderr },
    run,
    stop,
    reset,
    compileWasm,
    /** The runner frame is shared by the tab (runner-host.ts); blocks render nothing for it. */
    frame: null,
    pilot: isRunnable(runtime) && PILOT_RUNTIMES.includes(runtime),
  }
}
