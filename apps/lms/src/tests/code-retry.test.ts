import { describe, expect, test } from "bun:test"
import { createRunThrottle, gradeWithRetry, MAX_AUTO_WAIT_S } from "../features/player/utils/code-runner"
import "../../public/code-runner/retry.js"

type Retry = {
  withRetry: <T>(
    attempt: (n: number) => Promise<T>,
    options?: { now?: () => number; sleep?: (ms: number) => Promise<void>; delays?: number[]; deadline?: number },
  ) => Promise<T>
  isTransient: (error: unknown) => boolean
}
// retry.js is a plain script of the runner frame: it publishes its helpers on globalThis, untyped.
const retry: Retry = Reflect.get(globalThis, "IhspRetry")
const { withRetry, isTransient } = retry

const problem = (status: number, params: Record<string, unknown> = {}, type = "x") =>
  Object.assign(new Error(type), { status, type, params })
const network = () => Object.assign(new Error("offline"), { status: 0, type: "network/unreachable", params: {} })

function recorder() {
  const waits: number[] = []
  return { waits, sleep: async (ms: number) => void waits.push(ms) }
}

describe("grade retry", () => {
  test("retries a network error once with the same idempotency key", async () => {
    const keys: string[] = []
    const { waits, sleep } = recorder()
    const result = await gradeWithRetry(
      async (headers) => {
        keys.push(headers["Idempotency-Key"])
        if (keys.length === 1) throw network()
        return "graded"
      },
      { sleep },
    )
    expect(result).toBe("graded")
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
    expect(waits).toEqual([1000])
  })

  test.each([502, 503, 504])("retries a %i once, then gives up", async (status) => {
    let calls = 0
    const { sleep } = recorder()
    const failing = gradeWithRetry(
      async () => {
        calls += 1
        throw problem(status)
      },
      { sleep },
    )
    await expect(failing).rejects.toMatchObject({ status })
    expect(calls).toBe(2)
  })

  test("honours a short Retry-After of a 429 once", async () => {
    let calls = 0
    const { waits, sleep } = recorder()
    const failing = gradeWithRetry(
      async () => {
        calls += 1
        throw problem(429, { retry_after: 3 }, "common/rate-limited")
      },
      { sleep },
    )
    await expect(failing).rejects.toMatchObject({ status: 429 })
    expect(calls).toBe(2)
    expect(waits).toEqual([3000])
  })

  test("does not retry a 4xx or a long Retry-After", async () => {
    for (const error of [
      problem(400),
      problem(422),
      problem(429, { retry_after: MAX_AUTO_WAIT_S + 1 }),
      problem(429),
    ]) {
      let calls = 0
      const { waits, sleep } = recorder()
      await expect(
        gradeWithRetry(
          async () => {
            calls += 1
            throw error
          },
          { sleep },
        ),
      ).rejects.toBe(error)
      expect(calls).toBe(1)
      expect(waits).toEqual([])
    }
  })
})

describe("runtime download retry", () => {
  test("classifies network errors and 5xx as transient, 4xx as final", () => {
    expect(isTransient(new TypeError("Failed to fetch"))).toBe(true)
    expect(isTransient(Object.assign(new Error("x"), { status: 503 }))).toBe(true)
    expect(isTransient(Object.assign(new Error("x"), { status: 404 }))).toBe(false)
    expect(isTransient(new Error("SyntaxError in user code"))).toBe(false)
  })

  test("backs off on transient errors until the download succeeds", async () => {
    const { waits, sleep } = recorder()
    let n = 0
    const value = await withRetry(
      async () => {
        n += 1
        if (n < 3) throw new TypeError("Failed to fetch")
        return "ready"
      },
      { sleep, now: () => 0, deadline: 60_000 },
    )
    expect(value).toBe("ready")
    expect(waits).toEqual([500, 1500])
  })

  test("stops at the attempt budget and on a 4xx", async () => {
    const { waits, sleep } = recorder()
    let n = 0
    await expect(
      withRetry(
        async () => {
          n += 1
          throw new TypeError("Failed to fetch")
        },
        { sleep, now: () => 0, deadline: 60_000 },
      ),
    ).rejects.toThrow("Failed to fetch")
    expect(n).toBe(4)
    expect(waits).toEqual([500, 1500, 3000])

    let m = 0
    await expect(
      withRetry(
        async () => {
          m += 1
          throw Object.assign(new Error("missing"), { status: 404 })
        },
        { sleep, now: () => 0 },
      ),
    ).rejects.toThrow("missing")
    expect(m).toBe(1)
  })

  test("never waits past the load deadline", async () => {
    const { waits, sleep } = recorder()
    let clock = 0
    let n = 0
    await expect(
      withRetry(
        async () => {
          n += 1
          clock += 59_600
          throw new TypeError("Failed to fetch")
        },
        { sleep, now: () => clock, deadline: 60_000 },
      ),
    ).rejects.toThrow()
    expect(n).toBe(1)
    expect(waits).toEqual([])
  })
})

describe("run throttle", () => {
  test("enforces a gap between runs and a per-window limit", () => {
    let clock = 0
    const throttle = createRunThrottle({ limit: 3, windowMs: 10_000, gapMs: 1000, now: () => clock })
    expect(throttle.take()).toBe(0)
    expect(throttle.take()).toBe(1000)
    clock = 1000
    expect(throttle.take()).toBe(0)
    clock = 2000
    expect(throttle.take()).toBe(0)
    clock = 3000
    expect(throttle.take()).toBe(7000)
    clock = 10_000
    expect(throttle.take()).toBe(0)
  })
})
