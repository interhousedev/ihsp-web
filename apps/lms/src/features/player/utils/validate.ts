import Ajv from "ajv"
import { load as loadYaml } from "js-yaml"
import { parse as parseIni } from "ini"
import { parse as parseToml } from "smol-toml"

export type ValidateFormat = "yaml" | "json" | "toml" | "ini"

export interface ValidateIssue {
  /** 1-based line, or null when it cannot be derived. */
  line: number | null
  column: number | null
  message: string
  kind: "syntax" | "schema"
}

export interface ValidateResult {
  ok: boolean
  issues: ValidateIssue[]
}

type Parsed = { value: unknown } | { issue: ValidateIssue }

function syntax(line: number | null, column: number | null, message: string): Parsed {
  return { issue: { line, column, message, kind: "syntax" } }
}

function lineColumnAt(source: string, pos: number) {
  const head = source.slice(0, Math.max(0, Math.min(pos, source.length)))
  const lines = head.split("\n")
  return { line: lines.length, column: lines[lines.length - 1].length + 1 }
}

function firstLine(message: string) {
  return message.split("\n")[0]
}

function parseJson(source: string): Parsed {
  try {
    return { value: JSON.parse(source) }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const lc = /line (\d+) column (\d+)/.exec(message)
    if (lc) return syntax(Number(lc[1]), Number(lc[2]), message)
    const pos = /position (\d+)/.exec(message)
    if (pos) {
      const { line, column } = lineColumnAt(source, Number(pos[1]))
      return syntax(line, column, message)
    }
    // Unexpected end of input: point at the end of the text.
    const { line, column } = lineColumnAt(source, source.length)
    return syntax(line, column, message)
  }
}

function parseYaml(source: string): Parsed {
  try {
    return { value: loadYaml(source) }
  } catch (error) {
    const e = error as { reason?: string; message?: string; mark?: { line: number; column: number } }
    const message = e.reason ?? firstLine(e.message ?? String(error))
    return e.mark ? syntax(e.mark.line + 1, e.mark.column + 1, message) : syntax(null, null, message)
  }
}

function parseTomlSource(source: string): Parsed {
  try {
    return { value: parseToml(source) }
  } catch (error) {
    const e = error as { line?: number; column?: number; message?: string }
    const message = firstLine(e.message ?? String(error))
    return typeof e.line === "number" ? syntax(e.line, e.column ?? null, message) : syntax(null, null, message)
  }
}

const INI_KEY = /^[^=;#\s][^=]*=|^[^=;#\s][^=]*$/

/** The ini package accepts nearly anything, so malformed lines are checked by hand. */
function parseIniSource(source: string): Parsed {
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i].trim()
    if (!text || text.startsWith(";") || text.startsWith("#")) continue
    if (text.startsWith("[")) {
      if (!/^\[[^\][]+\]\s*([;#].*)?$/.test(text)) {
        return syntax(i + 1, 1, "Malformed section header")
      }
      continue
    }
    if (text.startsWith("=")) return syntax(i + 1, 1, "Missing key before '='")
    if (!INI_KEY.test(text)) return syntax(i + 1, 1, "Malformed line")
  }
  try {
    return { value: parseIni(source) }
  } catch (error) {
    return syntax(null, null, firstLine(error instanceof Error ? error.message : String(error)))
  }
}

function parse(source: string, format: ValidateFormat): Parsed {
  if (format === "json") return parseJson(source)
  if (format === "yaml") return parseYaml(source)
  if (format === "toml") return parseTomlSource(source)
  return parseIniSource(source)
}

/** Best-effort line of a JSON pointer: finds the last object key of the path in order. */
export function lineOfPath(source: string, instancePath: string): number | null {
  const keys = instancePath
    .split("/")
    .slice(1)
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))
    .filter((s) => !/^\d+$/.test(s))
  if (!keys.length) return 1
  let offset = 0
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const re = new RegExp(`(^|[\\s{,"'\\[])${escaped}["']?\\s*[:=]`, "m")
    const match = re.exec(source.slice(offset))
    if (!match) return null
    offset += match.index + match[0].length
  }
  return lineColumnAt(source, offset).line
}

export function validateSource(
  source: string,
  format: ValidateFormat,
  schema?: Record<string, unknown> | null,
): ValidateResult {
  const parsed = parse(source, format)
  if ("issue" in parsed) return { ok: false, issues: [parsed.issue] }
  if (!schema) return { ok: true, issues: [] }

  let check
  try {
    check = new Ajv({ strict: false, allErrors: true }).compile(schema)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, issues: [{ line: null, column: null, message, kind: "schema" }] }
  }
  if (check(parsed.value)) return { ok: true, issues: [] }
  const issues = (check.errors ?? []).map((e): ValidateIssue => {
    const missing = e.keyword === "required" ? (e.params as { missingProperty?: string }).missingProperty : null
    const path = e.instancePath || "(root)"
    return {
      line: lineOfPath(source, e.instancePath),
      column: null,
      message: missing ? `${path}: missing "${missing}"` : `${path}: ${e.message ?? "invalid"}`,
      kind: "schema",
    }
  })
  return { ok: false, issues }
}
