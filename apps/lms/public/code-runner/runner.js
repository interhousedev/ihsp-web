// The code runner of code blocks. Learner code never runs on the server and never in the LMS page: this page is
// framed with sandbox="allow-scripts" (opaque origin) and runs each program in a dedicated Web Worker built from a
// blob: URL. The runtimes are installed by administrators (GET /v1/lms/runtimes); the parent passes the directory
// and loader of the needed one with every request and the frame loads it on demand:
//   python   Pyodide (pyodide.mjs)             sql      sql.js (sql-wasm.js)
//   c, cpp   YoWASP clang (gen/bundle.js) -> wasm32-wasi, run by the minimal WASI shim below
//   r        WebR (webr.mjs)                  haskell  xeus-haskell (bin/xhaskell.js), a pilot
//   javascript needs nothing: a fresh worker per run.
// One frame serves every code block of the tab: a runtime is started once (on `warm` or the first run) and reused
// by every run; each run starts from a clean program state (Python and JavaScript namespaces, a new SQLite
// database, R's global environment cleared). Haskell definitions of earlier runs stay in the kernel (pilot).
//
// Protocol (window.postMessage, every message has `type: "ihsp-code"`):
//   frame -> parent  {kind: "hello"}                                     the frame is listening
//   parent -> frame  {kind: "run", id, runtime, asset, code, stdin, tests, timeLimitMs}
//   parent -> frame  {kind: "compile", id, runtime: "c" | "cpp", asset, code}
//   parent -> frame  {kind: "warm", id, runtime, asset}                 load a runtime ahead of the first run
//   parent -> frame  {kind: "stop"}                                      end the request in progress
//   frame -> parent  {kind: "warmed", id, ok, error}
//   frame -> parent  {kind: "status", id, status: "loading" | "running"}
//   frame -> parent  {kind: "output", id, stream: "stdout" | "stderr", text}
//   frame -> parent  {kind: "result", id, error, timedOut, truncated, tests: [{id, passed, message}]}
//   frame -> parent  {kind: "compiled", id, wasm: Uint8Array | null, error}
// `asset` is {base, entry}: an absolute directory URL of the LMS origin and a relative loader path in it.
// The frame only accepts messages of its parent window from the LMS origin and only posts to that origin.
//
// Tests: `code` is an assertion script (python, javascript, sql) run after the program; `expected_stdout` (when
// set) is compared with the output of a separate run fed with the test's `stdin`.
//
// Limits: every execution has the time limit (1..60 s, not counting the runtime download) and is enforced by
// terminating its worker; output is capped at 64 KB per execution; a crashing worker ends the run with an error.
// Stop ends the request in progress and terminates the worker running it; a persistent runtime is started again
// in the background for the next run. Before learner code runs, the worker removes fetch,
// XMLHttpRequest, WebSocket, EventSource, importScripts, nested workers and its own postMessage; the page policy
// (runner.html) allows no other origin anyway. Compiling C/C++ keeps fetch (clang loads its sysroot) but runs no
// learner code: the module it produces runs in a fresh locked-down worker.
"use strict"
;(() => {
  const TYPE = "ihsp-code"
  const LMS_ORIGIN = new URL(location.href).origin
  const OUTPUT_CAP = 64 * 1024
  const RUNTIMES = ["python", "javascript", "sql", "c", "cpp", "r", "haskell"]
  const PACKAGES = { python: "pyodide", sql: "sqljs", c: "clang", cpp: "clang", r: "webr", haskell: "xeus-haskell" }
  const MAX_CODE = 20_000
  const MAX_TEST_CODE = 5_000
  const MAX_STDIN = 64 * 1024
  const MAX_TESTS = 30
  const COMPILE_LIMIT_MS = 60_000

  const send = (message, transfer) => window.parent.postMessage({ type: TYPE, ...message }, LMS_ORIGIN, transfer || [])

  const str = (value, max) => typeof value === "string" && value.length <= max

  /** A runtime location of the LMS origin, or null. */
  function parseAsset(asset) {
    if (!asset || typeof asset !== "object" || !str(asset.base, 500) || !str(asset.entry, 200)) return null
    let base
    try {
      base = new URL(asset.base)
    } catch {
      return null
    }
    if (base.origin !== LMS_ORIGIN || !base.pathname.endsWith("/")) return null
    if (asset.entry === "" || asset.entry.startsWith("/") || asset.entry.includes("..") || asset.entry.includes(":"))
      return null
    return { base: base.href, entry: asset.entry }
  }

  /** The run or compile request, rebuilt field by field, or null. */
  function parseRequest(data) {
    if (!data || typeof data !== "object" || data.type !== TYPE) return null
    if (!str(data.id, 64) || data.id === "" || !str(data.code, MAX_CODE)) return null
    if (data.kind === "compile") {
      const asset = parseAsset(data.asset)
      if ((data.runtime !== "c" && data.runtime !== "cpp") || !asset) return null
      return { kind: "compile", id: data.id, runtime: data.runtime, asset, code: data.code }
    }
    if (data.kind !== "run") return null
    const { id, runtime, code, timeLimitMs } = data
    if (!RUNTIMES.includes(runtime)) return null
    const asset = runtime === "javascript" ? null : parseAsset(data.asset)
    if (runtime !== "javascript" && !asset) return null
    const stdin = data.stdin === undefined ? "" : data.stdin
    if (!str(stdin, MAX_STDIN)) return null
    if (!Number.isInteger(timeLimitMs) || timeLimitMs < 1000 || timeLimitMs > 60_000) return null
    if (!Array.isArray(data.tests) || data.tests.length > MAX_TESTS) return null
    const tests = []
    for (const test of data.tests) {
      if (!test || typeof test !== "object") return null
      if (!str(test.id, 64) || !str(test.name, 200) || !str(test.code, MAX_TEST_CODE)) return null
      const testStdin = test.stdin === undefined ? "" : test.stdin
      const expected = test.expected_stdout === undefined ? "" : test.expected_stdout
      if (!str(testStdin, MAX_STDIN) || !str(expected, OUTPUT_CAP)) return null
      tests.push({ id: test.id, name: test.name, code: test.code, stdin: testStdin, expected })
    }
    return { kind: "run", id, runtime, asset, code, stdin, tests, timeLimitMs }
  }

  // - - - Worker sources (stringified into blob: workers; they share nothing with this page) - - -

  /** Removes every way out of the worker; returns the captured postMessage. */
  function lockdown(scope) {
    const post = scope.postMessage.bind(scope)
    const names = [
      "fetch",
      "XMLHttpRequest",
      "WebSocket",
      "WebSocketStream",
      "EventSource",
      "WebTransport",
      "importScripts",
      "Worker",
      "SharedWorker",
      "BroadcastChannel",
      "indexedDB",
      "caches",
      "postMessage",
    ]
    for (const name of names) {
      for (let target = scope; target; target = Object.getPrototypeOf(target)) {
        try {
          if (Object.prototype.hasOwnProperty.call(target, name)) delete target[name]
        } catch {}
      }
      try {
        Object.defineProperty(scope, name, { value: undefined, writable: false, configurable: false })
      } catch {}
    }
    return post
  }

  /** Output with a per-execution cap; `post` is the captured postMessage. */
  function makeOutput(post, cap) {
    let used = 0
    let truncated = false
    return {
      reset() {
        used = 0
        truncated = false
      },
      write(stream, text) {
        if (truncated || !text) return
        const room = cap - used
        if (text.length > room) {
          text = text.slice(0, room)
          truncated = true
        }
        used += text.length
        if (text) post({ kind: "output", stream, text })
        if (truncated) post({ kind: "truncated" })
      },
      get truncated() {
        return truncated
      },
    }
  }

  function pythonWorker(cfg, lockdown, makeOutput) {
    const RUNNER = `
import contextlib, io, json, sys, traceback

def _ihsp_format(error):
    tb = error.__traceback__
    while tb is not None and tb.tb_frame.f_code.co_filename != "main.py" and tb.tb_frame.f_code.co_filename != "test.py":
        tb = tb.tb_next
    return "".join(traceback.format_exception(type(error), error, tb))

def _ihsp_run(code, tests_json):
    ns = {"__name__": "__main__"}
    error = None
    try:
        exec(compile(code, "main.py", "exec"), ns)
    except SystemExit:
        pass
    except BaseException as exc:
        error = _ihsp_format(exc)
    sys.stdout.flush()
    results = []
    for test in json.loads(tests_json):
        if error is not None:
            results.append({"id": test["id"], "passed": False, "message": ""})
            continue
        try:
            # The output of a test script is not the learner's: keep it out of the Run output.
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                exec(compile(test["code"], "test.py", "exec"), dict(ns))
            results.append({"id": test["id"], "passed": True, "message": ""})
        except AssertionError as exc:
            results.append({"id": test["id"], "passed": False, "message": str(exc)[:500]})
        except BaseException as exc:
            results.append({"id": test["id"], "passed": False, "message": _ihsp_format(exc)[-500:]})
    return json.dumps({"error": error, "tests": results})

# No way out from Python: the worker globals are already undefined (lockdown), and the Pyodide helpers that wrap
# them, or reach the loader's module object, cannot be imported.
import pyodide
for _name in ("pyodide.http", "pyodide_js", "pyodide.webloop"):
    sys.modules[_name] = None
for _name in ("http", "webloop"):
    if hasattr(pyodide, _name):
        delattr(pyodide, _name)
del pyodide, _name
`
    let run = null
    let post = null
    let output = null
    let stdin = null
    const start = async () => {
      try {
        // Pyodide refuses classic workers (it probes importScripts) and an opaque origin cannot start module
        // workers. Nothing here needs importScripts: hide it so Pyodide loads as in a module worker, via import().
        self.importScripts = undefined
        const { loadPyodide } = await import(cfg.base + cfg.entry)
        const pyodide = await loadPyodide({ indexURL: cfg.base, packages: [] })
        const decoder = { stdout: new TextDecoder(), stderr: new TextDecoder() }
        const writer = (stream) => ({
          write: (buffer) => {
            output.write(stream, decoder[stream].decode(buffer, { stream: true }))
            return buffer.length
          },
        })
        pyodide.setStdout(writer("stdout"))
        pyodide.setStderr(writer("stderr"))
        // The whole input once, then end of file.
        pyodide.setStdin({
          stdin: () => {
            const text = stdin
            stdin = null
            return text ? text : undefined
          },
        })
        pyodide.runPython(RUNNER)
        run = pyodide.globals.get("_ihsp_run")
        // A first run imports and compiles what the runner needs: do it while loading, so the
        // time limit of the learner's first run measures the program only.
        run("pass", "[]")
        post = lockdown(self)
        output = makeOutput(post, cfg.cap)
        post({ kind: "ready" })
      } catch (error) {
        self.postMessage({ kind: "fatal", message: String(error && error.message ? error.message : error) })
      }
    }
    self.onmessage = (event) => {
      // A dedicated worker only hears its creator, whose messages carry an empty origin; refuse anything else.
      if (event.origin !== "") return
      const message = event.data
      if (!run || !message || message.kind !== "run") return
      output.reset()
      stdin = message.stdin
      try {
        const result = JSON.parse(run(message.code, JSON.stringify(message.tests)))
        post({ kind: "done", error: result.error, tests: result.tests, truncated: output.truncated })
      } catch (error) {
        post({ kind: "done", error: String(error), tests: [], truncated: output.truncated })
      }
    }
    start()
  }

  function sqlWorker(cfg, lockdown, makeOutput) {
    let SQL = null
    let post = null
    let output = null
    const table = (result) => {
      if (!result) return ""
      const rows = [
        result.columns,
        ...result.values.map((row) => row.map((cell) => (cell === null ? "NULL" : String(cell)))),
      ]
      const widths = result.columns.map((_, i) => Math.min(40, Math.max(...rows.map((row) => String(row[i]).length))))
      const line = (row) => row.map((cell, i) => String(cell).slice(0, 40).padEnd(widths[i])).join(" | ")
      return [line(rows[0]), widths.map((w) => "-".repeat(w)).join("-+-"), ...rows.slice(1).map(line)].join("\n") + "\n"
    }
    const last = (results) => (results.length ? results[results.length - 1] : null)
    const same = (a, b) => JSON.stringify(a ? a.values : []) === JSON.stringify(b ? b.values : [])
    const start = async () => {
      try {
        importScripts(cfg.base + cfg.entry)
        SQL = await self.initSqlJs({ locateFile: (file) => cfg.base + file })
        post = lockdown(self)
        output = makeOutput(post, cfg.cap)
        post({ kind: "ready" })
      } catch (error) {
        self.postMessage({ kind: "fatal", message: String(error && error.message ? error.message : error) })
      }
    }
    self.onmessage = (event) => {
      if (event.origin !== "") return
      const message = event.data
      if (!SQL || !message || message.kind !== "run") return
      output.reset()
      const db = new SQL.Database()
      let error = null
      let mine = null
      try {
        const results = db.exec(message.code)
        mine = last(results)
        for (const result of results) output.write("stdout", table(result) + "\n")
      } catch (exc) {
        error = String(exc && exc.message ? exc.message : exc)
      }
      const tests = message.tests.map((test) => {
        if (error !== null) return { id: test.id, passed: false, message: "" }
        try {
          const expected = last(db.exec(test.code))
          return same(mine, expected)
            ? { id: test.id, passed: true, message: "" }
            : { id: test.id, passed: false, message: "Expected:\n" + table(expected) }
        } catch (exc) {
          return { id: test.id, passed: false, message: String(exc && exc.message ? exc.message : exc) }
        }
      })
      db.close()
      post({ kind: "done", error, tests, truncated: output.truncated })
    }
    start()
  }

  /** WebR (R). WebR runs R in its own worker; its script is fetched here and started from a blob: URL. */
  function rWorker(cfg, lockdown, makeOutput) {
    let webR = null
    let output = null
    const PRELUDE =
      '.ihsp_in <- file("/tmp/ihsp-stdin", open = "r")\n' +
      'readline <- function(prompt = "") { cat(prompt); x <- readLines(.ihsp_in, n = 1L, warn = FALSE); if (length(x) == 0L) "" else x }\n' +
      // The usual ways of reading standard input in R scripts: file("stdin"), stdin() and readLines("stdin").
      "stdin <- function() .ihsp_in\n" +
      'file <- function(description = "", ...) if (identical(description, "stdin")) .ihsp_in else base::file(description, ...)\n' +
      'readLines <- function(con = stdin(), ...) base::readLines(if (identical(con, "stdin")) .ihsp_in else con, ...)\n' +
      "close <- function(con, ...) if (identical(con, .ihsp_in)) invisible(NULL) else base::close(con, ...)\n"
    const start = async () => {
      try {
        // An opaque origin cannot start a worker from a URL: hand WebR a blob: copy of its worker script.
        const script = await (await fetch(cfg.base + "webr-worker.js")).text()
        const scriptUrl = URL.createObjectURL(new Blob([script], { type: "text/javascript" }))
        const NativeWorker = self.Worker
        self.Worker = function (url, options) {
          return new NativeWorker(String(url).endsWith("webr-worker.js") ? scriptUrl : url, options)
        }
        // WebR resolves URLs against location.origin, which is "null" here (opaque origin): every URL it builds is
        // absolute, so drop that base instead of letting the URL constructor throw.
        const NativeURL = self.URL
        self.URL = class extends NativeURL {
          constructor(url, base) {
            super(url, base === "null" ? undefined : base)
          }
        }
        const mod = await import(cfg.base + cfg.entry)
        const channelType = mod.ChannelType ? mod.ChannelType.PostMessage : undefined
        webR = new mod.WebR({ baseUrl: cfg.base, channelType, interactive: false })
        await webR.init()
        output = makeOutput(self.postMessage.bind(self), cfg.cap)
        self.postMessage({ kind: "ready" })
      } catch (error) {
        self.postMessage({ kind: "fatal", message: String(error && error.message ? error.message : error) })
      }
    }
    self.onmessage = async (event) => {
      if (event.origin !== "") return
      const message = event.data
      if (!webR || !message || message.kind !== "run") return
      output.reset()
      let error = null
      let shelter = null
      try {
        // A final newline, so readLines() does not warn about an incomplete last line.
        const input = message.stdin && !message.stdin.endsWith("\n") ? message.stdin + "\n" : message.stdin
        await webR.FS.writeFile("/tmp/ihsp-stdin", new TextEncoder().encode(input))
        shelter = await new webR.Shelter()
        // Every run starts from an empty global environment: objects of an earlier run (or block) are gone.
        const reset = "rm(list = ls(envir = globalenv(), all.names = TRUE), envir = globalenv())\n"
        const result = await shelter.captureR(reset + PRELUDE + message.code + "\ninvisible(base::close(.ihsp_in))", {
          withAutoprint: true,
          captureStreams: true,
          captureConditions: false,
        })
        for (const line of result.output) {
          if (line.type === "stdout" || line.type === "stderr") output.write(line.type, String(line.data) + "\n")
        }
      } catch (exc) {
        error = String(exc && exc.message ? exc.message : exc)
      } finally {
        if (shelter) shelter.purge()
      }
      const tests = message.tests.map((test) => ({
        id: test.id,
        passed: false,
        message: "R tests compare the output: set the expected output.",
      }))
      self.postMessage({ kind: "done", error, tests, truncated: output.truncated })
    }
    start()
  }

  /** xeus-haskell (a pilot): a Jupyter kernel built with Emscripten, driven by execute_request messages. */
  function haskellWorker(cfg, lockdown, makeOutput) {
    const PILOT = "Haskell (pilot runtime): "
    let server = null
    let output = null
    let post = null
    let reply = null
    const handle = (...args) => {
      const message = args.find((arg) => arg && typeof arg === "object" && arg.header)
      if (!message || !reply) return
      const type = message.header.msg_type
      const content = message.content || {}
      if (type === "stream") output.write(content.name === "stderr" ? "stderr" : "stdout", String(content.text || ""))
      else if (type === "execute_result" || type === "display_data") {
        const text = content.data && content.data["text/plain"]
        if (text) output.write("stdout", String(text) + "\n")
      } else if (type === "error") {
        reply.error = [content.ename, content.evalue].filter(Boolean).join(": ") || "Error"
      } else if (type === "execute_reply") {
        if (content.status === "error" && !reply.error) reply.error = content.evalue || "Error"
        const done = reply
        reply = null
        done.resolve()
      }
    }
    const start = async () => {
      try {
        importScripts(cfg.base + cfg.entry)
        const factory = self.createXeusModule || self.createModule || self.Module
        if (typeof factory !== "function") throw new Error("the loader exports no module factory")
        const loader = new URL(cfg.entry, cfg.base).href
        // A side module the package does not ship (bin/libxeus.so comes from another emscripten-forge
        // package) makes Emscripten wait forever: report the first file that fails to load instead.
        const nativeFetch = self.fetch.bind(self)
        const missing = new Promise((_, reject) => {
          self.fetch = async (input, init) => {
            const url = String(input && input.url ? input.url : input)
            try {
              const response = await nativeFetch(input, init)
              if (!response.ok) reject(new Error("missing file " + url.slice(cfg.base.length)))
              return response
            } catch (error) {
              reject(new Error("missing file " + url.slice(cfg.base.length)))
              throw error
            }
          }
        })
        const Module = await Promise.race([factory({ locateFile: (file) => new URL(file, loader).href }), missing])
        self.fetch = nativeFetch
        if (typeof Module.xkernel !== "function") throw new Error("the module has no xeus kernel")
        const kernel = new Module.xkernel()
        server = kernel.get_server()
        server.register_js_callback(handle)
        kernel.start()
        post = lockdown(self)
        output = makeOutput(post, cfg.cap)
        post({ kind: "ready" })
      } catch (error) {
        self.postMessage({
          kind: "fatal",
          message:
            PILOT +
            "it could not start in this browser (" +
            String(error && error.message ? error.message : error) +
            ").",
        })
      }
    }
    let counter = 0
    self.onmessage = async (event) => {
      if (event.origin !== "") return
      const message = event.data
      if (!server || !message || message.kind !== "run") return
      output.reset()
      const state = { error: null, resolve: null }
      const finished = new Promise((resolve) => (state.resolve = resolve))
      reply = state
      counter += 1
      try {
        server.notify_listener({
          header: {
            msg_id: "ihsp-" + counter,
            msg_type: "execute_request",
            session: "ihsp",
            username: "learner",
            date: new Date().toISOString(),
            version: "5.3",
          },
          parent_header: {},
          metadata: {},
          content: {
            code: message.code,
            silent: false,
            store_history: false,
            user_expressions: {},
            allow_stdin: false,
            stop_on_error: true,
          },
          buffers: [],
          channel: "shell",
        })
        await finished
      } catch (exc) {
        state.error = PILOT + String(exc && exc.message ? exc.message : exc)
      }
      const tests = message.tests.map((test) => ({
        id: test.id,
        passed: false,
        message: "Haskell tests compare the output: set the expected output.",
      }))
      post({ kind: "done", error: state.error, tests, truncated: output.truncated })
    }
    start()
  }

  /** YoWASP clang: compiles C/C++ to a wasm32-wasi module. No learner code runs here. */
  function clangWorker(cfg) {
    let runClang = null
    const start = async () => {
      try {
        const mod = await import(cfg.base + cfg.entry)
        runClang = mod.runClang || (mod.commands && mod.commands.clang)
        if (typeof runClang !== "function") throw new Error("the clang bundle exports no runClang")
        self.postMessage({ kind: "ready" })
      } catch (error) {
        self.postMessage({ kind: "fatal", message: String(error && error.message ? error.message : error) })
      }
    }
    self.onmessage = async (event) => {
      if (event.origin !== "") return
      const message = event.data
      if (!runClang || !message || message.kind !== "compile") return
      const cpp = message.lang === "cpp"
      const file = cpp ? "main.cpp" : "main.c"
      const decoder = new TextDecoder()
      let log = ""
      const collect = (bytes) => {
        if (bytes && log.length < 8000) log += decoder.decode(bytes, { stream: true })
      }
      const args = [
        cpp ? "clang++" : "clang",
        // The YoWASP sysroot ships headers and libraries only for wasm32-wasip1 (not the legacy wasm32-wasi).
        "--target=wasm32-wasip1",
        "-O2",
        "-fno-exceptions",
        file,
        "-o",
        "main.wasm",
      ]
      try {
        const files = await runClang(
          args,
          { [file]: message.code },
          { stdout: collect, stderr: collect, decodeASCII: false },
        )
        const wasm = files && files["main.wasm"]
        if (!(wasm instanceof Uint8Array)) throw new Error("no module was produced")
        self.postMessage({ kind: "compiled", wasm, log }, [wasm.buffer])
      } catch (error) {
        self.postMessage({
          kind: "compiled",
          wasm: null,
          error: (log || String(error && error.message ? error.message : error)).slice(0, 4000),
        })
      }
    }
    start()
  }

  /** Runs a wasm32-wasi module with a minimal WASI: stdin/stdout/stderr, args, clocks, random and proc_exit. */
  function wasiWorker(cfg, lockdown, makeOutput) {
    const post = lockdown(self)
    const output = makeOutput(post, cfg.cap)
    const ERRNO = { SUCCESS: 0, BADF: 8, INVAL: 28, NOSYS: 52, SPIPE: 70 }
    class Exit {
      constructor(code) {
        this.code = code
      }
    }
    self.onmessage = async (event) => {
      if (event.origin !== "") return
      const message = event.data
      if (!message || message.kind !== "run") return
      let memory = null
      const view = () => new DataView(memory.buffer)
      const bytes = () => new Uint8Array(memory.buffer)
      const input = new TextEncoder().encode(message.stdin)
      let inputAt = 0
      const decoders = { 1: new TextDecoder(), 2: new TextDecoder() }
      const argv = [new TextEncoder().encode("main\0")]
      const iovecs = (iovs, count) => {
        const list = []
        for (let i = 0; i < count; i++)
          list.push([view().getUint32(iovs + i * 8, true), view().getUint32(iovs + i * 8 + 4, true)])
        return list
      }
      const wasi = {
        fd_write(fd, iovs, count, written) {
          if (fd !== 1 && fd !== 2) return ERRNO.BADF
          let total = 0
          for (const [ptr, len] of iovecs(iovs, count)) {
            output.write(
              fd === 1 ? "stdout" : "stderr",
              decoders[fd].decode(bytes().subarray(ptr, ptr + len), { stream: true }),
            )
            total += len
          }
          view().setUint32(written, total, true)
          return ERRNO.SUCCESS
        },
        fd_read(fd, iovs, count, read) {
          if (fd !== 0) return ERRNO.BADF
          let total = 0
          for (const [ptr, len] of iovecs(iovs, count)) {
            const chunk = input.subarray(inputAt, inputAt + len)
            bytes().set(chunk, ptr)
            inputAt += chunk.length
            total += chunk.length
            if (chunk.length < len) break
          }
          view().setUint32(read, total, true)
          return ERRNO.SUCCESS
        },
        fd_close: () => ERRNO.SUCCESS,
        fd_seek: (fd) => (fd <= 2 ? ERRNO.SPIPE : ERRNO.BADF),
        fd_fdstat_get(fd, ptr) {
          if (fd > 2) return ERRNO.BADF
          const v = view()
          v.setUint8(ptr, 2) // character device
          v.setUint16(ptr + 2, 0, true)
          v.setBigUint64(ptr + 8, 0n, true)
          v.setBigUint64(ptr + 16, 0n, true)
          return ERRNO.SUCCESS
        },
        fd_prestat_get: () => ERRNO.BADF,
        fd_prestat_dir_name: () => ERRNO.BADF,
        args_sizes_get(count, size) {
          view().setUint32(count, argv.length, true)
          view().setUint32(
            size,
            argv.reduce((sum, arg) => sum + arg.length, 0),
            true,
          )
          return ERRNO.SUCCESS
        },
        args_get(pointers, buffer) {
          for (const arg of argv) {
            view().setUint32(pointers, buffer, true)
            bytes().set(arg, buffer)
            pointers += 4
            buffer += arg.length
          }
          return ERRNO.SUCCESS
        },
        environ_sizes_get(count, size) {
          view().setUint32(count, 0, true)
          view().setUint32(size, 0, true)
          return ERRNO.SUCCESS
        },
        environ_get: () => ERRNO.SUCCESS,
        clock_res_get(id, ptr) {
          view().setBigUint64(ptr, 1000n, true)
          return ERRNO.SUCCESS
        },
        clock_time_get(id, precision, ptr) {
          const ms = id === 0 ? Date.now() : performance.now()
          view().setBigUint64(ptr, BigInt(Math.round(ms * 1e6)), true)
          return ERRNO.SUCCESS
        },
        random_get(ptr, len) {
          for (let at = 0; at < len; at += 65536)
            crypto.getRandomValues(bytes().subarray(ptr + at, ptr + Math.min(len, at + 65536)))
          return ERRNO.SUCCESS
        },
        sched_yield: () => ERRNO.SUCCESS,
        proc_exit(code) {
          throw new Exit(code)
        },
      }
      const imports = {
        wasi_snapshot_preview1: new Proxy(wasi, {
          get: (target, name) => (name in target ? target[name] : () => ERRNO.NOSYS),
        }),
      }
      let error = null
      try {
        const { instance } = await WebAssembly.instantiate(message.wasm, imports)
        memory = instance.exports.memory
        if (typeof instance.exports._start !== "function") throw new Error("the module has no _start")
        instance.exports._start()
      } catch (exc) {
        if (exc instanceof Exit) error = exc.code === 0 ? null : "Exited with code " + exc.code
        else error = String(exc && exc.message ? exc.message : exc)
      }
      const tests = message.tests.map((test) => ({
        id: test.id,
        passed: false,
        message: "C/C++ tests compare the output: set the expected output.",
      }))
      post({ kind: "done", error, tests, truncated: output.truncated })
    }
  }

  /** The prelude of a JavaScript run: console, stdin, assert and the test harness; then the learner code follows. */
  function jsPrelude(cfg, lockdown, makeOutput) {
    const post = lockdown(self)
    const output = makeOutput(post, cfg.cap)
    const show = (value) => {
      if (typeof value === "string") return value
      try {
        return JSON.stringify(value) ?? String(value)
      } catch {
        return String(value)
      }
    }
    const print =
      (stream) =>
      (...args) =>
        output.write(stream, args.map(show).join(" ") + "\n")
    const console = {
      log: print("stdout"),
      info: print("stdout"),
      debug: print("stdout"),
      warn: print("stderr"),
      error: print("stderr"),
    }
    Object.defineProperty(self, "console", { value: console, writable: false, configurable: false })
    const lines = cfg.stdin === "" ? [] : cfg.stdin.replace(/\n$/, "").split("\n")
    const results = []
    let error = null
    const describe = (exc) => (exc && exc.stack ? String(exc.stack).split("\n").slice(0, 4).join("\n") : String(exc))
    return {
      stdin: cfg.stdin,
      /** The next input line, or null at the end. */
      readline: () => (lines.length ? lines.shift() : null),
      assert(condition, message) {
        if (!condition) throw Object.assign(new Error(message || "Assertion failed"), { name: "AssertionError" })
      },
      fail(exc) {
        error = describe(exc)
      },
      async test(id, body) {
        if (error !== null) return results.push({ id, passed: false, message: "" })
        try {
          await body()
          results.push({ id, passed: true, message: "" })
        } catch (exc) {
          results.push({
            id,
            passed: false,
            message: exc && exc.name === "AssertionError" ? exc.message : describe(exc),
          })
        }
      },
      done() {
        post({ kind: "done", error, tests: results, truncated: output.truncated })
      },
    }
  }

  // - - - Workers - - -

  const shared = `${lockdown}\n${makeOutput}\n`

  // Always a classic worker: Chromium refuses to start a module worker from a blob: URL of this opaque-origin frame
  // (an error event without a message). ES module loaders (YoWASP clang) are loaded with import(), which classic
  // workers support.
  function blobWorker(source) {
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }))
    const worker = new Worker(url)
    URL.revokeObjectURL(url)
    return worker
  }

  // Runtime bodies by package (the PACKAGES names ensureLoaded is called with).
  const BODIES = {
    pyodide: pythonWorker,
    sqljs: sqlWorker,
    webr: rWorker,
    "xeus-haskell": haskellWorker,
    clang: clangWorker,
  }

  /** Persistent workers by package: {key, worker, ready}. A worker is dropped when it times out or crashes. */
  const loaded = new Map()

  function dropLoaded(name) {
    const entry = loaded.get(name)
    if (entry && entry.worker) entry.worker.terminate()
    loaded.delete(name)
  }

  /** How long a runtime may take to download and start. */
  const LOAD_LIMIT_MS = 60_000

  function ensureLoaded(name, asset) {
    const key = asset.base + asset.entry
    const existing = loaded.get(name)
    if (existing && existing.key === key) return existing
    dropLoaded(name)
    const body = BODIES[name]
    const cfg = { base: asset.base, entry: asset.entry, cap: OUTPUT_CAP }
    const source = `${shared}(${body})(${JSON.stringify(cfg)}, lockdown, makeOutput)`
    const entry = { key, worker: null, ready: null }
    // One start of the runtime worker: ready, or the first fatal message or error.
    const start = () =>
      new Promise((resolve, reject) => {
        if (loaded.get(name) !== entry) return reject(new Error("cancelled"))
        if (entry.worker) entry.worker.terminate()
        const worker = blobWorker(source)
        entry.worker = worker
        worker.onmessage = (event) => {
          const message = event.data
          if (message && message.kind === "ready") resolve()
          else if (message && message.kind === "fatal") reject(new Error(String(message.message)))
        }
        worker.onerror = (event) => {
          event.preventDefault()
          reject(new Error(event.message || "The runtime could not start"))
        }
      })
    const deadline = Date.now() + LOAD_LIMIT_MS
    // A network error or a 5xx while downloading is retried with backoff (retry.js); a 4xx (a missing runtime
    // file) fails at once. The loader is probed first so its HTTP status is known.
    const attempt = async () => {
      await IhspRetry.probe(key)
      await start()
    }
    entry.ready = new Promise((resolve, reject) => {
      // Loading has its own limit (the run limit starts once the runtime is ready): a runtime that never
      // answers must not hang the run, retries included.
      const timer = setTimeout(
        () => reject(new Error("The runtime could not start (no answer in 60 s)")),
        LOAD_LIMIT_MS,
      )
      IhspRetry.withRetry(attempt, { deadline })
        .then(resolve, reject)
        .finally(() => clearTimeout(timer))
    })
    entry.ready.catch(() => {
      if (loaded.get(name) === entry) dropLoaded(name)
    })
    loaded.set(name, entry)
    return entry
  }

  function jsWorker(code, tests, stdin) {
    const cfg = { cap: OUTPUT_CAP, stdin }
    const testCalls = tests
      .map((test) => `await __ihsp.test(${JSON.stringify(test.id)}, async () => {\n${test.code}\n});`)
      .join("\n")
    return blobWorker(
      `${shared}const __ihsp = (${jsPrelude})(${JSON.stringify(cfg)}, lockdown, makeOutput);\n` +
        `const assert = __ihsp.assert;\nconst stdin = __ihsp.stdin;\nconst readline = __ihsp.readline;\n` +
        `(async () => {\ntry {\n${code}\n;\n${testCalls}\n} catch (__e) { __ihsp.fail(__e) }\n__ihsp.done()\n})();\n`,
    )
  }

  function wasiRunner() {
    return blobWorker(`${shared}(${wasiWorker})(${JSON.stringify({ cap: OUTPUT_CAP })}, lockdown, makeOutput)`)
  }

  // The request in progress: a newer request aborts it (its workers are terminated).
  let current = null // {id, aborted, abort: () => void}

  /**
   * One execution in `worker` (fresh: terminated afterwards; persistent: dropped on timeout or crash). Streams the
   * output to the parent unless `quiet`; resolves with {error, tests, stdout, timedOut, truncated, aborted}.
   */
  function execute(run, worker, persistentName, message, transfer, timeLimitMs, quiet) {
    return new Promise((resolve) => {
      let stdout = ""
      let truncated = false
      let settled = false
      const end = (result) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        run.abort = () => {}
        if (!persistentName) worker.terminate()
        resolve({ error: null, tests: [], timedOut: false, aborted: false, ...result, stdout, truncated })
      }
      const kill = () => {
        if (persistentName) dropLoaded(persistentName)
        else worker.terminate()
      }
      const timer = setTimeout(() => {
        kill()
        end({ timedOut: true })
      }, timeLimitMs)
      run.abort = () => {
        kill()
        end({ aborted: true })
      }
      worker.onmessage = (event) => {
        const data = event.data
        if (!data || typeof data !== "object") return
        if (data.kind === "output" && (data.stream === "stdout" || data.stream === "stderr")) {
          if (typeof data.text !== "string") return
          if (data.stream === "stdout") stdout += data.text
          if (!quiet) send({ kind: "output", id: run.id, stream: data.stream, text: data.text })
        } else if (data.kind === "truncated") {
          truncated = true
        } else if (data.kind === "done") {
          truncated = truncated || Boolean(data.truncated)
          end({
            error: typeof data.error === "string" ? data.error : null,
            tests: Array.isArray(data.tests) ? data.tests : [],
          })
        }
      }
      worker.onerror = (event) => {
        event.preventDefault()
        if (persistentName) dropLoaded(persistentName)
        end({ error: event.message || "The program crashed" })
      }
      if (message) worker.postMessage(message, transfer || [])
    })
  }

  /** Compiles C/C++ in the clang worker; resolves with {wasm} or {error}. */
  async function compile(run, lang, asset, code) {
    run.runtime = { name: "clang", asset }
    const entry = ensureLoaded("clang", asset)
    await entry.ready
    if (run.aborted) return { error: null, aborted: true }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        dropLoaded("clang")
        resolve({ error: "Compilation took longer than 60 s." })
      }, COMPILE_LIMIT_MS)
      run.abort = () => {
        clearTimeout(timer)
        dropLoaded("clang")
        resolve({ error: null, aborted: true })
      }
      entry.worker.onmessage = (event) => {
        const data = event.data
        if (!data || data.kind !== "compiled") return
        clearTimeout(timer)
        run.abort = () => {}
        resolve(
          data.wasm instanceof Uint8Array ? { wasm: data.wasm } : { error: String(data.error || "Compilation failed") },
        )
      }
      entry.worker.onerror = (event) => {
        event.preventDefault()
        clearTimeout(timer)
        dropLoaded("clang")
        resolve({ error: event.message || "The compiler crashed" })
      }
      entry.worker.postMessage({ kind: "compile", lang, code })
    })
  }

  const normalize = (text) =>
    text
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trimEnd())
      .join("\n")
      .trimEnd()

  /**
   * The rows of an SQL result as compared with an expected output: without the header and its `--+--`
   * separator, cells trimmed and joined with " | ". A teacher writes the values only ("42", "1 | Alice").
   */
  const sqlRows = (text) => {
    const lines = text.replace(/\r\n/g, "\n").split("\n")
    const separator = (line) => line !== undefined && /^-+(-\+-+)*\s*$/.test(line)
    return (
      lines
        .filter((line, i) => !separator(line) && !separator(lines[i + 1]))
        // NULL is an empty cell, as the server grader prints it.
        .map((line) =>
          line
            .split("|")
            .map((cell) => (cell.trim() === "NULL" ? "" : cell.trim()))
            .join(" | "),
        )
        .join("\n")
    )
  }

  /** Assertion tests run inside the program run; the others only compare output. */
  const ASSERTING = ["python", "javascript", "sql"]

  async function startRun(request, run) {
    const { runtime, asset } = request
    send({ kind: "status", id: run.id, status: "loading" })
    let wasm = null
    let persistentName = null
    try {
      if (runtime === "c" || runtime === "cpp") {
        const compiled = await compile(run, runtime, asset, request.code)
        if (compiled.aborted || run.aborted) return
        if (compiled.error) return finish(run, { error: compiled.error })
        wasm = compiled.wasm
      } else if (runtime !== "javascript") {
        persistentName = PACKAGES[runtime]
        run.runtime = { name: persistentName, asset }
        await ensureLoaded(persistentName, asset).ready
      }
    } catch (error) {
      if (!run.aborted) finish(run, { error: String(error && error.message ? error.message : error) })
      return
    }
    if (run.aborted) return
    send({ kind: "status", id: run.id, status: "running" })

    /** One execution of the program with `stdin`; `tests` are assertion tests. */
    const once = (stdin, tests, quiet) => {
      if (runtime === "javascript")
        return execute(run, jsWorker(request.code, tests, stdin), null, null, null, request.timeLimitMs, quiet)
      if (wasm) {
        const copy = wasm.slice()
        return execute(
          run,
          wasiRunner(),
          null,
          { kind: "run", wasm: copy, stdin, tests },
          [copy.buffer],
          request.timeLimitMs,
          quiet,
        )
      }
      const entry = loaded.get(persistentName)
      if (!entry)
        return Promise.resolve({
          error: "The runtime stopped",
          tests: [],
          timedOut: false,
          aborted: false,
          stdout: "",
          truncated: false,
        })
      return execute(
        run,
        entry.worker,
        persistentName,
        { kind: "run", code: request.code, stdin, tests },
        null,
        request.timeLimitMs,
        quiet,
      )
    }

    const assertTests = ASSERTING.includes(runtime) ? request.tests.filter((test) => test.code.trim() !== "") : []
    const main = await once(
      request.stdin,
      assertTests.map(({ id, code }) => ({ id, code })),
      false,
    )
    if (main.aborted || run.aborted) return
    if (main.timedOut) return finish(run, { timedOut: true, truncated: main.truncated })
    const outcomes = new Map(main.tests.map((test) => [test.id, test]))

    for (const test of request.tests) {
      const asserted = assertTests.includes(test)
      if (test.expected === "") {
        if (!asserted)
          outcomes.set(test.id, {
            id: test.id,
            passed: false,
            message: "This runtime checks the output: set the expected output.",
          })
        continue
      }
      if (persistentName && !loaded.get(persistentName)) {
        await ensureLoaded(persistentName, asset).ready.catch(() => {})
        if (run.aborted) return
      }
      const io = await once(test.stdin, [], true)
      if (io.aborted || run.aborted) return
      const previous = outcomes.get(test.id)
      if (io.timedOut) {
        outcomes.set(test.id, { id: test.id, passed: false, message: "Time limit exceeded." })
      } else if (io.error !== null) {
        outcomes.set(test.id, { id: test.id, passed: false, message: io.error.slice(0, 1000) })
      } else if (
        runtime === "sql"
          ? normalize(sqlRows(io.stdout)) !== normalize(sqlRows(test.expected))
          : normalize(io.stdout) !== normalize(test.expected)
      ) {
        outcomes.set(test.id, {
          id: test.id,
          passed: false,
          message: ("Expected output:\n" + test.expected + "\nActual output:\n" + io.stdout).slice(0, 1000),
        })
      } else if (!asserted || (previous && previous.passed === true)) {
        outcomes.set(test.id, { id: test.id, passed: true, message: "" })
      }
    }
    finish(run, { error: main.error, truncated: main.truncated, tests: [...outcomes.values()] })
  }

  function finish(run, result) {
    if (current !== run) return
    current = null
    const byId = new Map((result.tests || []).map((test) => [test.id, test]))
    send({
      kind: "result",
      id: run.id,
      error: typeof result.error === "string" ? result.error.slice(0, 4000) : null,
      timedOut: Boolean(result.timedOut),
      truncated: Boolean(result.truncated),
      tests: run.tests.map((test) => {
        const found = byId.get(test.id)
        return {
          id: test.id,
          passed: Boolean(found && found.passed === true),
          message: found && typeof found.message === "string" ? found.message.slice(0, 1000) : "",
        }
      }),
    })
  }

  async function startCompile(request, run) {
    let result
    try {
      result = await compile(run, request.runtime, request.asset, request.code)
    } catch (error) {
      result = { error: String(error && error.message ? error.message : error) }
    }
    if (result.aborted || current !== run) return
    current = null
    if (result.wasm) send({ kind: "compiled", id: run.id, wasm: result.wasm, error: null }, [result.wasm.buffer])
    else send({ kind: "compiled", id: run.id, wasm: null, error: String(result.error).slice(0, 4000) })
  }

  /** A warm request: a runtime to load ahead of the first run, or null. */
  function parseWarm(data) {
    if (!str(data.id, 64) || data.id === "" || !RUNTIMES.includes(data.runtime) || data.runtime === "javascript")
      return null
    const asset = parseAsset(data.asset)
    return asset ? { id: data.id, name: PACKAGES[data.runtime], asset } : null
  }

  /** Ends the request in progress; a runtime it terminated is started again for the next run. */
  function stopCurrent() {
    if (!current) return
    const run = current
    current = null
    run.aborted = true
    run.abort()
    const runtime = run.runtime
    if (runtime && !loaded.has(runtime.name)) ensureLoaded(runtime.name, runtime.asset).ready.catch(() => {})
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== LMS_ORIGIN) return
    const data = event.data
    if (data && typeof data === "object" && data.type === TYPE && data.kind === "stop") return stopCurrent()
    if (data && typeof data === "object" && data.type === TYPE && data.kind === "warm") {
      const warm = parseWarm(data)
      if (!warm) return
      ensureLoaded(warm.name, warm.asset).ready.then(
        () => send({ kind: "warmed", id: warm.id, ok: true, error: null }),
        (error) =>
          send({
            kind: "warmed",
            id: warm.id,
            ok: false,
            error: String(error && error.message ? error.message : error).slice(0, 4000),
          }),
      )
      return
    }
    const request = parseRequest(data)
    if (!request) return
    if (current) {
      // A new request replaces the running one: stop it.
      current.aborted = true
      current.abort()
    }
    const run = {
      id: request.id,
      tests: request.kind === "run" ? request.tests : [],
      aborted: false,
      abort: () => {},
      runtime: null,
    }
    current = run
    void (request.kind === "run" ? startRun(request, run) : startCompile(request, run))
  })
  send({ kind: "hello" })
})()
