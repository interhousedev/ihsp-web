/** Parsing of the "Add several tests" text: a JSON array or the block format. Pure; no UI, no ids. */

export type BulkCase = { input: string; expected: string; hidden: boolean }

export type BulkErrorCode =
  | "invalidJson"
  | "notArray"
  | "notObject"
  | "badInput"
  | "badExpected"
  | "badHidden"
  | "missingSeparator"
  | "emptyExpected"

/** `line` is 1-based in the pasted text; `detail` is the parser's own message for `invalidJson`. */
export type BulkError = { line: number; code: BulkErrorCode; detail?: string }

export type BulkResult = { cases: BulkCase[]; errors: BulkError[] }

export const CASE_SEPARATOR = "---"
export const IO_SEPARATOR = "==="
export const HIDDEN_MARKER = "# hidden"

/** The 1-based line of a character offset. */
function lineAt(text: string, offset: number): number {
  let line = 1
  for (let i = 0; i < offset && i < text.length; i++) if (text[i] === "\n") line++
  return line
}

/** The lines on which each element of the top-level array starts (outside strings). */
function itemLines(text: string): number[] {
  const lines: number[] = []
  let depth = 0
  let inString = false
  let line = 1
  let pending = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === "\n") line++
    if (inString) {
      if (ch === "\\") i++
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      if (depth === 1 && pending) {
        lines.push(line)
        pending = false
      }
    } else if (ch === "[" || ch === "{") {
      if (depth === 1 && pending) {
        lines.push(line)
        pending = false
      }
      depth++
    } else if (ch === "]" || ch === "}") depth--
    else if (ch === "," && depth === 1) pending = true
    else if (depth === 1 && pending && ch && !/\s/.test(ch)) {
      lines.push(line)
      pending = false
    }
    if (depth === 1 && ch === "[" && lines.length === 0) pending = true
  }
  return lines
}

function parseJson(text: string): BulkResult {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught)
    const position = /position (\d+)/.exec(message)
    return {
      cases: [],
      errors: [{ line: position ? lineAt(text, Number(position[1])) : 1, code: "invalidJson", detail: message }],
    }
  }
  if (!Array.isArray(value)) return { cases: [], errors: [{ line: 1, code: "notArray" }] }
  const lines = itemLines(text)
  const cases: BulkCase[] = []
  const errors: BulkError[] = []
  value.forEach((item: unknown, index) => {
    const line = lines[index] ?? 1
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      errors.push({ line, code: "notObject" })
      return
    }
    const { input, expected, hidden } = item as Record<string, unknown>
    if (typeof input !== "string") errors.push({ line, code: "badInput" })
    else if (typeof expected !== "string") errors.push({ line, code: "badExpected" })
    else if (hidden !== undefined && typeof hidden !== "boolean") errors.push({ line, code: "badHidden" })
    else cases.push({ input, expected, hidden: hidden === true })
  })
  return { cases, errors }
}

function parseBlocks(text: string): BulkResult {
  const cases: BulkCase[] = []
  const errors: BulkError[] = []
  const rows = text.replace(/\r\n?/g, "\n").split("\n")
  let chunk: { line: number; text: string }[] = []

  function flush() {
    const meaningful = chunk.findIndex((row) => row.text.trim() !== "")
    if (meaningful === -1) {
      chunk = []
      return
    }
    const first = chunk[meaningful]!
    let body = chunk.slice(meaningful)
    let hidden = false
    if (first.text.trim().toLowerCase() === HIDDEN_MARKER) {
      hidden = true
      body = body.slice(1)
    }
    const split = body.findIndex((row) => row.text.trim() === IO_SEPARATOR)
    if (split === -1) errors.push({ line: first.line, code: "missingSeparator" })
    else {
      const input = body
        .slice(0, split)
        .map((row) => row.text)
        .join("\n")
      const expected = body
        .slice(split + 1)
        .map((row) => row.text)
        .join("\n")
      if (expected.trim() === "") errors.push({ line: body[split]!.line, code: "emptyExpected" })
      else cases.push({ input: input.replace(/\n+$/, ""), expected: expected.replace(/\n+$/, ""), hidden })
    }
    chunk = []
  }

  rows.forEach((row, index) => {
    if (row.trim() === CASE_SEPARATOR) flush()
    else chunk.push({ line: index + 1, text: row })
  })
  flush()
  return { cases, errors }
}

/** Parses pasted tests; a text starting with `[` or `{` is JSON, anything else the block format. Empty text gives nothing. */
export function parseBulkTests(text: string): BulkResult {
  const trimmed = text.trim()
  if (trimmed === "") return { cases: [], errors: [] }
  return trimmed.startsWith("[") || trimmed.startsWith("{") ? parseJson(text) : parseBlocks(text)
}
