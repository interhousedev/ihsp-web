import { describe, expect, test } from "bun:test"
import { validateSource } from "../features/player/utils/validate"

describe("validateSource", () => {
  test("json error has line and column", () => {
    const r = validateSource('{\n  "a": 1,\n  "b": \n}', "json")
    expect(r.ok).toBe(false)
    expect(r.issues[0].line).toBe(4)
  })

  test("yaml error has line", () => {
    const r = validateSource("a: 1\nb: [1, 2\nc: 3\n", "yaml")
    expect(r.ok).toBe(false)
    expect(r.issues[0].line).toBeGreaterThanOrEqual(2)
  })

  test("toml error has line", () => {
    const r = validateSource("a = 1\nb = \nc = 3", "toml")
    expect(r.ok).toBe(false)
    expect(r.issues[0].line).toBe(2)
  })

  test("ini error has line", () => {
    const r = validateSource("[ok]\na=1\n[broken\nb=2", "ini")
    expect(r.ok).toBe(false)
    expect(r.issues[0].line).toBe(3)
  })

  test("valid sources pass", () => {
    expect(validateSource("a: 1", "yaml").ok).toBe(true)
    expect(validateSource('{"a":1}', "json").ok).toBe(true)
    expect(validateSource("a = 1", "toml").ok).toBe(true)
    expect(validateSource("[s]\na=1", "ini").ok).toBe(true)
  })

  test("schema failure is reported with a line", () => {
    const schema = {
      type: "object",
      properties: { age: { type: "number" } },
      required: ["name"],
    }
    const r = validateSource('{\n  "age": "x"\n}', "json", schema)
    expect(r.ok).toBe(false)
    expect(r.issues.every((i) => i.kind === "schema")).toBe(true)
    expect(r.issues.some((i) => i.message.includes("name"))).toBe(true)
    expect(r.issues.find((i) => i.message.includes("/age"))?.line).toBe(2)
  })
})
