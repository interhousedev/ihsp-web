import type { CodeRuntime, LearningCodeTest } from "@ihsp/api"
import type { RunResult } from "../../utils/code-runner"

/** One testcase of the panel: a public example test (read-only, with its expected output) or a custom one. */
export type TestCase = { id: string; input: string; expected: string | null; custom: boolean }

export type CaseStatus = "passed" | "failed" | "ran" | "error"

/** The outcome of one case: `expected` is null for a custom case, which only shows its output. */
export type CaseResult = {
  id: string
  status: CaseStatus
  input: string
  expected: string | null
  actual: string
  error: string
}

const MAX_CUSTOM_CASES = 20

/** The public example tests that are input/output cases (an assertion script alone is not one). */
export function publicCases(tests: readonly LearningCodeTest[]): TestCase[] {
  return tests
    .filter((test) => !test.hidden && (test.stdin !== "" || test.expected_stdout !== ""))
    .map((test) => ({ id: test.id, input: test.stdin, expected: test.expected_stdout, custom: false }))
}

export const customCasesKey = (blockId: string, runtime: CodeRuntime) => `ihsp:code-cases:${blockId}:${runtime}`

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">

/** The custom cases a learner kept for this block and language in this browser. */
export function loadCustomCases(store: Store | null, blockId: string, runtime: CodeRuntime): TestCase[] {
  try {
    const raw = store?.getItem(customCasesKey(blockId, runtime))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (entry): entry is { id: string; input: string } =>
          typeof entry === "object" &&
          entry !== null &&
          typeof entry.id === "string" &&
          typeof entry.input === "string",
      )
      .slice(0, MAX_CUSTOM_CASES)
      .map((entry) => ({ id: entry.id, input: entry.input, expected: null, custom: true }))
  } catch {
    return []
  }
}

export function saveCustomCases(
  store: Store | null,
  blockId: string,
  runtime: CodeRuntime,
  cases: readonly TestCase[],
) {
  const key = customCasesKey(blockId, runtime)
  const custom = cases.filter((entry) => entry.custom).map(({ id, input }) => ({ id, input }))
  try {
    if (custom.length === 0) store?.removeItem(key)
    else store?.setItem(key, JSON.stringify(custom))
  } catch {
    // Storage full or blocked: the cases live for this visit only.
  }
}

/** Adds a custom case copying the inputs of the selected case; answers the cases and the new selection. */
export function addCustomCase(
  cases: readonly TestCase[],
  selectedId: string | null,
  newId: string,
): { cases: TestCase[]; selected: string } {
  if (cases.filter((entry) => entry.custom).length >= MAX_CUSTOM_CASES)
    return { cases: [...cases], selected: selectedId ?? cases[0]?.id ?? "" }
  const source = cases.find((entry) => entry.id === selectedId) ?? cases[cases.length - 1]
  const added: TestCase = { id: newId, input: source?.input ?? "", expected: null, custom: true }
  return { cases: [...cases, added], selected: newId }
}

/** Removes a custom case (public cases stay); the selection moves to the previous case. */
export function removeCustomCase(
  cases: readonly TestCase[],
  id: string,
  selectedId: string | null,
): { cases: TestCase[]; selected: string | null } {
  const index = cases.findIndex((entry) => entry.id === id)
  if (index < 0 || !cases[index].custom) return { cases: [...cases], selected: selectedId }
  const next = cases.filter((entry) => entry.id !== id)
  const selected = selectedId === id ? (next[Math.max(0, index - 1)]?.id ?? null) : selectedId
  return { cases: next, selected }
}

export function editCustomCase(cases: readonly TestCase[], id: string, input: string): TestCase[] {
  return cases.map((entry) => (entry.id === id && entry.custom ? { ...entry, input } : entry))
}

/** Output comparison as the grader does it: line endings and trailing whitespace do not count. */
export function sameOutput(actual: string, expected: string): boolean {
  const norm = (text: string) =>
    text
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.trimEnd())
      .join("\n")
      .trimEnd()
  return norm(actual) === norm(expected)
}

/** The outcome of one case from its run. */
export function caseResult(entry: TestCase, run: RunResult): CaseResult {
  const actual = run.stdout ?? ""
  const base = { id: entry.id, input: entry.input, expected: entry.expected, actual }
  const failure = run.missingRuntime ? "runtimeMissing" : run.timedOut ? "timedOut" : run.stopped ? "stopped" : ""
  if (failure || run.error) return { ...base, status: "error", error: run.error ?? failure }
  if (entry.expected === null) return { ...base, status: "ran", error: "" }
  return { ...base, status: sameOutput(actual, entry.expected) ? "passed" : "failed", error: "" }
}

/**
 * Switches the editor to another language, keeping one source per language: the current code is stored under
 * the old language and the new one starts from its saved source or its starter.
 */
export function switchLanguage(
  sources: Readonly<Record<string, string>>,
  from: CodeRuntime,
  code: string,
  to: CodeRuntime,
  starterOf: (runtime: CodeRuntime) => string,
): { sources: Record<string, string>; code: string } {
  const next = { ...sources, [from]: code }
  return { sources: next, code: next[to] ?? starterOf(to) }
}
