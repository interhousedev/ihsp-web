import { describe, expect, it } from "bun:test"
import type { CodeTest } from "@ihsp/api"
import { newCodeBlock } from "./content-ops"
import {
  blockLanguages,
  languageContent,
  patchLanguage,
  toggleLanguage,
  withLanguagesFor,
  type MultiCodeBlock,
} from "./code-languages"

const test = (id: string): CodeTest => ({ id, name: id, code: "", stdin: "1", expected_stdout: "2", hidden: false })
const fixed = newCodeBlock()
const base = (): MultiCodeBlock => ({ ...fixed, runtime: "python", starter: "py", solution: "py-sol" })

describe("code languages", () => {
  it("keeps the default language first and is single-language by default", () => {
    expect(blockLanguages(base())).toEqual(["python"])
    expect(blockLanguages(toggleLanguage(base(), "cpp"))).toEqual(["python", "cpp"])
  })

  it("keeps separate starter, solution and tests per language", () => {
    let block = toggleLanguage(toggleLanguage(base(), "cpp"), "c")
    block = patchLanguage(block, "python", { tests: [test("a")] })
    block = patchLanguage(block, "cpp", { starter_code: "cpp-start", tests: [test("b"), test("c")] })
    block = patchLanguage(block, "c", { solution: "c-sol" })

    expect(languageContent(block, "python")).toEqual({ starter_code: "py", solution: "py-sol", tests: [test("a")] })
    expect(block.tests).toEqual([test("a")])
    expect(languageContent(block, "cpp")).toEqual({
      starter_code: "cpp-start",
      solution: "",
      tests: [test("b"), test("c")],
    })
    expect(languageContent(block, "c")).toEqual({ starter_code: "", solution: "c-sol", tests: [] })
    expect(block.starter).toBe("py")
  })

  it("adds to one language without touching the others", () => {
    let block = toggleLanguage(base(), "cpp")
    block = patchLanguage(block, "cpp", { tests: [test("x")] })
    block = patchLanguage(block, "python", { tests: [...block.tests, test("y")] })
    expect(languageContent(block, "cpp").tests.map((item) => item.id)).toEqual(["x"])
    expect(languageContent(block, "python").tests.map((item) => item.id)).toEqual(["y"])
  })

  it("drops a variant when its language is turned off, and never the default", () => {
    let block = patchLanguage(toggleLanguage(base(), "cpp"), "cpp", { starter_code: "x" })
    expect(toggleLanguage(block, "python")).toBe(block)
    block = toggleLanguage(block, "cpp")
    expect(block.languages).toEqual([])
    expect(block.variants).toEqual({})
  })

  it("refuses web and validate, and clears languages when the runtime becomes one", () => {
    expect(toggleLanguage(base(), "web")).toEqual(base())
    const multi = toggleLanguage(base(), "cpp")
    expect(withLanguagesFor({ ...multi, runtime: "web" })).toMatchObject({ languages: [], variants: {} })
    expect(withLanguagesFor({ ...multi, runtime: "c" }).languages).toEqual(["python", "cpp"])
  })
})
