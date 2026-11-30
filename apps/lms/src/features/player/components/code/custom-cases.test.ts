import { describe, expect, it } from "bun:test"
import type { CodeRuntime, LearningCodeTest } from "@ihsp/api"
import { EMPTY_RESULT } from "../../utils/code-runner"
import {
  addCustomCase,
  caseResult,
  customCasesKey,
  editCustomCase,
  loadCustomCases,
  publicCases,
  removeCustomCase,
  saveCustomCases,
  switchLanguage,
  type TestCase,
} from "./custom-cases"
import { languageExtension } from "./language-extension"

const ALL_RUNTIMES: CodeRuntime[] = ["javascript", "sql", "python", "c", "cpp", "r", "haskell", "web", "validate"]

const test = (id: string, stdin: string, expected: string, hidden = false): LearningCodeTest => ({
  id,
  name: id,
  hidden,
  code: "",
  stdin,
  expected_stdout: expected,
})

function memoryStore() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

describe("languageExtension", () => {
  it("returns an extension for every runtime", () => {
    for (const runtime of ALL_RUNTIMES) {
      const extension = languageExtension(runtime)
      expect(Array.isArray(extension)).toBe(true)
      expect((extension as unknown[]).length).toBeGreaterThan(0)
    }
  })
})

describe("switchLanguage", () => {
  const starter = (runtime: CodeRuntime) => `starter:${runtime}`

  it("keeps the code of each language", () => {
    let state = { sources: { python: "print(1)" } as Record<string, string>, code: "print(2)" }
    state = switchLanguage(state.sources, "python", "print(2)", "cpp", starter)
    expect(state.code).toBe("starter:cpp")
    expect(state.sources.python).toBe("print(2)")

    state = switchLanguage(state.sources, "cpp", "int main(){}", "python", starter)
    expect(state.code).toBe("print(2)")
    expect(state.sources.cpp).toBe("int main(){}")

    state = switchLanguage(state.sources, "python", state.code, "cpp", starter)
    expect(state.code).toBe("int main(){}")
  })
})

describe("custom cases", () => {
  const examples = publicCases([test("t1", "1 2", "3"), test("t2", "5 5", "10"), test("h", "", "", true)])

  it("lists public io tests as read-only cases", () => {
    expect(examples.map((entry) => entry.id)).toEqual(["t1", "t2"])
    expect(examples.every((entry) => !entry.custom && entry.expected !== null)).toBe(true)
  })

  it("adds a case copying the selected inputs, edits and removes it", () => {
    const added = addCustomCase(examples, "t2", "c1")
    expect(added.selected).toBe("c1")
    expect(added.cases).toHaveLength(3)
    expect(added.cases[2]).toEqual({ id: "c1", input: "5 5", expected: null, custom: true })

    const edited = editCustomCase(added.cases, "c1", "7 8")
    expect(edited[2].input).toBe("7 8")
    // Public cases are read-only.
    expect(editCustomCase(edited, "t1", "x")[0].input).toBe("1 2")

    const removed = removeCustomCase(edited, "c1", "c1")
    expect(removed.cases.map((entry) => entry.id)).toEqual(["t1", "t2"])
    expect(removed.selected).toBe("t2")
    // A public case cannot be removed.
    expect(removeCustomCase(removed.cases, "t1", "t1").cases).toHaveLength(2)
  })

  it("persists custom cases per block and language", () => {
    const store = memoryStore()
    const cases = addCustomCase(examples, "t1", "c1").cases
    saveCustomCases(store, "b1", "python", cases)
    expect(store.data.has(customCasesKey("b1", "python"))).toBe(true)
    expect(loadCustomCases(store, "b1", "python")).toEqual([{ id: "c1", input: "1 2", expected: null, custom: true }])
    expect(loadCustomCases(store, "b1", "cpp")).toEqual([])

    saveCustomCases(store, "b1", "python", examples)
    expect(store.data.has(customCasesKey("b1", "python"))).toBe(false)
  })

  it("ignores broken storage", () => {
    const store = memoryStore()
    store.setItem(customCasesKey("b1", "python"), "{not json")
    expect(loadCustomCases(store, "b1", "python")).toEqual([])
    expect(loadCustomCases(null, "b1", "python")).toEqual([])
  })
})

describe("caseResult", () => {
  const publicCase: TestCase = { id: "t1", input: "1 2", expected: "3", custom: false }
  const customCase: TestCase = { id: "c1", input: "4 4", expected: null, custom: true }

  it("passes a public case with the expected output, ignoring trailing whitespace", () => {
    const result = caseResult(publicCase, { ...EMPTY_RESULT, stdout: "3  \r\n" })
    expect(result).toMatchObject({ status: "passed", expected: "3", actual: "3  \r\n", error: "" })
  })

  it("fails a public case and shows expected vs actual", () => {
    const result = caseResult(publicCase, { ...EMPTY_RESULT, stdout: "4\n" })
    expect(result).toMatchObject({ status: "failed", expected: "3", actual: "4\n" })
  })

  it("shows only the output of a custom case", () => {
    const result = caseResult(customCase, { ...EMPTY_RESULT, stdout: "8\n" })
    expect(result).toMatchObject({ status: "ran", expected: null, actual: "8\n" })
  })

  it("reports a run error or time-out", () => {
    expect(caseResult(publicCase, { ...EMPTY_RESULT, error: "SyntaxError" })).toMatchObject({
      status: "error",
      error: "SyntaxError",
    })
    expect(caseResult(customCase, { ...EMPTY_RESULT, timedOut: true })).toMatchObject({
      status: "error",
      error: "timedOut",
    })
  })
})
