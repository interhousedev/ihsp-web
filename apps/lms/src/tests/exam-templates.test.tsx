/** Exam templates: the iframe message filter of the player and the author's template parameters panel. */
import { describe, expect, it, setDefaultTimeout } from "bun:test"
import { apiUrl, server } from "@ihsp/test-utils"
import { screen } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import {
  acceptExamFrameMessage,
  examFrameValue,
  type FrameQuestion,
} from "../features/player/components/exam/template-frame"
import { TemplateParamsPanel } from "../features/step-editor/components/exam/template-params-panel"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

describe("exam template frame messages", () => {
  const frame = {} as Window
  const other = {} as Window
  const single = { id: "q1", type: "single", options: [{ id: "a" }, { id: "b" }] }
  const multiple = { ...single, type: "multiple" }
  const ok = { type: "ihsp-exam-answer", question_id: "q1", value: "a" }
  const send = (value: unknown, question: FrameQuestion = single) =>
    acceptExamFrameMessage({ source: frame, data: { ...ok, value } }, frame, question)

  it("maps the bridge's bare values by question type", () => {
    expect(send("a")).toEqual({ option_ids: ["a"] })
    expect(send(["a", "b"], multiple)).toEqual({ option_ids: ["a", "b"] })
    expect(send(" 2,5 ", { id: "q1", type: "number" })).toEqual({ number: 2.5 })
    expect(send("because", { id: "q1", type: "free" })).toEqual({ text: "because" })
  })

  it("clears on null or an empty value", () => {
    expect(send(null)).toBeNull()
    expect(send("")).toBeNull()
    expect(send([], multiple)).toBeNull()
    expect(send("", { id: "q1", type: "number" })).toBeNull()
    expect(send("  ", { id: "q1", type: "free" })).toBeNull()
  })

  it("rejects unknown option ids and wrong shapes", () => {
    expect(send("z")).toBeUndefined()
    expect(send(["a", "z"], multiple)).toBeUndefined()
    expect(send(["a"])).toBeUndefined()
    expect(send({ option_ids: ["a"] })).toBeUndefined()
    expect(send("a", multiple)).toBeUndefined()
    expect(send("abc", { id: "q1", type: "number" })).toBeUndefined()
    expect(send(5)).toBeUndefined()
    expect(send("a", { id: "q1", type: "matching" })).toBeUndefined()
  })

  it("ignores other windows, other questions and other message types", () => {
    expect(acceptExamFrameMessage({ source: other, data: ok }, frame, single)).toBeUndefined()
    expect(acceptExamFrameMessage({ source: null, data: ok }, frame, single)).toBeUndefined()
    expect(acceptExamFrameMessage({ source: frame, data: ok }, null, single)).toBeUndefined()
    expect(acceptExamFrameMessage({ source: frame, data: ok }, frame, { ...single, id: "q2" })).toBeUndefined()
    expect(acceptExamFrameMessage({ source: frame, data: { ...ok, type: "other" } }, frame, single)).toBeUndefined()
    expect(acceptExamFrameMessage({ source: frame, data: "ihsp-exam-answer" }, frame, single)).toBeUndefined()
  })

  it("restores the saved answer as the bridge's bare value", () => {
    expect(examFrameValue("single", { option_ids: ["b"] })).toBe("b")
    expect(examFrameValue("multiple", { option_ids: ["a", "b"] })).toEqual(["a", "b"])
    expect(examFrameValue("number", { number: 4 })).toBe("4")
    expect(examFrameValue("free", { text: "hi" })).toBe("hi")
    expect(examFrameValue("single", undefined)).toBeNull()
  })
})

describe("template parameters panel", () => {
  it("renders a control per schema parameter", async () => {
    server.use(
      http.get(apiUrl("/v1/lms/exam-templates/:kind/params-schema"), () =>
        HttpResponse.json([
          { name: "show_desmos", type: "bool", default: true, label: { en: "Show Desmos", ru: "", uz: "" } },
          {
            name: "theme",
            type: "enum",
            default: "light",
            options: ["light", "dark"],
            label: { en: "Theme", ru: "", uz: "" },
          },
          { name: "brand", type: "string", default: "", label: { en: "Footer text", ru: "", uz: "" } },
          { name: "cols", type: "number", default: 2, label: { en: "Columns", ru: "", uz: "" } },
        ]),
      ),
    )
    renderLms(<TemplateParamsPanel kind="sat" value={{ cols: 3 }} onChange={() => undefined} />)
    expect(await screen.findByText("Template parameters")).toBeTruthy()
    expect(screen.getByRole("switch", { name: "Show Desmos" })).toBeTruthy()
    expect(screen.getByLabelText("Theme")).toBeTruthy()
    expect((screen.getByLabelText("Footer text") as HTMLInputElement).value).toBe("")
    expect((screen.getByLabelText("Columns") as HTMLInputElement).value).toBe("3")
  })
})
