"use client"

import {
  isApiError,
  postLmsExamSubmit,
  putLmsExamAnswers,
  type Answer,
  type ExamModuleRun,
  type ExamSession,
  type LearningExamBlock,
} from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { FeedbackDialog } from "@ihsp/features-core"
import { RichHtml } from "@ihsp/features-core/rich-text"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Button, Icons, Input, Markdown, Textarea } from "@ihsp/ui"
import { useCallback, useEffect, useRef, useState } from "react"
import { isAnswered } from "../../utils/answers"
import {
  EMPTY_TOOLS,
  loadTools,
  offsetOf,
  saveTools,
  toRange,
  HIGHLIGHT_COLORS,
  toolsBase,
  type ExamHighlight,
  type HighlightColor,
  type QuestionTools,
} from "./annotations"
import { ExamBottomBar } from "./bottom-bar"
import { ExamCalculatorPanel } from "./calculator"
import { ExamDesmosPanel } from "./desmos-panel"
import { ExamNavigator, ExamReviewPage } from "./navigator"
import { ExamTemplateFrame } from "./template-frame"
import { ExamTopBar, type HighlightEntry, type MoreItem } from "./top-bar"
import { useEscapeKey } from "./use-escape-key"

const SAVE_DEBOUNCE_MS = 800
const WARNING_SEC = 5 * 60
const LETTERS = "ABCDEFGH"
const HIGHLIGHT = "exam-highlight"

/** The full-screen Bluebook-style runner of one open module. */
export function ExamModuleRunner({
  block,
  stepId,
  session,
  onSession,
}: {
  block: LearningExamBlock
  stepId: string
  session: ExamSession & { current: ExamModuleRun }
  onSession: (session: ExamSession) => void
}) {
  const t = useT("examPlayer")
  const errorMessage = useErrorMessage()
  const user = useSession().session?.user
  const studentName = user ? `${user.first_name} ${user.last_name}`.trim() : ""
  const run = session.current
  const questions = run.questions
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Answer>>(run.answers)
  const [eliminating, setEliminating] = useState(false)
  const [checking, setChecking] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [panel, setPanel] = useState<"reference" | "calculator" | "help" | null>(null)
  const desmos = block.calculator === "desmos" || block.template_params?.show_desmos === true
  const builtinCalculator = block.calculator === "scientific" || block.calculator === "graphing"
  const [desmosOpen, setDesmosOpen] = useState(false)
  // without going back, questions before the furthest answered one are locked (the server enforces it too)
  const allowBack = block.allow_back ?? true
  const [reached] = useState(run.reached ?? 0)
  const [timerHidden, setTimerHidden] = useState(false)
  const [lineReader, setLineReader] = useState(false)
  const [readerY, setReaderY] = useState(240)
  const [zoom, setZoom] = useState(1)
  const [reporting, setReporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const promptRef = useRef<HTMLDivElement>(null)

  // the review mark, crossed-out choices and highlights persist per attempt and question in sessionStorage
  const toolsKey = toolsBase({
    stepId,
    blockId: block.id,
    attempt: session.attempt ?? 1,
    moduleId: run.module_id,
    startedAt: run.started_at,
  })
  const [tools, setTools] = useState<Record<string, QuestionTools>>(() =>
    loadTools(
      toolsKey,
      questions.map((q) => q.id),
    ),
  )
  const updateTools = (questionId: string, change: (current: QuestionTools) => QuestionTools) =>
    setTools((items) => {
      const next = change(items[questionId] ?? EMPTY_TOOLS)
      saveTools(toolsKey, questionId, next)
      return { ...items, [questionId]: next }
    })

  // full screen covers the player root; the report dialog renders in a portal, so it leaves full screen first
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null)
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else void rootRef.current?.requestFullscreen?.().catch(() => undefined)
  }
  const openReport = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    setReporting(true)
  }

  // server clock: remaining = deadline - (now + offset)
  const [offset] = useState(() => Date.parse(session.server_now) - Date.now())
  const deadline = Date.parse(run.deadline_at)
  const [now, setNow] = useState(() => Date.now() + offset)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now() + offset), 1000)
    return () => window.clearInterval(id)
  }, [offset])
  const remaining = Math.max(0, (deadline - now) / 1000)
  const warning = remaining <= WARNING_SEC

  // saves go one at a time: a debounce collects changes, one request is in flight at most
  const pending = useRef<Record<string, Answer>>({})
  const inFlight = useRef<Promise<void> | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const flush = useCallback(async (): Promise<void> => {
    if (inFlight.current) await inFlight.current
    const batch = pending.current
    if (Object.keys(batch).length === 0) return
    pending.current = {}
    inFlight.current = putLmsExamAnswers(stepId, block.id, run.module_id, batch)
      .then(() => setError(null))
      .catch((caught: unknown) => {
        if (isApiError(caught) && caught.type === "lms/exam-module-closed") setError(t("closed"))
        else if (isApiError(caught) && caught.type === "lms/exam-question-locked") setError(errorMessage(caught))
        else {
          pending.current = { ...batch, ...pending.current }
          setError(t("saveFailed"))
        }
      })
      .finally(() => {
        inFlight.current = null
      })
    await inFlight.current
  }, [block.id, run.module_id, stepId, t])

  const setAnswer = (questionId: string, answer: Answer | null) => {
    const value = answer ?? {}
    setAnswers((items) => ({ ...items, [questionId]: value }))
    pending.current = { ...pending.current, [questionId]: value }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), SAVE_DEBOUNCE_MS)
  }

  const submit = useCallback(async () => {
    if (submitting) return
    setSubmitting(true)
    window.clearTimeout(timer.current)
    await flush()
    try {
      onSession(await postLmsExamSubmit(stepId, block.id, run.module_id))
    } catch {
      setError(t("submitFailed"))
      setSubmitting(false)
    }
  }, [block.id, flush, onSession, run.module_id, stepId, submitting, t])

  useEffect(() => {
    if (remaining <= 0) void submit()
  }, [remaining, submit])

  const question = questions[index]
  const passage = question?.passage || null
  const frame = question ? run.frames?.find((item) => item.question_id === question.id) : undefined
  const current = question ? (tools[question.id] ?? EMPTY_TOOLS) : EMPTY_TOOLS
  const target = passage ? "passage" : "prompt"

  // highlights of a built-in question: the CSS Custom Highlight API paints ranges without touching React's DOM,
  // one registry entry per colour and one for underlines
  useEffect(() => {
    const registry = typeof CSS !== "undefined" && "highlights" in CSS ? CSS.highlights : null
    const root = promptRef.current
    if (!registry || !root || frame || checking) return
    const own = current.highlights.filter((item) => item.target === target)
    const paint = (name: string, items: ExamHighlight[]) =>
      registry.set(name, new Highlight(...items.flatMap((item) => toRange(root, item.start, item.end) ?? [])))
    for (const color of HIGHLIGHT_COLORS)
      paint(
        `${HIGHLIGHT}-${color}`,
        own.filter((item) => item.color === color),
      )
    paint(
      `${HIGHLIGHT}-underline`,
      own.filter((item) => item.underline),
    )
    return () => {
      for (const color of HIGHLIGHT_COLORS) registry.delete(`${HIGHLIGHT}-${color}`)
      registry.delete(`${HIGHLIGHT}-underline`)
    }
  }, [current, frame, target, checking])

  // selecting text (or clicking a highlight) of a built-in question opens the highlight popover
  const [popover, setPopover] = useState<{
    start: number
    end: number
    quote: string
    top: number
    left: number
  } | null>(null)
  useEscapeKey(() => setPopover(null), popover !== null)
  const onPromptMouseUp = () => {
    const selection = window.getSelection()
    const root = promptRef.current
    if (!question || !selection || selection.rangeCount === 0 || !root) return
    const range = selection.getRangeAt(0)
    if (!root.contains(range.commonAncestorContainer)) return
    const rect = range.getBoundingClientRect?.()
    const place = { top: rect ? rect.bottom + 8 : 120, left: rect ? rect.left : 16 }
    let start = offsetOf(root, range.startContainer, range.startOffset)
    let end = offsetOf(root, range.endContainer, range.endOffset)
    let quote = selection.toString().slice(0, 300)
    if (selection.isCollapsed) {
      const hit = current.highlights.find((item) => item.target === target && item.start <= start && start < item.end)
      if (!hit) return setPopover(null)
      ;({ start, end, quote } = hit)
    }
    if (end <= start) return
    setPopover({ start, end, quote, ...place })
  }
  const popoverIndex = popover
    ? current.highlights.findIndex(
        (item) => item.target === target && item.start === popover.start && item.end === popover.end,
      )
    : -1
  const changeHighlight = (patch: Partial<ExamHighlight> | null) => {
    if (!question || !popover) return
    updateTools(question.id, (item) => {
      const at = item.highlights.findIndex(
        (h) => h.target === target && h.start === popover.start && h.end === popover.end,
      )
      if (patch === null) return { ...item, highlights: item.highlights.filter((_, i) => i !== at) }
      const base: ExamHighlight =
        at >= 0
          ? item.highlights[at]!
          : {
              target,
              start: popover.start,
              end: popover.end,
              color: null,
              underline: false,
              note: "",
              quote: popover.quote,
            }
      const next = { ...base, ...patch }
      return {
        ...item,
        highlights: at >= 0 ? item.highlights.map((h, i) => (i === at ? next : h)) : [...item.highlights, next],
      }
    })
    if (patch === null) setPopover(null)
  }

  // the first question the student may still open: without going back, neither earlier nor locked ones
  const firstOpen = allowBack ? 0 : Math.max(reached, checking ? 0 : index)
  const go = (next: number) => {
    if (next < firstOpen) return
    setChecking(false)
    setNavOpen(false)
    setPopover(null)
    setIndex(Math.max(0, Math.min(questions.length - 1, next)))
  }
  const goTo = (questionId: string) => go(questions.findIndex((q) => q.id === questionId))
  const review = () => {
    setChecking(true)
    setNavOpen(false)
  }

  useEffect(() => {
    if (!lineReader) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "ArrowDown" && event.altKey) setReaderY((y) => y + 24)
      if (event.key === "ArrowUp" && event.altKey) setReaderY((y) => Math.max(80, y - 24))
    }
    const onMouseMove = (event: MouseEvent) => setReaderY(event.clientY)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("mousemove", onMouseMove)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("mousemove", onMouseMove)
    }
  }, [lineReader])

  const heading = `${t("section", { number: run.section_no })}, ${t("module", { number: run.module_no })}`
  const title = run.section_title ? `${heading}: ${run.section_title}` : heading
  const answeredCount = questions.filter((q) => isAnswered(answers[q.id])).length
  const navQuestions = questions.map((q, i) => ({
    id: q.id,
    n: i + 1,
    answered: isAnswered(answers[q.id]),
    marked: tools[q.id]?.marked ?? false,
  }))
  const highlights: HighlightEntry[] = questions.flatMap((q, i) =>
    (tools[q.id]?.highlights ?? []).map((highlight, n) => ({ questionId: q.id, number: i + 1, index: n, highlight })),
  )
  const moreItems: MoreItem[] = [
    ...(desmos
      ? [{ key: "desmos", label: t("desmos"), pressed: desmosOpen, onSelect: () => setDesmosOpen(!desmosOpen) }]
      : []),
    ...(builtinCalculator
      ? [
          {
            key: "calculator",
            label: t("calculator"),
            pressed: panel === "calculator",
            onSelect: () => setPanel(panel === "calculator" ? null : "calculator"),
          },
        ]
      : []),
    ...(block.reference_sheet
      ? [
          {
            key: "reference",
            label: t("reference"),
            pressed: panel === "reference",
            onSelect: () => setPanel(panel === "reference" ? null : "reference"),
          },
        ]
      : []),
    { key: "lineReader", label: t("lineReader"), pressed: lineReader, onSelect: () => setLineReader(!lineReader) },
    { key: "zoomIn", label: t("zoomIn"), onSelect: () => setZoom((z) => Math.min(1.6, z + 0.1)) },
    { key: "zoomOut", label: t("zoomOut"), onSelect: () => setZoom((z) => Math.max(0.8, z - 0.1)) },
    { key: "help", label: t("help"), onSelect: () => setPanel("help") },
  ]

  return (
    <div
      ref={rootRef}
      className="bg-background fixed inset-0 z-50 flex flex-col"
      role="application"
      aria-label={title}
      data-exam-module
    >
      <ExamTopBar
        heading={heading}
        name={run.section_title}
        directions={block.directions}
        remaining={remaining}
        warning={warning}
        timerHidden={timerHidden}
        onToggleTimer={() => setTimerHidden(!timerHidden)}
        fullscreen={fullscreen}
        onToggleFullscreen={toggleFullscreen}
        highlights={highlights}
        onGoHighlight={goTo}
        onRemoveHighlight={(questionId, n) =>
          updateTools(questionId, (item) => ({ ...item, highlights: item.highlights.filter((_, i) => i !== n) }))
        }
        onEditNote={(questionId, n, note) =>
          updateTools(questionId, (item) => ({
            ...item,
            highlights: item.highlights.map((h, i) => (i === n ? { ...h, note } : h)),
          }))
        }
        moreItems={moreItems}
      />
      <div
        role="progressbar"
        aria-label={t("answered", { count: answeredCount, total: questions.length })}
        aria-valuemin={0}
        aria-valuemax={questions.length}
        aria-valuenow={answeredCount}
        className="bg-muted h-1 w-full shrink-0"
      >
        <div
          className="bg-primary h-full transition-[width]"
          style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
        />
      </div>
      {warning && remaining > 0 ? (
        <p role="alert" className="bg-destructive/10 text-destructive px-3 py-1 text-center text-sm">
          {t("fiveMinutes")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="bg-warning-muted text-warning px-3 py-1 text-center text-sm">
          {error}
        </p>
      ) : null}

      {panel === "reference" ? (
        <Overlay title={t("reference")} onClose={() => setPanel(null)}>
          <Markdown>{block.reference_sheet}</Markdown>
        </Overlay>
      ) : null}
      {panel === "help" ? (
        <Overlay title={t("help")} onClose={() => setPanel(null)}>
          <p className="text-sm">{t("helpBody")}</p>
        </Overlay>
      ) : null}
      {panel === "calculator" ? <ExamCalculatorPanel kind={block.calculator} onClose={() => setPanel(null)} /> : null}

      {/* body */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-w-0 flex-1 overflow-auto" style={{ fontSize: `${zoom}rem` }}>
          {checking ? (
            <ExamReviewPage questions={navQuestions} title={title} onGo={goTo} onSubmit={() => void submit()} />
          ) : question ? (
            <div className="mx-auto flex min-h-full max-w-6xl flex-col gap-4 p-3 md:p-6">
              {frame ? (
                <ExamTemplateFrame
                  key={question.id}
                  question={question}
                  frame={frame}
                  answer={answers[question.id]}
                  onAnswer={(answer) => setAnswer(question.id, answer)}
                  tools={current}
                  eliminating={eliminating}
                  zoom={zoom}
                  onTools={(next, on) => {
                    updateTools(question.id, () => next)
                    setEliminating(on)
                  }}
                  onReport={openReport}
                />
              ) : (
                <>
                  <QuestionBar
                    number={index + 1}
                    marked={current.marked}
                    onMark={() => updateTools(question.id, (item) => ({ ...item, marked: !item.marked }))}
                    eliminator={Boolean(question.options?.length)}
                    eliminating={eliminating}
                    onEliminating={() => setEliminating(!eliminating)}
                  />
                  <div className={passage ? "grid gap-4 lg:grid-cols-2 lg:gap-8" : "grid gap-4"}>
                    {passage ? (
                      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- text selection opens the highlight popover; highlighting is a mouse/touch enhancement
                      <section
                        ref={promptRef}
                        aria-label={t("passage")}
                        data-exam-passage
                        onMouseUp={onPromptMouseUp}
                        className="exam-prompt lg:max-h-[calc(100dvh-14rem)] lg:overflow-auto lg:border-r lg:pr-6"
                      >
                        <RichHtml html={passage} />
                      </section>
                    ) : (
                      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- text selection opens the highlight popover; highlighting is a mouse/touch enhancement
                      <div ref={promptRef} className="exam-prompt" onMouseUp={onPromptMouseUp}>
                        <Markdown>{question.prompt}</Markdown>
                      </div>
                    )}
                    <div className="flex min-w-0 flex-col gap-4">
                      {passage ? <Markdown>{question.prompt}</Markdown> : null}
                      <AnswerInput
                        questionId={question.id}
                        type={question.type}
                        options={question.options ?? []}
                        answer={answers[question.id]}
                        struck={current.struck}
                        eliminating={eliminating}
                        onStrike={(optionId) =>
                          updateTools(question.id, (item) => ({
                            ...item,
                            struck: item.struck.includes(optionId)
                              ? item.struck.filter((id) => id !== optionId)
                              : [...item.struck, optionId],
                          }))
                        }
                        onChange={(answer) => setAnswer(question.id, answer)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </main>
        {popover && !frame && !checking ? (
          <HighlightPopover
            key={`${popover.start}:${popover.end}`}
            top={popover.top}
            left={popover.left}
            highlight={popoverIndex >= 0 ? current.highlights[popoverIndex]! : null}
            onColor={(color) => changeHighlight({ color })}
            onUnderline={(underline) => changeHighlight({ underline })}
            onNote={(note) => changeHighlight({ note })}
            onDelete={() => changeHighlight(null)}
            onClose={() => setPopover(null)}
          />
        ) : null}
        {desmos ? <ExamDesmosPanel open={desmosOpen} onClose={() => setDesmosOpen(false)} /> : null}
      </div>

      {lineReader ? (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[55]">
          <div className="absolute inset-x-0 top-0 bg-black/60" style={{ height: Math.max(0, readerY - 30) }} />
          <div className="absolute inset-x-0 bottom-0 bg-black/60" style={{ top: readerY + 30 }} />
        </div>
      ) : null}

      {navOpen ? (
        <div className="absolute bottom-16 left-1/2 z-[58] w-[min(32rem,calc(100vw-1rem))] -translate-x-1/2">
          <ExamNavigator
            questions={navQuestions}
            currentId={checking ? "" : (question?.id ?? "")}
            title={title}
            onGo={goTo}
            onReview={review}
            onClose={() => setNavOpen(false)}
          />
        </div>
      ) : null}
      <ExamBottomBar
        studentName={studentName}
        label={checking ? t("checkShort") : t("questionOf", { number: index + 1, total: questions.length })}
        navOpen={navOpen}
        onToggleNav={() => setNavOpen(!navOpen)}
        allowBack={allowBack}
        backDisabled={checking ? questions.length - 1 < firstOpen : index === 0}
        onBack={() => go(checking ? questions.length - 1 : index - 1)}
        last={checking}
        submitting={submitting}
        onNext={() => (checking ? void submit() : index === questions.length - 1 ? review() : go(index + 1))}
      />
      <style>{`
        ::highlight(${HIGHLIGHT}-yellow) { background-color: var(--warning-muted); }
        ::highlight(${HIGHLIGHT}-blue) { background-color: var(--info-muted); }
        ::highlight(${HIGHLIGHT}-pink) { background-color: var(--destructive-muted); }
        ::highlight(${HIGHLIGHT}-underline) { text-decoration: underline 2px; text-underline-offset: 3px; }
      `}</style>
      <FeedbackDialog open={reporting} onOpenChange={setReporting} defaultArea="lms" />
    </div>
  )
}

const SWATCH: Record<HighlightColor, string> = {
  yellow: "bg-warning-muted",
  blue: "bg-info-muted",
  pink: "bg-destructive-muted",
}
const COLOR_KEY = { yellow: "colorYellow", blue: "colorBlue", pink: "colorPink" } as const

/** The selection popover of a built-in question: colours, underline, a note and delete, as in the frame. */
function HighlightPopover({
  top,
  left,
  highlight,
  onColor,
  onUnderline,
  onNote,
  onDelete,
  onClose,
}: {
  top: number
  left: number
  /** The stored highlight of the selection, or null while it is only selected. */
  highlight: ExamHighlight | null
  onColor: (color: HighlightColor) => void
  onUnderline: (underline: boolean) => void
  onNote: (note: string) => void
  onDelete: () => void
  onClose: () => void
}) {
  const t = useT("examPlayer")
  const [note, setNote] = useState<string | null>(null)
  return (
    <div
      role="dialog"
      aria-label={t("highlightTools")}
      className="bg-background fixed z-[61] flex w-[min(20rem,calc(100vw-1rem))] flex-col gap-2 rounded-card border p-2 shadow-2xl"
      style={{
        top,
        left: Math.max(8, Math.min(left, (typeof window === "undefined" ? 1024 : window.innerWidth) - 328)),
      }}
      data-exam-highlight-popover
    >
      <div className="flex items-center gap-1">
        {HIGHLIGHT_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={t(COLOR_KEY[color])}
            aria-pressed={highlight?.color === color}
            onClick={() => onColor(color)}
            className={`size-9 rounded-full border-2 ${SWATCH[color]} ${highlight?.color === color ? "border-foreground" : "border-transparent"}`}
          />
        ))}
        <button
          type="button"
          aria-label={t("underline")}
          aria-pressed={highlight?.underline ?? false}
          onClick={() => onUnderline(!(highlight?.underline ?? false))}
          className={`size-9 rounded font-serif font-bold underline ${highlight?.underline ? "bg-muted" : ""}`}
        >
          U
        </button>
        <button
          type="button"
          aria-label={t(highlight?.note ? "editNote" : "addNote")}
          onClick={() => setNote(highlight?.note ?? "")}
          className="size-9 rounded hover:bg-muted"
        >
          <Icons.edit aria-hidden className="mx-auto size-4" />
        </button>
        <button
          type="button"
          aria-label={t("removeHighlight")}
          disabled={!highlight}
          onClick={onDelete}
          className="size-9 rounded hover:bg-muted disabled:opacity-40"
        >
          <Icons.trash aria-hidden className="mx-auto size-4" />
        </button>
        <button
          type="button"
          aria-label={t("close")}
          onClick={onClose}
          className="ml-auto size-9 rounded hover:bg-muted"
        >
          <Icons.close aria-hidden className="mx-auto size-4" />
        </button>
      </div>
      {note !== null ? (
        <div className="flex flex-col gap-2">
          <Textarea
            aria-label={t("note")}
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              className="min-h-11 md:min-h-8"
              onClick={() => {
                onNote(note)
                setNote(null)
              }}
            >
              {t("saveNote")}
            </Button>
            <Button size="sm" variant="ghost" className="min-h-11 md:min-h-8" onClick={() => setNote(null)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : highlight?.note ? (
        <p className="text-sm">{highlight.note}</p>
      ) : null}
    </div>
  )
}

/** The question bar of a built-in question; template frames draw the same bar themselves. */
function QuestionBar({
  number,
  marked,
  onMark,
  eliminator,
  eliminating,
  onEliminating,
}: {
  number: number
  marked: boolean
  onMark: () => void
  eliminator: boolean
  eliminating: boolean
  onEliminating: () => void
}) {
  const t = useT("examPlayer")
  return (
    <div className="flex items-center gap-3 border-b-2 border-dashed border-foreground bg-muted pr-2">
      <span className="flex size-9 shrink-0 items-center justify-center bg-foreground font-bold text-background">
        {number}
      </span>
      <button
        type="button"
        aria-pressed={marked}
        onClick={onMark}
        className="flex min-h-11 items-center gap-1.5 text-sm font-medium md:min-h-9"
      >
        <Icons.flag aria-hidden className={`size-4 ${marked ? "fill-current text-destructive" : ""}`} />
        {t("markForReview")}
      </button>
      {eliminator ? (
        <button
          type="button"
          aria-pressed={eliminating}
          aria-label={t("eliminator")}
          title={t("eliminator")}
          onClick={onEliminating}
          className={`ml-auto min-h-9 rounded border px-2 text-xs font-bold ${eliminating ? "bg-foreground text-background" : ""}`}
        >
          <s>ABC</s>
        </button>
      ) : null}
    </div>
  )
}

function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useT("examPlayer")
  useEscapeKey(onClose)
  return (
    <section
      role="dialog"
      aria-label={title}
      className="bg-background absolute left-2 right-2 top-16 z-[60] mx-auto max-h-[70vh] max-w-2xl overflow-auto rounded-lg border p-4 shadow-xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t("close")}
          autoFocus
          className="size-11 md:size-8"
        >
          <Icons.close aria-hidden />
        </Button>
      </div>
      {children}
    </section>
  )
}

function AnswerInput({
  questionId,
  type,
  options,
  answer,
  struck,
  eliminating,
  onStrike,
  onChange,
}: {
  questionId: string
  type: string
  options: { id: string; text: string }[]
  answer: Answer | undefined
  struck: string[]
  eliminating: boolean
  onStrike: (optionId: string) => void
  onChange: (answer: Answer | null) => void
}) {
  const t = useT("examPlayer")
  const selected = answer?.option_ids ?? []
  if (type === "single" || type === "multiple") {
    const multiple = type === "multiple"
    return (
      <div role={multiple ? "group" : "radiogroup"} aria-label={t("choices")} className="flex flex-col gap-2">
        {options.map((option, i) => {
          const checked = selected.includes(option.id)
          const out = struck.includes(option.id)
          return (
            <div key={option.id} className="flex items-center gap-2">
              <label
                className={`has-[:checked]:border-primary has-[:checked]:ring-primary flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-lg border-2 px-3 py-2 has-[:checked]:ring-1 ${out ? "opacity-50" : ""}`}
              >
                <input
                  type={multiple ? "checkbox" : "radio"}
                  name={questionId}
                  className="sr-only"
                  checked={checked}
                  onChange={() =>
                    onChange({
                      option_ids: multiple
                        ? checked
                          ? selected.filter((id) => id !== option.id)
                          : [...selected, option.id]
                        : [option.id],
                    })
                  }
                />
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${checked ? "bg-primary text-primary-foreground border-primary" : ""}`}
                >
                  {LETTERS[i]}
                </span>
                <span className={`min-w-0 break-words ${out ? "line-through" : ""}`}>{option.text}</span>
              </label>
              {eliminating ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={out}
                  aria-label={t(out ? "undoEliminate" : "eliminate", { letter: LETTERS[i] ?? "" })}
                  onClick={() => onStrike(option.id)}
                  className="min-h-11"
                >
                  {out ? t("undo") : <s>{LETTERS[i]}</s>}
                </Button>
              ) : null}
            </div>
          )
        })}
      </div>
    )
  }
  if (type === "number") {
    return <StudentResponse answer={answer} onChange={onChange} />
  }
  if (type === "free") {
    return (
      <Textarea
        aria-label={t("yourAnswer")}
        rows={8}
        value={answer?.text ?? ""}
        onChange={(e) => onChange({ text: e.target.value })}
      />
    )
  }
  return (
    <Input
      aria-label={t("yourAnswer")}
      value={answer?.text ?? ""}
      onChange={(e) => onChange({ text: e.target.value })}
      className="h-11"
      autoComplete="off"
    />
  )
}

/** The SAT student-produced response: up to 5 characters (6 with a minus), fractions allowed, with a preview. */
function StudentResponse({
  answer,
  onChange,
}: {
  answer: Answer | undefined
  onChange: (answer: Answer | null) => void
}) {
  const t = useT("examPlayer")
  const [raw, setRaw] = useState(answer?.number !== undefined ? String(answer.number) : "")
  const parse = (text: string): number | null => {
    const fraction = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(text)
    if (fraction) return Number(fraction[2]) === 0 ? null : Number(fraction[1]) / Number(fraction[2])
    return /^-?(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : null
  }
  const value = parse(raw)
  return (
    <div className="flex max-w-xs flex-col gap-2">
      <Input
        aria-label={t("yourAnswer")}
        inputMode="decimal"
        maxLength={raw.startsWith("-") ? 6 : 5}
        value={raw}
        onChange={(e) => {
          const text = e.target.value.replace(/[^0-9./-]/g, "")
          setRaw(text)
          const parsed = parse(text)
          onChange(parsed === null ? null : { number: parsed })
        }}
        className="h-12 border-2 text-center font-mono text-lg"
      />
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {t("answerPreview")}: <strong className="text-foreground font-mono">{value === null ? "—" : raw}</strong>
      </p>
    </div>
  )
}
