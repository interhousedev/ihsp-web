"use client"

import {
  getLmsCodeDraft,
  isApiError,
  postLmsCodeGrade,
  postLmsHiddenTests,
  postLmsWidgetResult,
  putLmsCodeDraft,
  type BlockResult,
  type LearningCodeBlock,
  type LearningGrade,
  type WebFiles,
} from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Button, Icons, Markdown } from "@ihsp/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { RunPanel } from "../code/run-panel"
import { useCodeRunner } from "../code/use-code-runner"
import { setTutorCodeOutput } from "../utils/tutor-context"
import { ValidatePanel } from "../code/validate-panel"
import { WebPreview } from "../code/web-preview"
import { scoreOf } from "../utils/code-runner"
import { refreshProgress } from "../utils/fresh"
import { CodeEditor } from "./code/code-editor"

const AUTOSAVE_MS = 1500
const EMPTY_FILES: WebFiles = { html: "", css: "", js: "" }
const WEB_FILE_KEYS = ["html", "css", "js"] as const

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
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
}: {
  block: LearningCodeBlock
  courseId: string
  stepId: string
  mode: "learn" | "preview"
  slug: string | null
}) {
  const t = useT("codeRunner")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const runtime = block.runtime
  const isWeb = runtime === "web"
  const isValidate = runtime === "validate"
  const [code, setCode] = useState(block.starter)
  const [stdin, setStdin] = useState(block.stdin_sample)
  const [files, setFiles] = useState<WebFiles>(block.web_files ?? EMPTY_FILES)
  const [best, setBest] = useState<BlockResult | null>(block.result ?? null)
  const [grade, setGrade] = useState<LearningGrade | null>(null)
  const [dirty, setDirty] = useState(false)
  const hydrated = useRef(false)
  const runner = useCodeRunner(t("frameTitle"), runtime)
  const busy = runner.status === "loading" || runner.status === "running"
  const visible = block.tests.filter((test) => !test.hidden)
  const isolated = block.grading === "isolated"
  const learn = mode === "learn"

  const draft = useQuery({
    queryKey: ["lms", "code-draft", stepId, block.id],
    queryFn: ({ signal }) => getLmsCodeDraft(stepId, block.id, { signal }),
    enabled: learn,
    staleTime: Infinity,
    retry: false,
  })

  // Restore the saved draft once, unless the learner already started typing.
  useEffect(() => {
    if (!draft.data || hydrated.current) return
    hydrated.current = true
    if (dirty) return
    if (draft.data.source) setCode(draft.data.source)
    if (draft.data.stdin) setStdin(draft.data.stdin)
    if (draft.data.files) setFiles(draft.data.files)
  }, [draft.data, dirty])

  // The last finished run is the tutor's page context for this block (the tail, at most 2000 characters).
  const { phase: runPhase, stdout: runStdout, stderr: runStderr } = runner.state
  useEffect(() => {
    if (learn && runPhase === "done") setTutorCodeOutput(block.id, [runStdout, runStderr].filter(Boolean).join("\n"))
  }, [learn, runPhase, runStdout, runStderr, block.id])

  // Autosave 1.5 s after the last edit.
  useEffect(() => {
    if (!dirty || !learn) return
    const timer = setTimeout(() => {
      setDirty(false)
      void putLmsCodeDraft(stepId, block.id, { source: code, stdin, ...(isWeb ? { files } : {}) }).catch(() => {
        setDirty(true)
      })
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [dirty, learn, code, stdin, files, isWeb, stepId, block.id])

  function editCode(value: string) {
    if (value === code) return
    setCode(value)
    setDirty(true)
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
      const hidden = (await postLmsHiddenTests(courseId, stepId, block.id)).tests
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
      return postLmsCodeGrade(stepId, block.id, { source: compiled ? null : code, wasm_b64: wasm, stdin })
    },
    onSuccess: (graded) => {
      setGrade(graded)
      setBest({ score: graded.score, max_score: 100, completed: graded.total > 0 && graded.passed === graded.total })
      if (learn) void refreshProgress(queryClient, { courseId, stepId, slug })
    },
  })

  const submit = isolated ? isolatedSubmit : browserSubmit
  const canSubmit = block.graded && learn && !isWeb && !isValidate

  function submitError(error: unknown): string {
    if (isApiError(error) && error.status === 413) return t("tooLarge")
    if (isApiError(error) && error.status === 429) return t("tooManyRuns")
    return isApiError(error) ? errorMessage(error) : error instanceof Error ? error.message : errorMessage(error)
  }

  function run() {
    setGrade(null)
    void runner.run({ source: code, stdin, timeLimitMs: block.time_limit_ms, tests: visible })
  }

  function reset() {
    setCode(block.starter)
    setStdin(block.stdin_sample)
    setFiles(block.web_files ?? EMPTY_FILES)
    setGrade(null)
    setDirty(true)
    runner.reset()
  }

  return (
    <section className="flex flex-col gap-3" data-block-id={block.id} data-code-block={runtime}>
      {block.instructions ? <Markdown>{block.instructions}</Markdown> : null}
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
              disabled={busy || submit.isPending}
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
          <RunPanel state={runner.state} tests={block.tests} grade={grade} pilot={runner.pilot} />
          {runner.frame}
        </>
      )}
    </section>
  )
}
