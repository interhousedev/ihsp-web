import { describe, expect, test } from "bun:test"
import { createRunnerHost, type HostJob } from "../features/player/code/runner-host"
import {
  CODE_MESSAGE,
  parseRunnerMessage,
  runRequest,
  runtimeKey,
  type RunnerMessage,
  type RuntimeAsset,
} from "../features/player/utils/code-runner"

const PY_V1: RuntimeAsset = { base: "https://lms.test/v1/lms/runtimes/pyodide/0.27.0/", entry: "pyodide.mjs" }
const PY_V2: RuntimeAsset = { base: "https://lms.test/v1/lms/runtimes/pyodide/0.28.0/", entry: "pyodide.mjs" }

type Sent = { kind: string; id?: string; runtime?: string }

/** A host on a fake frame: records every mount and posted request, and lets the test answer as the frame. */
function fakeHost() {
  const frameWindow = {} as Window
  const posted: Sent[] = []
  let mounts = 0
  let handler: ((event: MessageEvent) => void) | null = null
  const host = createRunnerHost({
    mount: () => {
      mounts += 1
      return { window: () => frameWindow, post: (message) => posted.push(message as Sent) }
    },
    listen: (next) => {
      handler = next
      return () => {}
    },
  })
  const reply = (data: Record<string, unknown>) =>
    handler?.({ data: { type: CODE_MESSAGE, ...data }, origin: "null", source: frameWindow } as MessageEvent)
  // The host posts a warm request after the frame's hello, a few promise hops later: drain the microtasks.
  const settle = async () => {
    for (let hop = 0; hop < 5; hop++) await Promise.resolve()
  }
  return { host, posted, mounts: () => mounts, reply, settle }
}

const job = (id: string, seen: RunnerMessage[] = [], superseded: string[] = []): HostJob => ({
  id,
  onMessage: (message) => seen.push(message),
  onSuperseded: () => superseded.push(id),
})

describe("runner host: one frame and one runtime per tab", () => {
  test("a second run reuses the frame and the warmed runtime: nothing is loaded again", async () => {
    const { host, posted, mounts, reply, settle } = fakeHost()
    expect(host.warm("Code runner", "python", PY_V1)).toBe("loading")
    reply({ kind: "hello" })
    await settle()
    const warm = posted.find((message) => message.kind === "warm")
    expect(warm?.runtime).toBe("python")
    reply({ kind: "warmed", id: warm?.id, ok: true, error: null })
    expect(host.warmStatus(runtimeKey("python", PY_V1))).toBe("ready")

    const first: RunnerMessage[] = []
    await host.start("Code runner", job("run-1", first), runRequest("run-1", "python", PY_V1, "print(1)", "", [], 5000))
    reply({ kind: "result", id: "run-1", error: null, timedOut: false, truncated: false, tests: [] })
    // Another block of the same runtime warms and runs: no new frame, no second warm request.
    expect(host.warm("Code runner", "python", PY_V1)).toBe("ready")
    const second: RunnerMessage[] = []
    await host.start(
      "Code runner",
      job("run-2", second),
      runRequest("run-2", "python", PY_V1, "print(2)", "", [], 5000),
    )
    reply({ kind: "result", id: "run-2", error: null, timedOut: false, truncated: false, tests: [] })

    expect(mounts()).toBe(1)
    expect(posted.filter((message) => message.kind === "warm")).toHaveLength(1)
    expect(posted.filter((message) => message.kind === "run").map((message) => message.id)).toEqual(["run-1", "run-2"])
    expect(first.map((message) => message.kind)).toEqual(["result"])
    expect(second.map((message) => message.kind)).toEqual(["result"])
  })

  test("a new version of a runtime is warmed again; a failed warm is retried", async () => {
    const { host, posted, reply, settle } = fakeHost()
    host.warm("Code runner", "python", PY_V1)
    reply({ kind: "hello" })
    await settle()
    host.warm("Code runner", "python", PY_V2)
    await settle()
    const warms = posted.filter((message) => message.kind === "warm")
    expect(warms).toHaveLength(2)
    reply({ kind: "warmed", id: warms[1]?.id, ok: false, error: "offline" })
    expect(host.warmStatus(runtimeKey("python", PY_V2))).toBe("error")
    expect(host.warm("Code runner", "python", PY_V2)).toBe("loading")
    await settle()
    expect(posted.filter((message) => message.kind === "warm")).toHaveLength(3)
  })

  test("a run of another block supersedes the one in progress; stop only ends its own run", async () => {
    const { host, posted, reply } = fakeHost()
    const superseded: string[] = []
    const started = host.start("Code runner", job("a", [], superseded), { kind: "run", id: "a" })
    reply({ kind: "hello" })
    await started
    await host.start("Code runner", job("b", [], superseded), { kind: "run", id: "b" })
    expect(superseded).toEqual(["a"])
    host.stop("a")
    expect(posted.some((message) => message.kind === "stop")).toBe(false)
    host.stop("b")
    expect(posted.filter((message) => message.kind === "stop")).toHaveLength(1)
  })

  test("warm status listeners follow the frame's answer", async () => {
    const { host, posted, reply, settle } = fakeHost()
    const seen: string[] = []
    host.onWarm(runtimeKey("sql", PY_V1), (status) => seen.push(status))
    host.warm("Code runner", "sql", PY_V1)
    reply({ kind: "hello" })
    await settle()
    reply({ kind: "warmed", id: posted[0]?.id, ok: true, error: null })
    expect(seen).toEqual(["loading", "ready"])
  })
})

describe("runtimeKey", () => {
  test("is keyed by package and versioned location", () => {
    expect(runtimeKey("python", PY_V1)).not.toBe(runtimeKey("python", PY_V2))
    expect(runtimeKey("python", PY_V1)).toBe(runtimeKey("python", { ...PY_V1 }))
    const clang: RuntimeAsset = { base: "https://lms.test/v1/lms/runtimes/clang/20.1/", entry: "gen/bundle.js" }
    expect(runtimeKey("c", clang)).toBe(runtimeKey("cpp", clang))
    expect(runtimeKey("javascript", null)).toBe("javascript")
  })

  test("the frame's warmed answer is parsed", () => {
    const frame = {} as Window
    const event = { data: { type: CODE_MESSAGE, kind: "warmed", id: "w", ok: true }, origin: "null", source: frame }
    expect(parseRunnerMessage(event, frame)).toEqual({ kind: "warmed", id: "w", ok: true, error: null })
  })
})
