"use client"

import type { CodeRuntime, CodeTest } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Button, Field, FieldLabel, Icons, Input, Switch, Textarea } from "@ihsp/ui"
import { useId, useState } from "react"
import { BulkTestsDialog } from "./bulk-tests-dialog"
import { CodeEditor } from "../../../player/components/code/code-editor"

const MAX_TESTS = 30
/** Runtimes whose tests are assertion scripts (the `code` field). */
const SCRIPT_RUNTIMES: CodeRuntime[] = ["python", "javascript", "sql"]

/** The tests of a code block: a name, stdin and expected stdout and/or a script, and whether students see only the name. */
export function TestsEditor({
  tests,
  runtime,
  onChange,
}: {
  tests: CodeTest[]
  runtime: CodeRuntime
  onChange: (tests: CodeTest[]) => void
}) {
  const t = useT("codeRunner")
  const baseId = useId()
  const [bulk, setBulk] = useState(false)
  const hasScript = SCRIPT_RUNTIMES.includes(runtime)
  const hasStdio = runtime !== "sql"
  const hint = hasStdio && !hasScript ? "stdio" : runtime

  const update = (index: number, patch: Partial<CodeTest>) =>
    onChange(tests.map((test, i) => (i === index ? { ...test, ...patch } : test)))

  function add() {
    onChange([
      ...tests,
      { id: `t-${crypto.randomUUID().slice(0, 8)}`, name: "", code: "", stdin: "", expected_stdout: "", hidden: false },
    ])
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">{t(`testHints.${hint}`)}</p>
      {tests.map((test, index) => (
        <fieldset key={test.id} className="flex flex-col gap-2 rounded-md border p-3" data-test-id={test.id}>
          <legend className="sr-only">{t("testNumber", { n: index + 1 })}</legend>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={test.name}
              maxLength={200}
              placeholder={t("testName")}
              aria-label={t("testName")}
              onChange={(event) => update(index, { name: event.target.value })}
              className="min-h-11 min-w-40 flex-1 md:min-h-8"
            />
            <label htmlFor={`${baseId}-${index}`} className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
              <Switch
                id={`${baseId}-${index}`}
                checked={test.hidden}
                onCheckedChange={(hidden) => update(index, { hidden })}
              />
              {t("hidden")}
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("removeTest")}
              onClick={() => onChange(tests.filter((_, i) => i !== index))}
              className="size-11 md:size-8"
            >
              <Icons.trash aria-hidden />
            </Button>
          </div>
          {hasStdio ? (
            <div className="grid gap-2 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={`${baseId}-${index}-in`}>{t("testStdin")}</FieldLabel>
                <Textarea
                  id={`${baseId}-${index}-in`}
                  value={test.stdin}
                  rows={2}
                  maxLength={10000}
                  onChange={(event) => update(index, { stdin: event.target.value })}
                  className="font-mono text-base md:text-sm"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${baseId}-${index}-out`}>{t("testExpected")}</FieldLabel>
                <Textarea
                  id={`${baseId}-${index}-out`}
                  value={test.expected_stdout}
                  rows={2}
                  maxLength={10000}
                  onChange={(event) => update(index, { expected_stdout: event.target.value })}
                  className="font-mono text-base md:text-sm"
                />
              </Field>
            </div>
          ) : null}
          {hasScript ? (
            <CodeEditor
              value={test.code}
              onChange={(code) => update(index, { code: code.slice(0, 5000) })}
              language={runtime}
              label={t("testCode")}
              minLines={2}
            />
          ) : null}
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={add}
        disabled={tests.length >= MAX_TESTS}
        className="min-h-11 self-start md:min-h-8"
      >
        <Icons.add aria-hidden />
        {t("addTest")}
      </Button>
      {hasStdio ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setBulk(true)}
          disabled={tests.length >= MAX_TESTS}
          className="min-h-11 self-start md:min-h-8"
          data-code-action="bulk-tests"
        >
          <Icons.add aria-hidden />
          {t("bulkOpen")}
        </Button>
      ) : null}
      {bulk ? (
        <BulkTestsDialog
          room={MAX_TESTS - tests.length}
          onCancel={() => setBulk(false)}
          onAdd={(added) => {
            onChange([...tests, ...added])
            setBulk(false)
          }}
        />
      ) : null}
    </div>
  )
}
