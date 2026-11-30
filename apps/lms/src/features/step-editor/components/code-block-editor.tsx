"use client"

import { ISOLATED_RUNTIMES, type CodeBlock, type CodeGrading, type CodeRuntime, type ValidateFormat } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Field,
  FieldDescription,
  FieldLabel,
  Icons,
  Input,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@ihsp/ui"
import { useId, useState } from "react"
import { CodeEditor } from "../../player/components/code/code-editor"
import { RunPanel } from "../../player/code/run-panel"
import { useCodeRunner } from "../../player/code/use-code-runner"
import { ValidatePanel } from "../../player/code/validate-panel"
import { WebPreview } from "../../player/code/web-preview"
import { isRunnable, scoreOf } from "../../player/utils/code-runner"
import { MarkdownEditor } from "./markdown-editor"
import { TestsEditor } from "./code/tests-editor"
import {
  blockLanguages,
  canHaveLanguages,
  languageContent,
  patchLanguage,
  toggleLanguage,
  withLanguagesFor,
  type MultiCodeBlock,
} from "../utils/code-languages"

const RUNTIMES: CodeRuntime[] = ["javascript", "sql", "python", "c", "cpp", "r", "haskell", "web", "validate"]
const PILOT: CodeRuntime[] = ["c", "cpp", "haskell"]
const FORMATS: ValidateFormat[] = ["yaml", "json", "toml", "ini"]
const WEB_TABS = ["html", "css", "js"] as const
const EMPTY_FILES = { html: "", css: "", js: "" }
const TEXT_LIMIT = 100_000

export const supportsIsolated = (runtime: CodeRuntime) => ISOLATED_RUNTIMES.includes(runtime)

/** The block with its runtime switched: grading falls back to browser and the per-runtime fields follow the runtime. */
function withRuntime(block: MultiCodeBlock, runtime: CodeRuntime): MultiCodeBlock {
  return withLanguagesFor({
    ...block,
    runtime,
    grading: supportsIsolated(runtime) ? block.grading : "browser",
    validate_format: runtime === "validate" ? (block.validate_format ?? "json") : null,
    json_schema: runtime === "validate" ? block.json_schema : null,
    web_files: runtime === "web" ? (block.web_files ?? EMPTY_FILES) : null,
  })
}

/** The JSON Schema textarea: valid objects are saved, anything else shows why it is not. */
function SchemaField({
  schema,
  onChange,
}: {
  schema: Record<string, unknown> | null
  onChange: (schema: Record<string, unknown> | null) => void
}) {
  const t = useT("codeRunner")
  const id = useId()
  const [text, setText] = useState(schema ? JSON.stringify(schema, null, 2) : "")
  const [error, setError] = useState<string | null>(null)

  function edit(next: string) {
    setText(next)
    if (!next.trim()) {
      setError(null)
      onChange(null)
      return
    }
    try {
      const parsed: unknown = JSON.parse(next)
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setError(t("jsonSchemaNotObject"))
        return
      }
      setError(null)
      onChange(parsed as Record<string, unknown>)
    } catch (caught) {
      setError(t("jsonSchemaInvalid", { message: caught instanceof Error ? caught.message : String(caught) }))
    }
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t("jsonSchema")}</FieldLabel>
      <Textarea
        id={id}
        value={text}
        rows={6}
        spellCheck={false}
        aria-invalid={error !== null}
        onChange={(event) => edit(event.target.value)}
        className="font-mono text-base md:text-sm"
      />
      {text.trim() ? (
        <p role="status" className={error ? "text-destructive text-xs" : "text-success text-xs"}>
          {error ?? t("jsonSchemaValid")}
        </p>
      ) : null}
    </Field>
  )
}

/**
 * A runnable code block: runtime profile, instructions, starter code, the author's solution (never sent to students),
 * tests and limits. "Run solution" checks the solution against every test in the same browser sandbox students use.
 */
export function CodeBlockEditor({
  block,
  onChange,
}: {
  block: MultiCodeBlock
  onChange: (block: MultiCodeBlock) => void
}) {
  const t = useT("codeRunner")
  const ids = { limit: useId(), memory: useId(), stdin: useId(), graded: useId() }
  const languages = blockLanguages(block)
  const [picked, setPicked] = useState<string>(block.runtime)
  const language = (languages.includes(picked as CodeRuntime) ? picked : block.runtime) as CodeRuntime
  const current = languageContent(block, language)
  const runner = useCodeRunner(t("frameTitle"), language)
  const busy = runner.state.phase === "loading" || runner.state.phase === "running"
  const result = runner.state.phase === "done" ? runner.state.result : null
  const hasTests = isRunnable(block.runtime)
  const checked = current.tests.filter((test) => test.code.trim() || test.expected_stdout.trim())
  const score = result
    ? scoreOf(
        result,
        checked.map((test) => test.id),
      )
    : null

  const set = (patch: Partial<CodeBlock>) => onChange({ ...block, ...patch })
  const setCurrent = (patch: Partial<typeof current>) => onChange(patchLanguage(block, language, patch))
  const seconds = Math.round(block.time_limit_ms / 1000)
  const files = block.web_files ?? EMPTY_FILES
  const isolatedOk = supportsIsolated(block.runtime)

  return (
    <div className="flex flex-col gap-4" data-block-id={block.id}>
      <div className="flex flex-wrap items-end gap-4">
        <Field className="w-56">
          <FieldLabel>{t("runtime")}</FieldLabel>
          <Select
            value={block.runtime}
            items={RUNTIMES.map((value) => ({ value, label: t(`runtimeLabels.${value}`) }))}
            onValueChange={(value) => value && onChange(withRuntime(block, value as CodeRuntime))}
          >
            <SelectTrigger aria-label={t("runtime")} className="min-h-11 w-full md:min-h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RUNTIMES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`runtimeLabels.${value}`)}
                  {PILOT.includes(value) ? (
                    <Badge variant="secondary" className="ml-2">
                      {t("pilotTag")}
                    </Badge>
                  ) : null}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-36">
          <FieldLabel htmlFor={ids.limit}>{t("timeLimit")}</FieldLabel>
          <Input
            id={ids.limit}
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            value={seconds}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (Number.isFinite(value)) set({ time_limit_ms: Math.min(60, Math.max(1, Math.round(value))) * 1000 })
            }}
            className="min-h-11 md:min-h-8"
          />
        </Field>
        <Field className="w-36">
          <FieldLabel htmlFor={ids.memory}>{t("memory")}</FieldLabel>
          <Input
            id={ids.memory}
            type="number"
            inputMode="numeric"
            min={16}
            max={1024}
            value={block.memory_mb}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (Number.isFinite(value)) set({ memory_mb: Math.min(1024, Math.max(16, Math.round(value))) })
            }}
            className="min-h-11 md:min-h-8"
          />
        </Field>
        <label htmlFor={ids.graded} className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
          <Switch id={ids.graded} checked={block.graded} onCheckedChange={(graded) => set({ graded })} />
          {t("graded")}
        </label>
      </div>
      <Field>
        <FieldLabel id={`${ids.limit}-grading`}>{t("grading")}</FieldLabel>
        <RadioGroup
          aria-labelledby={`${ids.limit}-grading`}
          value={block.grading}
          onValueChange={(value) => set({ grading: value as CodeGrading })}
          className="flex flex-wrap gap-4"
        >
          <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
            <RadioGroupItem value="browser" />
            {t("gradingBrowser")}
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
            <RadioGroupItem value="isolated" disabled={!isolatedOk} />
            {t("gradingIsolated")}
          </label>
        </RadioGroup>
        {!isolatedOk ? <FieldDescription>{t("gradingIsolatedUnavailable")}</FieldDescription> : null}
      </Field>
      {canHaveLanguages(block.runtime) ? (
        <Field>
          <FieldLabel id={`${ids.limit}-languages`}>{t("languages")}</FieldLabel>
          <FieldDescription>{t("languagesHint")}</FieldDescription>
          <div role="group" aria-labelledby={`${ids.limit}-languages`} className="flex flex-wrap gap-2">
            {RUNTIMES.filter(canHaveLanguages).map((value) => {
              const on = languages.includes(value)
              return (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={on ? "default" : "outline"}
                  aria-pressed={on}
                  disabled={value === block.runtime}
                  onClick={() => onChange(toggleLanguage(block, value))}
                  className="min-h-11 md:min-h-8"
                  data-language-toggle={value}
                >
                  {t(`runtimeLabels.${value}`)}
                </Button>
              )
            })}
          </div>
        </Field>
      ) : null}
      {languages.length > 1 ? (
        <Tabs value={language} onValueChange={(value) => setPicked(String(value))} className="gap-0">
          <TabsList aria-label={t("languageTabs")}>
            {languages.map((value) => (
              <TabsTrigger key={value} value={value} data-language-tab={value}>
                {t(`runtimeLabels.${value}`)}
                {value === block.runtime ? ` (${t("languageDefault")})` : ""}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
      <Field>
        <FieldLabel>{t("instructions")}</FieldLabel>
        <MarkdownEditor
          value={block.instructions}
          onChange={(instructions) => set({ instructions })}
          label={t("instructions")}
          rows={4}
        />
      </Field>
      {block.runtime === "web" ? (
        <Field>
          <FieldLabel>{t("starter")}</FieldLabel>
          <FieldDescription>{t("starterHint")}</FieldDescription>
          <Tabs defaultValue="html" className="gap-2">
            <TabsList aria-label={t("webFiles")}>
              {WEB_TABS.map((tab) => (
                <TabsTrigger key={tab} value={tab}>
                  {t(`web${tab[0]?.toUpperCase()}${tab.slice(1)}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            {WEB_TABS.map((tab) => {
              const label = t(`web${tab[0]?.toUpperCase()}${tab.slice(1)}`)
              return (
                <TabsContent key={tab} value={tab}>
                  <CodeEditor
                    value={files[tab]}
                    onChange={(value) => set({ web_files: { ...files, [tab]: value.slice(0, TEXT_LIMIT) } })}
                    language={tab === "js" ? "javascript" : "web"}
                    label={label}
                  />
                </TabsContent>
              )
            })}
          </Tabs>
          <WebPreview files={files} />
        </Field>
      ) : (
        <>
          <Field>
            <FieldLabel>{t("starter")}</FieldLabel>
            <FieldDescription>{t("starterHint")}</FieldDescription>
            <CodeEditor
              key={`starter-${language}`}
              value={current.starter_code}
              onChange={(starter_code) => setCurrent({ starter_code })}
              language={language}
              label={t("starter")}
            />
          </Field>
          {block.runtime === "validate" ? (
            <>
              <Field className="w-48">
                <FieldLabel>{t("validateFormat")}</FieldLabel>
                <Select
                  value={block.validate_format ?? "json"}
                  items={FORMATS.map((value) => ({ value, label: value.toUpperCase() }))}
                  onValueChange={(value) => value && set({ validate_format: value as ValidateFormat })}
                >
                  <SelectTrigger aria-label={t("validateFormat")} className="min-h-11 w-full md:min-h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMATS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <SchemaField schema={block.json_schema} onChange={(json_schema) => set({ json_schema })} />
              <ValidatePanel
                source={block.starter}
                format={block.validate_format ?? "json"}
                schema={block.json_schema}
              />
            </>
          ) : (
            <>
              <Field>
                <FieldLabel>{t("solution")}</FieldLabel>
                <FieldDescription>{t("solutionHint")}</FieldDescription>
                <CodeEditor
                  key={`solution-${language}`}
                  value={current.solution}
                  onChange={(solution) => setCurrent({ solution })}
                  language={language}
                  label={t("solution")}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={ids.stdin}>{t("stdinSample")}</FieldLabel>
                <Textarea
                  id={ids.stdin}
                  value={block.stdin_sample}
                  rows={2}
                  maxLength={10_000}
                  onChange={(event) => set({ stdin_sample: event.target.value })}
                  className="font-mono text-base md:text-sm"
                />
              </Field>
            </>
          )}
        </>
      )}
      {hasTests ? (
        <>
          <Field>
            <FieldLabel>{t("tests")}</FieldLabel>
            <FieldDescription>{t("hiddenHint")}</FieldDescription>
            <TestsEditor
              key={language}
              tests={current.tests}
              runtime={language}
              onChange={(tests) => setCurrent({ tests })}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void runner.run({
                  source: current.solution,
                  stdin: block.stdin_sample,
                  timeLimitMs: block.time_limit_ms,
                  tests: checked,
                })
              }
              className="min-h-11 md:min-h-8"
              data-code-action="run-solution"
            >
              <Icons.play aria-hidden />
              {t("runSolution")}
            </Button>
            {score ? (
              <span className="text-sm tabular-nums" data-solution-score={Math.round(score.scorePct)}>
                {score.passed ? t("solutionPasses") : t("solutionFails", { score: Math.round(score.scorePct) })}
              </span>
            ) : null}
          </div>
          {result && !score?.passed ? (
            <Alert>
              <AlertDescription>{t("solutionFailsHint")}</AlertDescription>
            </Alert>
          ) : null}
          {runner.state.phase !== "idle" ? (
            <RunPanel state={runner.state} tests={current.tests} pilot={runner.pilot} />
          ) : null}
          {runner.frame}
        </>
      ) : null}
    </div>
  )
}
