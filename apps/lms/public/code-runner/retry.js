// Bounded retries of the runtime download for runner.js (loaded before it by runner.html; plain script, no
// imports, because the frame has an opaque origin). A network error or a 5xx is retried with exponential backoff
// as long as the whole load stays inside its deadline (the 60 s load limit of runner.js); a 4xx is final.
"use strict"
;(() => {
  const BACKOFF_MS = [500, 1500, 3000]

  /** An error the next attempt may not repeat: a failed fetch or a server error, never a 4xx. */
  function isTransient(error) {
    if (!error) return false
    if (typeof error.status === "number") return error.status >= 500
    return /network|failed to fetch|load failed|failed to load|fetch|5\d\d/i.test(String(error.message || error))
  }

  /**
   * Runs `attempt(n)` until it resolves, the error is not transient, the backoff list is used up or the next
   * wait would cross `deadline` (a `now()` timestamp).
   */
  async function withRetry(attempt, options = {}) {
    const now = options.now || Date.now
    const sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
    const delays = options.delays || BACKOFF_MS
    const deadline = options.deadline ?? now() + 60_000
    for (let n = 0; ; n += 1) {
      try {
        return await attempt(n)
      } catch (error) {
        const wait = delays[n]
        if (wait === undefined || !isTransient(error) || now() + wait >= deadline) throw error
        await sleep(wait)
      }
    }
  }

  /** Fetches `url`, turning a non-2xx answer into an error with its status (so 5xx retries and 4xx does not). */
  async function probe(url) {
    const response = await fetch(url, { cache: "force-cache" })
    if (!response.ok) {
      const error = new Error(`The runtime file answered HTTP ${response.status}: ${url}`)
      error.status = response.status
      throw error
    }
  }

  globalThis.IhspRetry = { withRetry, isTransient, probe }
})()
