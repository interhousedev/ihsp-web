import type { ActiveRuntime } from "@ihsp/api"
import { describe, expect, test } from "bun:test"
import {
  CODE_MESSAGE,
  EMPTY_RESULT,
  MISSING_RESULT,
  PILOT_RUNTIMES,
  RUNNABLE_RUNTIMES,
  RUNTIME_PACKAGE,
  STOPPED_RESULT,
  compileRequest,
  isRunnable,
  parseRunnerMessage,
  runMessageKey,
  runRequest,
  runtimeAsset,
  scoreOf,
  toBase64,
} from "../features/player/utils/code-runner"

const ORIGIN = "https://lms.example"
const installed: ActiveRuntime[] = [
  { runtime: "pyodide", version: "0.27.0", base_url: "/v1/lms/runtimes/pyodide/0.27.0/", entry: "pyodide.mjs" },
  { runtime: "sqljs", version: "1.12.0", base_url: "/v1/lms/runtimes/sqljs/1.12.0", entry: "sql-wasm.js" },
  { runtime: "clang", version: "19.1.0", base_url: "/v1/lms/runtimes/clang/19.1.0/", entry: "gen/bundle.js" },
  { runtime: "webr", version: "0.4.2", base_url: "/v1/lms/runtimes/webr/0.4.2/", entry: "webr.mjs" },
]

describe("runtime selection", () => {
  test("maps each runtime to its installed package", () => {
    expect(runtimeAsset("python", installed, ORIGIN)).toEqual({
      base: `${ORIGIN}/v1/lms/runtimes/pyodide/0.27.0/`,
      entry: "pyodide.mjs",
    })
    // A base without the trailing slash still resolves to the directory.
    expect(runtimeAsset("sql", installed, ORIGIN)).toEqual({
      base: `${ORIGIN}/v1/lms/runtimes/sqljs/1.12.0/`,
      entry: "sql-wasm.js",
    })
    expect(runtimeAsset("c", installed, ORIGIN)).toEqual(runtimeAsset("cpp", installed, ORIGIN))
    expect(runtimeAsset("cpp", installed, ORIGIN)).toEqual({
      base: `${ORIGIN}/v1/lms/runtimes/clang/19.1.0/`,
      entry: "gen/bundle.js",
    })
    expect(runtimeAsset("r", installed, ORIGIN)).toMatchObject({ entry: "webr.mjs" })
  })

  test("JavaScript needs nothing; web and validate are not run by the frame", () => {
    expect(runtimeAsset("javascript", [], ORIGIN)).toBeNull()
    expect(isRunnable("web")).toBe(false)
    expect(isRunnable("validate")).toBe(false)
    for (const runtime of RUNNABLE_RUNTIMES) expect(runtime in RUNTIME_PACKAGE).toBe(true)
    expect(PILOT_RUNTIMES).toEqual(["haskell"])
  })

  test("a runtime absent from the list is reported as not installed", () => {
    expect(runtimeAsset("haskell", installed, ORIGIN)).toBe("missing")
    expect(runtimeAsset("python", [], ORIGIN)).toBe("missing")
    expect(runMessageKey(MISSING_RESULT)).toBe("runtimeMissing")
    expect(scoreOf(MISSING_RESULT, [])).toEqual({ scorePct: 0, passed: false })
  })

  test("a runtime of another origin or with an escaping entry counts as not installed", () => {
    const foreign = [
      { runtime: "pyodide", version: "1", base_url: "https://cdn.example/pyodide/", entry: "pyodide.mjs" },
    ]
    expect(runtimeAsset("python", foreign, ORIGIN)).toBe("missing")
    const escaping = [{ runtime: "pyodide", version: "1", base_url: "/r/", entry: "../evil.js" }]
    expect(runtimeAsset("python", escaping, ORIGIN)).toBe("missing")
  })

  test("the run request carries the runtime, its asset and stdin", () => {
    const asset = runtimeAsset("python", installed, ORIGIN)
    if (asset === null || asset === "missing") throw new Error("expected an asset")
    const request = runRequest("r", "python", asset, "print(input())", "hi\n", [], 5000)
    expect(request).toMatchObject({ type: CODE_MESSAGE, kind: "run", runtime: "python", asset, stdin: "hi\n" })
    expect(compileRequest("c", "cpp", asset, "int main(){}")).toMatchObject({ kind: "compile", runtime: "cpp" })
  })
})

describe("stop and timeout messaging", () => {
  test("each ending has its own message and scores 0", () => {
    expect(runMessageKey(STOPPED_RESULT)).toBe("stopped")
    expect(runMessageKey({ ...EMPTY_RESULT, timedOut: true })).toBe("timedOut")
    expect(runMessageKey(EMPTY_RESULT)).toBeNull()
    expect(runMessageKey({ ...EMPTY_RESULT, error: "boom" })).toBeNull()
    expect(scoreOf(STOPPED_RESULT, [])).toEqual({ scorePct: 0, passed: false })
    expect(scoreOf({ ...EMPTY_RESULT, timedOut: true }, [])).toEqual({ scorePct: 0, passed: false })
  })

  test("the time limit is clamped to 1..60 s", () => {
    expect(runRequest("r", "javascript", null, "", "", [], 120_000).timeLimitMs).toBe(60_000)
    expect(runRequest("r", "javascript", null, "", "", [], 45_000).timeLimitMs).toBe(45_000)
    expect(runRequest("r", "javascript", null, "", "", [], 0).timeLimitMs).toBe(1000)
  })

  test("a timed-out result from the frame is kept; the frame cannot claim a stop or a missing runtime", () => {
    const frame = {} as Window
    const message = parseRunnerMessage(
      {
        data: {
          type: CODE_MESSAGE,
          kind: "result",
          id: "r",
          error: null,
          timedOut: true,
          stopped: true,
          missingRuntime: true,
          truncated: false,
          tests: [],
        },
        origin: "null",
        source: frame,
      },
      frame,
    )
    expect(message).toMatchObject({ kind: "result", timedOut: true, stopped: false, missingRuntime: false })
  })

  test("compiled modules: bytes pass, a failure carries the compiler message", () => {
    const frame = {} as Window
    const at = (data: unknown) => parseRunnerMessage({ data, origin: "null", source: frame }, frame)
    const wasm = new Uint8Array([0, 97, 115, 109])
    expect(at({ type: CODE_MESSAGE, kind: "compiled", id: "c", wasm, error: null })).toEqual({
      kind: "compiled",
      id: "c",
      wasm,
      error: null,
    })
    expect(at({ type: CODE_MESSAGE, kind: "compiled", id: "c", wasm: null, error: "main.c:1: error" })).toEqual({
      kind: "compiled",
      id: "c",
      wasm: null,
      error: "main.c:1: error",
    })
    expect(toBase64(wasm)).toBe("AGFzbQ==")
  })
})
