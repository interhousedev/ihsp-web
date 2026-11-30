import {
  CODE_RUNNER_PAGE,
  CODE_RUNNER_SANDBOX,
  STOP_REQUEST,
  parseRunnerMessage,
  runtimeKey,
  warmRequest,
  type RunnableRuntime,
  type RunnerMessage,
  type RuntimeAsset,
} from "../utils/code-runner"

export type WarmStatus = "idle" | "loading" | "ready" | "error"

/** The sandboxed runner frame as the host sees it. */
export type FrameHandle = { window: () => Window | null; post: (message: unknown) => void }

export type HostDeps = {
  /** Creates the frame (once per host). */
  mount: (title: string) => FrameHandle
  /** Listens to window messages; returns the unsubscribe. */
  listen: (handler: (event: MessageEvent) => void) => () => void
}

/** One request in flight: its messages go to `onMessage`; a newer request (of any block) supersedes it. */
export type HostJob = { id: string; onMessage: (message: RunnerMessage) => void; onSuperseded: () => void }

type Warm = { id: string; status: WarmStatus; listeners: Set<(status: WarmStatus) => void> }

export interface RunnerHost {
  /** Sends a run or compile request; the previous job, if any, is told it was superseded. */
  start(title: string, next: HostJob, request: unknown): Promise<void>
  /** Stops `id` if it is still in progress (the frame terminates its worker and starts the runtime again). */
  stop(id: string): void
  /** Forgets `id` without stopping it: a superseded or reset job whose messages no longer matter. */
  release(id: string): void
  /**
   * Starts loading a runtime ahead of the first run. Repeated calls for the same runtime and version do nothing
   * (a failed load is tried again); a new version has a new key and is loaded.
   */
  warm(title: string, runtime: RunnableRuntime, asset: RuntimeAsset): WarmStatus
  warmStatus(key: string): WarmStatus
  /** Follows the warm status of a runtime key; returns the unsubscribe. */
  onWarm(key: string, listener: (status: WarmStatus) => void): () => void
}

/**
 * One runner frame per tab, shared by every code block. The runtimes in it (Pyodide, sql.js, clang, WebR,
 * xeus-haskell) are started once and reused by every block and every run; the frame resets the program state per
 * run. Only Stop, a time limit or a crash restarts a runtime. Runs are serial: a new run or compile of any block
 * supersedes the one in progress, as within one block before.
 */
export function createRunnerHost(deps: HostDeps): RunnerHost {
  let frame: FrameHandle | null = null
  let ready: PromiseWithResolvers<void> | null = null
  let job: HostJob | null = null
  const warms = new Map<string, Warm>()

  const setWarm = (entry: Warm, status: WarmStatus) => {
    entry.status = status
    for (const listener of entry.listeners) listener(status)
  }

  function onMessage(event: MessageEvent) {
    const message = parseRunnerMessage(event, frame?.window())
    if (!message) return
    if (message.kind === "hello") {
      ready?.resolve()
      return
    }
    if (message.kind === "warmed") {
      for (const entry of warms.values()) if (entry.id === message.id) setWarm(entry, message.ok ? "ready" : "error")
      return
    }
    const current = job
    if (!current || current.id !== message.id) return
    if (message.kind === "result" || message.kind === "compiled") job = null
    current.onMessage(message)
  }

  async function connect(title: string): Promise<FrameHandle> {
    if (!ready || !frame) {
      ready = Promise.withResolvers<void>()
      deps.listen(onMessage)
      frame = deps.mount(title)
    }
    await ready.promise
    return frame
  }

  return {
    async start(title, next, request) {
      const previous = job
      job = next
      if (previous && previous !== next) previous.onSuperseded()
      const target = await connect(title)
      if (job === next) target.post(request)
    },
    stop(id) {
      if (!job || job.id !== id) return
      job = null
      frame?.post(STOP_REQUEST)
    },
    release(id) {
      if (job?.id === id) job = null
    },
    warm(title, runtime, asset) {
      const key = runtimeKey(runtime, asset)
      const existing = warms.get(key)
      if (existing && (existing.status === "loading" || existing.status === "ready")) return existing.status
      const entry: Warm = existing ?? { id: "", status: "idle", listeners: new Set() }
      entry.id = crypto.randomUUID()
      warms.set(key, entry)
      setWarm(entry, "loading")
      void connect(title).then((target) => target.post(warmRequest(entry.id, runtime, asset)))
      return entry.status
    },
    warmStatus(key) {
      return warms.get(key)?.status ?? "idle"
    },
    onWarm(key, listener) {
      let entry = warms.get(key)
      if (!entry) {
        entry = { id: "", status: "idle", listeners: new Set() }
        warms.set(key, entry)
      }
      const target = entry
      target.listeners.add(listener)
      return () => target.listeners.delete(listener)
    },
  }
}

let shared: RunnerHost | null = null

/** The frame of this tab: a hidden iframe on <body>, kept for the life of the page. */
export function runnerHost(): RunnerHost {
  shared ??= createRunnerHost({
    mount(title) {
      const iframe = document.createElement("iframe")
      iframe.src = CODE_RUNNER_PAGE
      iframe.setAttribute("sandbox", CODE_RUNNER_SANDBOX)
      iframe.title = title
      iframe.referrerPolicy = "no-referrer"
      iframe.hidden = true
      iframe.setAttribute("aria-hidden", "true")
      iframe.dataset.codeRunner = ""
      document.body.append(iframe)
      // The frame has an opaque origin, so it cannot be addressed by origin; only this frame window receives it.
      return { window: () => iframe.contentWindow, post: (message) => iframe.contentWindow?.postMessage(message, "*") }
    },
    listen(handler) {
      window.addEventListener("message", handler)
      return () => window.removeEventListener("message", handler)
    },
  })
  return shared
}

/** Runs `task` when the browser is idle (at the latest after `timeout` ms); returns the cancel. */
export function whenIdle(task: () => void, timeout = 2000): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task, { timeout })
    return () => window.cancelIdleCallback(handle)
  }
  const handle = window.setTimeout(task, 200)
  return () => window.clearTimeout(handle)
}
