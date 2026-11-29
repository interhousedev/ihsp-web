"use client"

import {
  api,
  getLmsCodeDraft,
  getRetryAfter,
  isApiError,
  postLmsCodeGrade,
  postLmsHiddenTests,
  postLmsWidgetResult,
  postPublicLmsCodeGrade,
  putLmsCodeDraft,
  seg,
  type BlockResult,
  type CodeRuntime,
  type LearningCodeBlock,
  type LearningCodeDraft,
  type LearningCodeTest,
  type LearningGrade,
  type LearningGradeBody,
  type LearningHiddenTests,
  type StepView,
  type WebFiles,
} from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Button, Icons, Markdown } from "@ihsp/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { readGuestProgress, recordGuestBlock, saveGuestCode, saveGuestDraft } from "../../shared/guest/guest-progress"
import { RunPanel } from "../code/run-panel"
import { useCodeRunner } from "../code/use-code-runner"
import { setTutorCodeOutput } from "../utils/tutor-context"
import { ValidatePanel } from "../code/validate-panel"
import { WebPreview } from "../code/web-preview"
import { createRunThrottle, gradeWithRetry, scoreOf } from "../utils/code-runner"
import { refreshProgress } from "../utils/fresh"
import { CodeEditor } from "./code/code-editor"
import {
  addCustomCase,
  caseResult,
  editCustomCase,
  loadCustomCases,
  publicCases,
  removeCustomCase,
  saveCustomCases,
  switchLanguage,
  type CaseResult,
  type TestCase,
} from "./code/custom-cases"
import { TestcasePanel, type TestcaseTab } from "./code/testcase-panel"

const AUTOSAVE_MS = 1500
const EMPTY_FILES: WebFiles = { html: "", css: "", js: "" }
const WEB_FILE_KEYS = ["html", "css", "js"] as const

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

// CodeLabs fields (block `languages`/`variants`, draft `runtime`/`sources`, grade `runtime`) until the generated
// API types carry them.
type CodeVariant = { starter_code: string; tests: LearningCodeTest[] }
type MultiCodeBlock = LearningCodeBlock & {
  languages?: CodeRuntime[] | null
  variants?: Partial<Record<CodeRuntime, CodeVariant>> | null
}
type MultiCodeDraft = LearningCodeDraft & { runtime?: CodeRuntime | null; sources?: Record<string, string> | null }

function browserStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

const fieldClass =
  "border-input bg-background w-full rounded-md border p-2 font-mono text-xs focus-visible:ring-2 focus-visible:outline-none"

/**
 * A code block: the learner edits the starter code, runs it in the browser sandbox (JavaScript, SQL, Python, C/C++,
 * R, Haskell), previews a web page, or validates a config file. The draft is restored on mount and autosaved.
 * Submit grades in the browser (client-side tests) or, with `grading: "isolated"`, on the server.
 */
export function CodeBlock({
  block,
  courseId,
  stepId,
  mode,
  slug,
  guestStep = null,
}: {
  block: LearningCodeBlock
  courseId: string
  stepId: string
  mode: "learn" | "preview"
  slug: string | null
  /** Set for a guest: the draft and the grade are kept in this browser and grading uses the public endpoint. */
  guestStep?: StepView | null
}) {
  const t = useT("codeRunner")
  const tGuest = useT("guestPlay")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const guest = guestStep !== null
  const [local] = useState(() => (guest ? readGuestProgress(courseId).drafts[block.id] : undefined))
  const variants = (block as MultiCodeBlock).variants ?? {}
  const blockLanguages = (block as MultiCodeBlock).languages
  const languages: CodeRuntime[] = blockLanguages && blockLanguages.length > 0 ? blockLanguages : [block.runtime]
  const multiLanguage = languages.length > 1
  const starterOf = (lang: CodeRuntime) => variants[lang]?.starter_code ?? block.starter
  const testsOf = (lang: CodeRuntime) => variants[lang]?.tests ?? block.tests
  const [runtime, setRuntime] = useState<CodeRuntime>(languages[0])
  const isWeb = runtime === "web"
  const isValidate = runtime === "validate"
  const [sources, setSources] = useState<Record<string, string>>(() => ({
    [languages[0]]: local?.source ?? starterOf(languages[0]),
  }))
  const code = sources[runtime] ?? starterOf(runtime)
  const [stdin, setStdin] = useState(local?.stdin ?? block.stdin_sample)
  const [files, setFiles] = useState<WebFiles>(local?.files ?? block.web_files ?? EMPTY_FILES)
  const [best, setBest] = useState<BlockResult | null>(block.result ?? null)
  const [grade, setGrade] = useState<LearningGrade | null>(null)
  const [dirty, setDirty] = useState(false)
  const [notSaved, setNotSaved] = useState(false)
  const [throttle] = useState(() => createRunThrottle())
  const [runWait, setRunWait] = useState(0)
  const hydrated = useRef(false)
  const runner = useCodeRunner(t("frameTitle"), runtime)
  const busy = runner.status === "loading" || runner.status === "running"
  const tests = testsOf(runtime)
  const visible = tests.filter((test) => !test.hidden)
  const [customCases, setCustomCases] = useState<TestCase[]>([])
  const [selectedCase, setSelectedCase] = useState<string | null>(null)
  const [caseResults, setCaseResults] = useState<CaseResult[] | null>(null)
  const [caseTab, setCaseTab] = useState<TestcaseTab>("testcase")
  const [runningCases, setRunningCases] = useState(false)
  const examples = publicCases(tests)
  const cases = [...examples, ...customCases]
  const withCases = examples.length > 0 && !isWeb && !isValidate
  const isolated = block.grading === "isolated"
  const learn = mode === "learn"

  const draft = useQuery({
    queryKey: ["lms", "code-draft", stepId, block.id],
    queryFn: ({ signal }) => getLmsCodeDraft(stepId, block.id, { signal }),
    enabled: learn && !guest,
    staleTime: Infinity,
    retry: false,
  })

  // Restore the saved draft once, unless the learner already started typing.
  useEffect(() => {
    if (!draft.data || hydrated.current) return
    hydrated.current = true
    if (dirty) return
    const saved = draft.data as MultiCodeDraft
    const savedRuntime = saved.runtime && languages.includes(saved.runtime) ? saved.runtime : languages[0]
    setRuntime(savedRuntime)
    setSources((current) => ({
      ...current,
      ...saved.sources,
      ...(saved.source ? { [savedRuntime]: saved.source } : {}),
    }))
    if (draft.data.stdin) setStdin(draft.data.stdin)
    if (draft.data.files) setFiles(draft.data.files)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `languages` is derived from the block
  }, [draft.data, dirty])

  // The learner's own testcases of this block and language live in this browser.
  useEffect(() => {
    setCustomCases(loadCustomCases(browserStore(), block.id, runtime))
    setSelectedCase(null)
    setCaseResults(null)
  }, [block.id, runtime])

  // The last finished run is the tutor's page context for this block (the tail, at most 2000 characters).
  const { phase: runPhase, stdout: runStdout, stderr: runStderr } = runner.state
  useEffect(() => {
    if (learn && !guest && runPhase === "done")
      setTutorCodeOutput(block.id, [runStdout, runStderr].filter(Boolean).join("\n"))
  }, [learn, guest, runPhase, runStdout, runStderr, block.id])

  // Autosave 1.5 s after the last edit: to the server, or to this browser for a guest.
  useEffect(() => {
    if (!dirty || !learn) return
    const timer = setTimeout(() => {
      setDirty(false)
      const next: MultiCodeDraft = {
        source: code,
        stdin,
        ...(isWeb ? { files } : {}),
        ...(multiLanguage ? { runtime, sources: { ...sources, [runtime]: code } } : {}),
      }
      if (guest) {
        setNotSaved(!saveGuestDraft(courseId, block.id, { source: code, stdin, ...(isWeb ? { files } : {}) }))
        return
      }
      void putLmsCodeDraft(stepId, block.id, next).catch(() => {
        setDirty(true)
      })
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [dirty, learn, guest, code, stdin, files, isWeb, multiLanguage, runtime, sources, courseId, stepId, block.id])

  function editCode(value: string) {
    if (value === code) return
    setSources((current) => ({ ...current, [runtime]: value }))
    setDirty(true)
  }

  function chooseLanguage(next: CodeRuntime) {
    if (next === runtime) return
    setSources(switchLanguage(sources, runtime, code, next, starterOf).sources)
    setRuntime(next)
    setGrade(null)
    setDirty(true)
    runner.reset()
  }

  function updateCustomCases(next: TestCase[]) {
    setCustomCases(next.filter((entry) => entry.custom))
    saveCustomCases(browserStore(), block.id, runtime, next)
  }

  function addCase() {
    const added = addCustomCase(cases, selectedCase ?? cases[0]?.id ?? null, crypto.randomUUID())
    updateCustomCases(added.cases)
    setSelectedCase(added.selected)
  }

  function removeCase(id: string) {
    const removed = removeCustomCase(cases, id, selectedCase)
    updateCustomCases(removed.cases)
    setSelectedCase(removed.selected)
    setCaseResults((current) => current?.filter((entry) => entry.id !== id) ?? null)
  }

  function editStdin(value: string) {
    setStdin(value)
    setDirty(true)
  }

  function editFile(key: keyof WebFiles, value: string) {
    setFiles((current) => ({ ...current, [key]: value }))
    setDirty(true)
  }

  const browserSubmit = useMutation({
    mutationFn: async () => {
      const hidden = (
        multiLanguage
          ? await api.post<LearningHiddenTests>(
              `/v1/lms/courses/${seg(courseId)}/steps/${seg(stepId)}/blocks/${seg(block.id)}/hidden-tests`,
              undefined,
              { query: { runtime } },
            )
          : await postLmsHiddenTests(courseId, stepId, block.id)
      ).tests
      const all = [...visible, ...hidden]
      const result = await runner.run({ source: code, stdin, timeLimitMs: block.time_limit_ms, tests: all })
      // Reset or another run superseded this one: report nothing.
      if (result.error === "cancelled" && result.tests.length === 0) return best
      const score = scoreOf(
        result,
        all.map((test) => test.id),
      )
      return postLmsWidgetResult(courseId, stepId, block.id, { score_pct: score.scorePct, passed: score.passed })
    },
    onSuccess: (saved) => {
      setBest(saved)
      if (learn && saved !== best) void refreshProgress(queryClient, { courseId, stepId, slug })
    },
  })

  const isolatedSubmit = useMutation({
    mutationFn: async () => {
      const compiled = runtime === "c" || runtime === "cpp"
      const wasm = compiled ? toBase64(await runner.compileWasm(code, runtime)) : null
      const body: LearningGradeBody & { runtime?: CodeRuntime } = {
        source: compiled ? null : code,
        wasm_b64: wasm,
        stdin,
        ...(multiLanguage ? { runtime } : {}),
      }
      return gradeWithRetry((headers) =>
        guest
          ? postPublicLmsCodeGrade(courseId, stepId, block.id, body, { headers })
          : postLmsCodeGrade(stepId, block.id, body, { headers }),
      )
    },
    onSuccess: (graded) => {
      setGrade(graded)
      const completed = graded.total > 0 && graded.passed === graded.total
      setBest((current) =>
        guest && current && current.score > graded.score ? current : { score: graded.score, max_score: 100, completed },
      )
      if (guestStep) {
        let saved = saveGuestCode(courseId, block.id, graded.score, completed)
        if (completed) saved = recordGuestBlock(courseId, guestStep, block.id) && saved
        setNotSaved(!saved)
      } else if (learn) void refreshProgress(queryClient, { courseId, stepId, slug })
    },
  })

  const submit = isolated ? isolatedSubmit : browserSubmit
  // A guest can only send code the server grades: browser grading needs the hidden tests of a signed-in learner.
  const canSubmit = block.graded && learn && !isWeb && !isValidate && (!guest || isolated)

  function submitError(error: unknown): string {
    if (isApiError(error) && error.status === 413) return t("tooLarge")
    if (isApiError(error) && (error.status === 429 || error.type === "lms/grade-busy")) {
      const seconds = getRetryAfter(error)
      if (seconds !== undefined) return t("tooManyRunsWait", { seconds })
      return guest ? tGuest("rateLimited") : t("tooManyRuns")
    }
    return isApiError(error) ? errorMessage(error) : error instanceof Error ? error.message : errorMessage(error)
  }

  function run() {
    const wait = throttle.take()
    setRunWait(Math.ceil(wait / 1000))
    if (wait > 0) return
    setGrade(null)
    if (withCases) {
      void runCases()
      return
    }
    void runner.run({ source: code, stdin, timeLimitMs: block.time_limit_ms, tests: visible })
  }

  /** Runs the program once per testcase with the case's input (one throttled Run covers every case). */
  async function runCases() {
    setRunningCases(true)
    setCaseResults(null)
    setCaseTab("result")
    const source = code
    const results: CaseResult[] = []
    try {
      for (const entry of cases) {
        const result = await runner.run({ source, stdin: entry.input, timeLimitMs: block.time_limit_ms })
        results.push(caseResult(entry, result))
        if (result.stopped || result.missingRuntime) break
      }
    } finally {
      setCaseResults(results)
      setSelectedCase((current) => current ?? results[0]?.id ?? null)
      setRunningCases(false)
    }
  }

  function reset() {
    setSources((current) => ({ ...current, [runtime]: starterOf(runtime) }))
    setCaseResults(null)
    setStdin(block.stdin_sample)
    setFiles(block.web_files ?? EMPTY_FILES)
    setGrade(null)
    setDirty(true)
    runner.reset()
  }

  return (
    <section className="flex flex-col gap-3" data-block-id={block.id} data-code-block={runtime}>
      {block.instructions ? <Markdown>{block.instructions}</Markdown> : null}
      {multiLanguage ? (
        <label className="flex items-center gap-2 self-start text-xs font-medium">
          {t("language")}
          <select
            value={runtime}
            onChange={(event) => chooseLanguage(event.target.value as CodeRuntime)}
            disabled={busy || submit.isPending}
            className="border-input bg-background min-h-11 rounded-md border px-2 text-sm md:min-h-8"
            data-code-language
          >
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {t(`runtimeLabels.${lang}`)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {isWeb ? (
        <div className="flex flex-col gap-2" data-code-web-files>
          {WEB_FILE_KEYS.map((key) => (
            <label key={key} className="flex flex-col gap-1 text-xs font-medium">
              {key.toUpperCase()}
              <textarea
                value={files[key]}
                onChange={(event) => editFile(key, event.target.value)}
                rows={6}
                spellCheck={false}
                className={fieldClass}
                aria-label={`${t("webFiles")}: ${key.toUpperCase()}`}
                data-web-file={key}
              />
            </label>
          ))}
        </div>
      ) : isValidate ? (
        <textarea
          value={code}
          onChange={(event) => editCode(event.target.value)}
          rows={10}
          spellCheck={false}
          className={fieldClass}
          aria-label={t("editorLabel")}
          data-code-validate-source
        />
      ) : (
        <CodeEditor value={code} onChange={editCode} language={runtime} label={t("editorLabel")} />
      )}

      {isWeb ? (
        <WebPreview files={files} />
      ) : isValidate && block.validate_format ? (
        <ValidatePanel source={code} format={block.validate_format} schema={block.json_schema} />
      ) : (
        <>
          {withCases ? (
            <TestcasePanel
              cases={cases}
              selected={selectedCase}
              onSelect={setSelectedCase}
              onAdd={addCase}
              onRemove={removeCase}
              onEdit={(id, input) => updateCustomCases(editCustomCase(cases, id, input))}
              results={caseResults}
              tab={caseTab}
              onTab={setCaseTab}
              disabled={runningCases}
            />
          ) : null}
          {/* The program input is what Submit sends to the grader, so it stays next to the testcases. */}
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("stdin")}
            <textarea
              value={stdin}
              onChange={(event) => editStdin(event.target.value)}
              rows={3}
              spellCheck={false}
              className={fieldClass}
              data-code-stdin
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={run}
              disabled={busy || runningCases || submit.isPending}
              className="min-h-11 md:min-h-8"
              data-code-action="run"
            >
              <Icons.play aria-hidden />
              {t("run")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={runner.stop}
              disabled={!busy}
              className="min-h-11 md:min-h-8"
              data-code-action="stop"
            >
              <Icons.stop aria-hidden />
              {t("stop")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={reset}
              disabled={busy}
              className="min-h-11 md:min-h-8"
              data-code-action="reset"
            >
              <Icons.undo aria-hidden />
              {t("reset")}
            </Button>
            {canSubmit ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => submit.mutate()}
                data-code-action="submit"
                disabled={busy || submit.isPending}
                className="min-h-11 md:min-h-8"
              >
                <Icons.send aria-hidden />
                {submit.isPending ? t("submitting") : t("submit")}
              </Button>
            ) : null}
            {block.graded && best ? (
              <span
                className="text-muted-foreground text-sm tabular-nums"
                data-code-score={Math.round(best.score)}
                data-completed={best.completed}
              >
                {t("bestScore", { score: Math.round(best.score) })}
                {best.completed ? (
                  <Icons.circleCheck aria-label={t("passed")} className="text-success ms-1 inline size-4" />
                ) : null}
              </span>
            ) : null}
            <span className="text-muted-foreground ms-auto text-xs">
              {t(`runtimeLabels.${runtime}`)}
              {runner.pilot ? ` · ${t("pilot")}` : ""}
              {" · "}
              <span data-code-limit>{t("limitSeconds", { seconds: Math.round(block.time_limit_ms / 1000) })}</span>
            </span>
          </div>
          {grade ? (
            <p className="text-sm font-medium tabular-nums" data-code-grade={`${grade.passed}/${grade.total}`}>
              {t("gradeSummary", { passed: grade.passed, total: grade.total })}
            </p>
          ) : null}
          {submit.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError(submit.error)}</AlertDescription>
            </Alert>
          ) : null}
          {runWait > 0 ? (
            <Alert data-code-throttled>
              <AlertDescription>{t("tooManyRunsWait", { seconds: runWait })}</AlertDescription>
            </Alert>
          ) : null}
          {notSaved ? (
            <Alert>
              <AlertDescription>{tGuest("notSaved")}</AlertDescription>
            </Alert>
          ) : null}
          <RunPanel state={runner.state} tests={tests} grade={grade} pilot={runner.pilot} />
          {runner.frame}
        </>
      )}
    </section>
  )
}
