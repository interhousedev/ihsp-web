import { describe, expect, it } from "bun:test"
import { parseBulkTests } from "./bulk-tests"

describe("parseBulkTests", () => {
  it("returns nothing for empty text", () => {
    expect(parseBulkTests("  \n ")).toEqual({ cases: [], errors: [] })
  })

  it("parses a JSON array with an optional hidden flag", () => {
    const { cases, errors } = parseBulkTests(
      '[{"input":"1 2","expected":"3"},{"input":"5","expected":"5","hidden":true}]',
    )
    expect(errors).toEqual([])
    expect(cases).toEqual([
      { input: "1 2", expected: "3", hidden: false },
      { input: "5", expected: "5", hidden: true },
    ])
  })

  it("reports JSON mistakes with line numbers", () => {
    const syntax = parseBulkTests('[\n{"input":"a","expected":"b"},\n{"input": }\n]')
    expect(syntax.errors[0]?.code).toBe("invalidJson")
    expect(parseBulkTests('{"input":"a"}').errors).toEqual([{ line: 1, code: "notArray" }])
    const items = parseBulkTests(
      '[\n{"input":"a","expected":"b"},\n{"input":1,"expected":"b"},\n"x",\n{"input":"a","expected":"b","hidden":"yes"}\n]',
    )
    expect(items.cases).toHaveLength(1)
    expect(items.errors).toEqual([
      { line: 3, code: "badInput" },
      { line: 4, code: "notObject" },
      { line: 5, code: "badHidden" },
    ])
  })

  it("parses the block format", () => {
    const { cases, errors } = parseBulkTests("1 2\n===\n3\n---\nline1\nline2\n===\nout1\nout2\n")
    expect(errors).toEqual([])
    expect(cases).toEqual([
      { input: "1 2", expected: "3", hidden: false },
      { input: "line1\nline2", expected: "out1\nout2", hidden: false },
    ])
  })

  it("marks a case hidden with a first-line # hidden", () => {
    const { cases, errors } = parseBulkTests("4\n===\n16\n---\n# hidden\n5\n===\n25")
    expect(errors).toEqual([])
    expect(cases.map((item) => item.hidden)).toEqual([false, true])
    expect(cases[1]).toEqual({ input: "5", expected: "25", hidden: true })
  })

  it("accepts an empty input and skips empty cases", () => {
    const { cases, errors } = parseBulkTests("===\nhello\n---\n\n---\n")
    expect(errors).toEqual([])
    expect(cases).toEqual([{ input: "", expected: "hello", hidden: false }])
  })

  it("reports block errors with the line of the case", () => {
    const { cases, errors } = parseBulkTests("1\n===\n2\n---\nno separator\nhere\n---\n# hidden\n3\n===\n")
    expect(cases).toHaveLength(1)
    expect(errors).toEqual([
      { line: 5, code: "missingSeparator" },
      { line: 10, code: "emptyExpected" },
    ])
  })
})
