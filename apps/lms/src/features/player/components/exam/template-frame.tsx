"use client"

import { api, type Answer, type ExamQuestionFrame } from "@ihsp/api"
import { useLocale, useT } from "@ihsp/i18n"
import { useEffect, useRef, useState } from "react"

import { parseTools, type QuestionTools } from "./annotations"

const MOBILE_QUERY = "(max-width: 767px)"

/** What the frame needs to know about its question to read and restore an answer. */
export type FrameQuestion = { id: string; type: string; options?: { id: string }[] | null }

/**
 * The answer carried by a message of the template iframe, or `undefined` when the message is not ours:
 * it must come from that iframe's window and have the shape {type: "ihsp-exam-answer", question_id, value}.
 * The frame's bridge sends bare field values: an option id (single), a list of option ids (multiple), or the
 * field text (number, free). Unknown option ids or another shape reject the message; an empty value clears.
 */
export function acceptExamFrameMessage(
  event: Pick<MessageEvent, "source" | "data">,
  frame: Window | null | undefined,
  question: FrameQuestion,
): Answer | null | undefined {
  if (!frame || event.source !== frame) return undefined
  const data: unknown = event.data
  if (typeof data !== "object" || data === null) return undefined
  const message = data as { type?: unknown; question_id?: unknown; value?: unknown }
  if (message.type !== "ihsp-exam-answer" || message.question_id !== question.id) return undefined
  const value = message.value
  if (value === null) return null
  const ids = new Set((question.options ?? []).map((option) => option.id))
  switch (question.type) {
    case "single":
      if (typeof value !== "string") return undefined
      if (value === "") return null
      return ids.has(value) ? { option_ids: [value] } : undefined
    case "multiple":
      if (!Array.isArray(value) || !value.every((id) => typeof id === "string" && ids.has(id))) return undefined
      return value.length ? { option_ids: [...new Set(value as string[])] } : null
    case "number": {
      if (typeof value !== "string" && typeof value !== "number") return undefined
      const raw = String(value).trim().replace(",", ".")
      if (raw === "") return null
      const number = Number(raw)
      return Number.isFinite(number) ? { number } : undefined
    }
    case "free":
      if (typeof value !== "string") return undefined
      return value.trim() ? { text: value } : null
    default:
      return undefined
  }
}

/** A tools message of the template iframe: its tools, the eliminator mode, a report request or Escape. */
export type ExamFrameToolsMessage =
  | { kind: "tools"; tools: QuestionTools; eliminating: boolean }
  | { kind: "report" }
  | { kind: "escape" }

/**
 * Read `ihsp-exam-tools` ({question_id, marked, eliminating, struck, highlights}), `ihsp-exam-report` or
 * `ihsp-exam-escape` ({question_id}) from the question's iframe; `undefined` for anything else. Struck ids must be options of
 * the question and highlights are validated like stored ones.
 */
export function acceptExamToolsMessage(
  event: Pick<MessageEvent, "source" | "data">,
  frame: Window | null | undefined,
  question: FrameQuestion,
): ExamFrameToolsMessage | undefined {
  if (!frame || event.source !== frame) return undefined
  const data: unknown = event.data
  if (typeof data !== "object" || data === null) return undefined
  const message = data as { type?: unknown; question_id?: unknown; eliminating?: unknown }
  if (message.question_id !== question.id) return undefined
  if (message.type === "ihsp-exam-report") return { kind: "report" }
  if (message.type === "ihsp-exam-escape") return { kind: "escape" }
  if (message.type !== "ihsp-exam-tools") return undefined
  const tools = parseTools(
    data,
    (question.options ?? []).map((option) => option.id),
  )
  if (!tools) return undefined
  return { kind: "tools", tools, eliminating: message.eliminating === true }
}

/** The saved answer as the bare value the frame's bridge restores into its fields. */
export function examFrameValue(type: string, answer: Answer | undefined): string | string[] | null {
  if (!answer) return null
  if (type === "single") return answer.option_ids?.[0] ?? null
  if (type === "multiple") return answer.option_ids ?? null
  if (type === "number") return answer.number === undefined ? null : String(answer.number)
  if (type === "free") return answer.text ?? null
  return null
}

function useMobile(): boolean {
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(MOBILE_QUERY).matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const media = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setMobile(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])
  return mobile
}

/**
 * A question rendered by the admin exam template: a sandboxed iframe (scripts only, opaque origin) that posts
 * answers and tools (review mark, crossed-out choices, highlights) to the runner and receives them back,
 * with the zoom, on load and when the zoom changes.
 */
export function ExamTemplateFrame({
  question,
  frame,
  answer,
  onAnswer,
  tools,
  eliminating,
  zoom,
  onTools,
  onReport,
}: {
  question: FrameQuestion
  frame: ExamQuestionFrame
  answer: Answer | undefined
  onAnswer: (answer: Answer | null) => void
  tools: QuestionTools
  eliminating: boolean
  zoom: number
  onTools: (tools: QuestionTools, eliminating: boolean) => void
  onReport: () => void
}) {
  const t = useT("examPlayer")
  const ref = useRef<HTMLIFrameElement>(null)
  const loaded = useRef(false)
  const mobile = useMobile()
  const locale = useLocale()
  // signed URLs are relative to the API (/v1/lms/exam-render/...?sig=...); the page language rides along
  const path = mobile ? frame.mobile_url : frame.desktop_url
  const src = `${api.url(path)}${path.includes("?") ? "&" : "?"}lang=${encodeURIComponent(locale)}`
  const latest = useRef({ answer, onAnswer, question, tools, eliminating, zoom, onTools, onReport })
  latest.current = { answer, onAnswer, question, tools, eliminating, zoom, onTools, onReport }

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const child = ref.current?.contentWindow
      const value = acceptExamFrameMessage(event, child, latest.current.question)
      if (value !== undefined) {
        latest.current.onAnswer(value)
        return
      }
      const message = acceptExamToolsMessage(event, child, latest.current.question)
      if (message?.kind === "tools") latest.current.onTools(message.tools, message.eliminating)
      else if (message?.kind === "report") latest.current.onReport()
      // a key pressed inside the iframe never reaches this document: replay Escape so open panels close
      else if (message?.kind === "escape") document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  // the sandboxed page has an opaque origin, so "*" is the only target that reaches it
  const postState = () => {
    const current = latest.current
    ref.current?.contentWindow?.postMessage(
      {
        type: "ihsp-exam-state",
        value: examFrameValue(current.question.type, current.answer),
        tools: { ...current.tools, eliminating: current.eliminating },
        zoom: current.zoom,
      },
      "*",
    )
  }

  useEffect(() => {
    loaded.current = false
  }, [src])

  useEffect(() => {
    if (loaded.current) postState()
    // the zoom is the only outside change the frame does not report itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  return (
    <iframe
      ref={ref}
      key={src}
      src={src}
      title={t("templateFrame")}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      onLoad={() => {
        loaded.current = true
        postState()
      }}
      className="h-full min-h-0 w-full flex-1 border-0"
      data-exam-template-frame={mobile ? "mobile" : "desktop"}
    />
  )
}
