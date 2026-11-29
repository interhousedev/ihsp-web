"use client"

import { lmsRuntimesQuery, type CodeRuntime } from "@ihsp/api"
import { useQuery } from "@tanstack/react-query"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  CODE_RUNNER_PAGE,
  CODE_RUNNER_SANDBOX,
  MISSING_RESULT,
  PILOT_RUNTIMES,
  RuntimeMissingError,
  STOPPED_RESULT,
  appendOutput,
  compileRequest,
  isRunnable,
  parseRunnerMessage,
  runRequest,
  runtimeAsset,
  type RunResult,
  type RunnerTest,
  type RuntimeAsset,
} from "../utils/code-runner"

export type RunPhase = "idle" | "loading" | "running" | "done"

export type RunState = {
  phase: RunPhase
  stdout: string
  stderr: string
  truncated: boolean
  result: RunResult | null
}

export type RunOptions = { source: string; stdin: string; timeLimitMs: number; tests?: RunnerTest[] }

const IDLE: RunState = { phase: "idle", stdout: "", stderr: "", truncated: false, result: null }

type Pending =
  | { kind: "run"; id: string; resolve: (result: RunResult) => void }
  | { kind: "compile"; id: string; resolve: (wasm: Uint8Array) => void; reject: (error: Error) => void }

/**
 * The sandboxed runner frame of one code block. The frame is created on the first run and kept while the block is
 * shown; the runtime it needs comes from GET /v1/lms/runtimes and is loaded by the frame on demand. `stop` destroys
 * the frame (and every worker in it) and makes a fresh one for the next run.
 */
export function useCodeRunner(title: string, runtime: CodeRuntime) {
  const runtimes = useQuery(lmsRuntimesQuery())
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const [frameKey, setFrameKey] = useState(0)
  const [mounted, setMounted] = useState(false)
  const [state, setState] = useState<RunState>(IDLE)
  const ready = useRef<PromiseWithResolvers<void> | null>(null)
  const pending = useRef<Pending | null>(null)
  const installed = useRef(runtimes)
  installed.current = runtimes

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const message = parseRunnerMessage(event, frameRef.current?.contentWindow)
      if (!message) return
      if (message.kind === "hello") {
        ready.current?.resolve()
        return
      }
      const job = pending.current
      if (!job || job.id !== message.id) return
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
        job.resolve(result)
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  /** Settles whatever is in flight: a run as stopped, a compile as an error. */
  const settle = useCallback(() => {
    const job = pending.current
    pending.current = null
    if (!job) return
    if (job.kind === "run") job.resolve(STOPPED_RESULT)
    else job.reject(new Error("stopped"))
  }, [])

  /** The asset of this block's runtime once the list is known; "missing" when it is not installed. */
  const resolveAsset = useCallback(async (): Promise<RuntimeAsset | null | "missing"> => {
    if (!isRunnable(runtime)) return "missing"
    const query = installed.current
    const list = query.data ?? (await query.refetch()).data ?? []
    return runtimeAsset(runtime, list, window.location.origin)
  }, [runtime])

  const frameWindow = useCallback(async () => {
    if (!ready.current) {
      ready.current = Promise.withResolvers<void>()
      setMounted(true)
    }
    await ready.current.promise
    return frameRef.current?.contentWindow ?? null
  }, [])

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
      const target = await frameWindow()
      const id = crypto.randomUUID()
      const { promise, resolve } = Promise.withResolvers<RunResult>()
      settle()
      pending.current = { kind: "run", id, resolve }
      // The frame has an opaque origin, so it cannot be addressed by origin; only this frame window receives it.
      target?.postMessage(runRequest(id, runtime, asset, source, stdin, tests, timeLimitMs), "*")
      return promise
    },
    [frameWindow, resolveAsset, runtime, settle],
  )

  /** Compiles C/C++ to a wasm32-wasi module in the frame (for isolated grading); throws on a compile error. */
  const compileWasm = useCallback(
    async (source: string, lang: "c" | "cpp"): Promise<Uint8Array> => {
      const list = installed.current.data ?? (await installed.current.refetch()).data ?? []
      const asset = runtimeAsset(lang, list, window.location.origin)
      if (asset === "missing" || asset === null) throw new RuntimeMissingError(lang)
      const target = await frameWindow()
      settle()
      const id = crypto.randomUUID()
      const { promise, resolve, reject } = Promise.withResolvers<Uint8Array>()
      pending.current = { kind: "compile", id, resolve, reject }
      target?.postMessage(compileRequest(id, lang, asset, source), "*")
      return promise
    },
    [frameWindow, settle],
  )

  const stop = useCallback(() => {
    if (!pending.current) return
    settle()
    // Dropping the frame terminates every worker in it; the next run makes a fresh one.
    ready.current = null
    setMounted(false)
    setFrameKey((key) => key + 1)
    setState((current) => ({ ...current, phase: "done", result: STOPPED_RESULT }))
  }, [settle])

  const reset = useCallback(() => {
    settle()
    setState(IDLE)
  }, [settle])

  const frame = mounted ? (
    <iframe
      key={frameKey}
      ref={frameRef}
      src={CODE_RUNNER_PAGE}
      sandbox={CODE_RUNNER_SANDBOX}
      title={title}
      referrerPolicy="no-referrer"
      className="hidden"
      data-code-runner
    />
  ) : null

  return {
    state,
    status: state.phase,
    output: { stdout: state.stdout, stderr: state.stderr },
    run,
    stop,
    reset,
    compileWasm,
    frame,
    pilot: isRunnable(runtime) && PILOT_RUNTIMES.includes(runtime),
  }
}
