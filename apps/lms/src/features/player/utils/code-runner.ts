import type { ActiveRuntime, CodeRuntime } from "@ihsp/api"

/**
 * The code runner frame (apps/lms/public/code-runner/runner.{html,js}): learner code runs in Web Workers inside an
 * iframe with exactly this sandbox (scripts only, opaque origin), never on the server and never in the LMS page.
 * The runtimes themselves (Pyodide, sql.js, YoWASP clang, WebR, xeus-haskell) are installed by administrators and
 * listed by GET /v1/lms/runtimes; the page passes the URL of the needed one with every request.
 */
export const CODE_RUNNER_PAGE = "/code-runner/runner.html"
export const CODE_RUNNER_SANDBOX = "allow-scripts"
export const CODE_MESSAGE = "ihsp-code"
/** Output kept per run (the frame caps at the same size). */
export const OUTPUT_CAP = 64 * 1024
/** The largest WebAssembly module the frame may hand back from compileWasm. */
export const WASM_CAP = 16 * 1024 * 1024
export const MIN_TIME_LIMIT_MS = 1000
export const MAX_TIME_LIMIT_MS = 60_000
const MAX_TESTS = 30
const MAX_MESSAGE = 4_000
const MAX_STDIN = 64 * 1024

/** Runtimes the frame executes; `web` and `validate` are rendered by WebPreview and ValidatePanel instead. */
export type RunnableRuntime = Exclude<CodeRuntime, "web" | "validate">
export const RUNNABLE_RUNTIMES: readonly RunnableRuntime[] = ["javascript", "sql", "python", "c", "cpp", "r", "haskell"]
export const isRunnable = (runtime: CodeRuntime): runtime is RunnableRuntime =>
  (RUNNABLE_RUNTIMES as readonly string[]).includes(runtime)

/** The installed package each runtime needs (`null`: built into the browser). */
export const RUNTIME_PACKAGE: Record<RunnableRuntime, string | null> = {
  javascript: null,
  python: "pyodide",
  sql: "sqljs",
  c: "clang",
  cpp: "clang",
  r: "webr",
  haskell: "xeus-haskell",
}

/** Runtimes offered as a pilot: the UI labels them and their failures are reported as such. */
export const PILOT_RUNTIMES: readonly RunnableRuntime[] = ["haskell"]

/** Where the frame loads a runtime from: an absolute same-origin directory URL and the loader file in it. */
export type RuntimeAsset = { base: string; entry: string }

/**
 * The asset of a runtime from the GET /v1/lms/runtimes list: `null` for JavaScript (nothing to load), "missing"
 * when the package is not installed. `origin` resolves a relative `base_url`.
 */
export function runtimeAsset(
  runtime: RunnableRuntime,
  installed: readonly ActiveRuntime[],
  origin: string,
): RuntimeAsset | null | "missing" {
  const name = RUNTIME_PACKAGE[runtime]
  if (name === null) return null
  const found = installed.find((item) => item.runtime === name)
  if (!found || !found.entry || !found.base_url) return "missing"
  const base = new URL(found.base_url.endsWith("/") ? found.base_url : `${found.base_url}/`, origin)
  // The frame only accepts runtimes of its own origin; anything else counts as not installed.
  if (base.origin !== new URL(origin).origin || found.entry.includes("..") || found.entry.startsWith("/")) {
    return "missing"
  }
  return { base: base.href, entry: found.entry }
}

export type RunnerTest = { id: string; name: string; code: string; stdin: string; expected_stdout: string }

export type RunRequest = {
  type: typeof CODE_MESSAGE
  kind: "run"
  id: string
  runtime: RunnableRuntime
  asset: RuntimeAsset | null
  code: string
  stdin: string
  tests: RunnerTest[]
  timeLimitMs: number
}

export type CompileRequest = {
  type: typeof CODE_MESSAGE
  kind: "compile"
  id: string
  runtime: "c" | "cpp"
  asset: RuntimeAsset
  code: string
}

export type TestOutcome = { id: string; passed: boolean; message: string }

export type RunResult = {
  error: string | null
  timedOut: boolean
  /** Ended by Stop (or superseded by a newer run). */
  stopped: boolean
  /** The runtime is not installed on the server. */
  missingRuntime: boolean
  truncated: boolean
  tests: TestOutcome[]
  /** The program's stdout of this run (capped like the console), filled in by the runner hook. */
  stdout?: string
}

export const EMPTY_RESULT: RunResult = {
  error: null,
  timedOut: false,
  stopped: false,
  missingRuntime: false,
  truncated: false,
  tests: [],
}
export const STOPPED_RESULT: RunResult = { ...EMPTY_RESULT, stopped: true }
export const MISSING_RESULT: RunResult = { ...EMPTY_RESULT, missingRuntime: true }

/** The message key (namespace `codeRunner`) of the outcome a run ended with, or null for an ordinary result. */
export function runMessageKey(result: RunResult): "timedOut" | "stopped" | "runtimeMissing" | null {
  if (result.missingRuntime) return "runtimeMissing"
  if (result.timedOut) return "timedOut"
  if (result.stopped) return "stopped"
  return null
}

/** Thrown by compileWasm when clang is not installed. */
export class RuntimeMissingError extends Error {
  constructor(runtime: string) {
    super(`The ${runtime} runtime is not installed`)
    this.name = "RuntimeMissingError"
  }
}

export type RunnerMessage =
  | { kind: "hello" }
  | { kind: "status"; id: string; status: "loading" | "running" }
  | { kind: "output"; id: string; stream: "stdout" | "stderr"; text: string }
  | { kind: "compiled"; id: string; wasm: Uint8Array | null; error: string | null }
  | ({ kind: "result"; id: string } & RunResult)
  | { kind: "warmed"; id: string; ok: boolean; error: string | null }

/** Asks the frame to download and start a runtime ahead of the first run (no learner code is involved). */
export type WarmRequest = {
  type: typeof CODE_MESSAGE
  kind: "warm"
  id: string
  runtime: RunnableRuntime
  asset: RuntimeAsset
}

/** Asks the frame to end the request in progress (its runtime worker is terminated and started again). */
export type StopRequest = { type: typeof CODE_MESSAGE; kind: "stop" }

export function warmRequest(id: string, runtime: RunnableRuntime, asset: RuntimeAsset): WarmRequest {
  return { type: CODE_MESSAGE, kind: "warm", id, runtime, asset }
}

export const STOP_REQUEST: StopRequest = { type: CODE_MESSAGE, kind: "stop" }

/**
 * The identity of a loaded runtime: its package and its versioned location (`/v1/lms/runtimes/<name>/<version>/`).
 * C and C++ share clang. A new version is a new key, so it is loaded again instead of reusing the old worker; the
 * files themselves stay in the browser's HTTP cache under their versioned, immutable URLs.
 */
export function runtimeKey(runtime: RunnableRuntime, asset: RuntimeAsset | null): string {
  const name = RUNTIME_PACKAGE[runtime]
  return name === null || asset === null ? runtime : `${name}|${asset.base}${asset.entry}`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const shortString = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max

export const clampTimeLimit = (ms: number) =>
  Math.min(MAX_TIME_LIMIT_MS, Math.max(MIN_TIME_LIMIT_MS, Math.round(Number.isFinite(ms) ? ms : 5000)))

/** The run message for the frame; the time limit is clamped to what a block allows (1..60 s). */
export function runRequest(
  id: string,
  runtime: RunnableRuntime,
  asset: RuntimeAsset | null,
  code: string,
  stdin: string,
  tests: RunnerTest[],
  timeLimitMs: number,
): RunRequest {
  return {
    type: CODE_MESSAGE,
    kind: "run",
    id,
    runtime,
    asset,
    code,
    stdin: stdin.slice(0, MAX_STDIN),
    tests: tests
      .filter((test) => test.code.trim() !== "" || test.expected_stdout !== "")
      .slice(0, MAX_TESTS)
      .map((test) => ({
        id: test.id,
        name: test.name,
        code: test.code,
        stdin: test.stdin.slice(0, MAX_STDIN),
        expected_stdout: test.expected_stdout,
      })),
    timeLimitMs: clampTimeLimit(timeLimitMs),
  }
}

export function compileRequest(id: string, runtime: "c" | "cpp", asset: RuntimeAsset, code: string): CompileRequest {
  return { type: CODE_MESSAGE, kind: "compile", id, runtime, asset, code }
}

/**
 * A message of the runner frame, rebuilt field by field, or null. Only messages whose source is our frame and whose
 * origin is "null" (the opaque origin of the sandbox) count: another frame or window cannot forge a result.
 */
export function parseRunnerMessage(
  event: Pick<MessageEvent, "data" | "origin" | "source">,
  frame: Window | null | undefined,
): RunnerMessage | null {
  if (!frame || event.source !== frame || event.origin !== "null") return null
  const data = event.data
  if (!isRecord(data) || data.type !== CODE_MESSAGE) return null
  if (data.kind === "hello") return { kind: "hello" }
  if (!shortString(data.id, 64) || data.id === "") return null
  const id = data.id
  switch (data.kind) {
    case "status":
      return data.status === "loading" || data.status === "running" ? { kind: "status", id, status: data.status } : null
    case "warmed":
      return {
        kind: "warmed",
        id,
        ok: data.ok === true,
        error: shortString(data.error, MAX_MESSAGE) ? data.error : null,
      }
    case "output":
      if ((data.stream !== "stdout" && data.stream !== "stderr") || !shortString(data.text, OUTPUT_CAP)) return null
      return { kind: "output", id, stream: data.stream, text: data.text }
    case "compiled": {
      const wasm = data.wasm instanceof Uint8Array && data.wasm.byteLength <= WASM_CAP ? data.wasm : null
      const error = shortString(data.error, MAX_MESSAGE) ? data.error : null
      if (wasm === null && error === null) return { kind: "compiled", id, wasm: null, error: "Compilation failed" }
      return { kind: "compiled", id, wasm, error: wasm ? null : error }
    }
    case "result": {
      if (!Array.isArray(data.tests) || data.tests.length > MAX_TESTS) return null
      const tests: TestOutcome[] = []
      for (const test of data.tests) {
        if (!isRecord(test) || !shortString(test.id, 64) || typeof test.passed !== "boolean") return null
        tests.push({
          id: test.id,
          passed: test.passed,
          message: shortString(test.message, MAX_MESSAGE) ? test.message : "",
        })
      }
      const error = data.error === null ? null : shortString(data.error, MAX_MESSAGE) ? data.error : null
      return {
        kind: "result",
        id,
        error,
        timedOut: data.timedOut === true,
        stopped: false,
        missingRuntime: false,
        truncated: data.truncated === true,
        tests,
      }
    }
    default:
      return null
  }
}

/** Appends output up to the cap; `truncated` turns true once something was dropped. */
export function appendOutput(current: string, text: string): { text: string; truncated: boolean } {
  const room = OUTPUT_CAP - current.length
  if (text.length <= room) return { text: current + text, truncated: false }
  return { text: current + text.slice(0, Math.max(0, room)), truncated: true }
}

/** Base64 of a compiled module for POST .../grade (`wasm_b64`). */
export function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

/**
 * The score of a run over the tests it was asked to run: the share of passing tests; without tests, a clean run is
 * 100. A timeout, a stop, a missing runtime or a crash scores 0.
 */
export function scoreOf(result: RunResult, testIds: string[]): { scorePct: number; passed: boolean } {
  if (result.timedOut || result.stopped || result.missingRuntime) return { scorePct: 0, passed: false }
  if (testIds.length === 0) {
    const clean = result.error === null
    return { scorePct: clean ? 100 : 0, passed: clean }
  }
  const passing = new Set(result.tests.filter((test) => test.passed).map((test) => test.id))
  const count = testIds.filter((id) => passing.has(id)).length
  const scorePct = Math.round((count / testIds.length) * 10_000) / 100
  return { scorePct, passed: count === testIds.length }
}

/** Statuses a grade request is retried on once: the gateway or the grading pool was briefly unavailable. */
const RETRY_STATUSES = new Set([502, 503, 504])
/** The longest Retry-After a grade waits for by itself; a longer one is shown to the learner instead. */
export const MAX_AUTO_WAIT_S = 10

type GradeError = { status?: number; type?: string; params?: Record<string, unknown> }

function retryAfterSeconds(error: GradeError): number | undefined {
  const value = error.params?.retry_after
  return typeof value === "number" && value > 0 ? value : undefined
}

/**
 * Sends a grade with an `Idempotency-Key` and retries it once with the same key: on a network error or a
 * 502/503/504 (after Retry-After or a short backoff), and on a 429 whose Retry-After is short. Any other 4xx is
 * final. The server replays the first grade for a repeated key, so a retry never counts a second attempt.
 */
export async function gradeWithRetry<T>(
  send: (headers: Record<string, string>) => Promise<T>,
  options: { key?: string; sleep?: (ms: number) => Promise<void>; backoffMs?: number } = {},
): Promise<T> {
  const headers = { "Idempotency-Key": options.key ?? crypto.randomUUID() }
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  try {
    return await send(headers)
  } catch (cause) {
    const error = (cause ?? {}) as GradeError
    const network = error.type === "network/unreachable"
    const wait = retryAfterSeconds(error)
    const transient = network || (error.status !== undefined && RETRY_STATUSES.has(error.status))
    const shortLimit = error.status === 429 && wait !== undefined && wait <= MAX_AUTO_WAIT_S
    if (!transient && !shortLimit) throw cause
    if (wait !== undefined && wait > MAX_AUTO_WAIT_S) throw cause
    await sleep(wait !== undefined ? wait * 1000 : (options.backoffMs ?? 1000))
    return send(headers)
  }
}

/**
 * A client-side throttle of the Run button (runs in the browser cost nothing on the server, but a held key must
 * not start a run per keystroke): at most `limit` runs per `windowMs` and one per `gapMs`. `take()` answers 0 and
 * counts the run, or the milliseconds to wait.
 */
export function createRunThrottle(
  options: { limit?: number; windowMs?: number; gapMs?: number; now?: () => number } = {},
) {
  const limit = options.limit ?? 10
  const windowMs = options.windowMs ?? 30_000
  const gapMs = options.gapMs ?? 1000
  const now = options.now ?? Date.now
  const starts: number[] = []
  return {
    take(): number {
      const at = now()
      while (starts.length > 0 && at - starts[0] >= windowMs) starts.shift()
      const last = starts[starts.length - 1]
      const gapWait = last === undefined ? 0 : last + gapMs - at
      const windowWait = starts.length >= limit ? starts[0] + windowMs - at : 0
      const wait = Math.max(gapWait, windowWait, 0)
      if (wait === 0) starts.push(at)
      return wait
    },
  }
}
