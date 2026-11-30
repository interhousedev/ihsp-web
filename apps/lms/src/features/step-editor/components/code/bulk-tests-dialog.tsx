"use client"

import type { CodeTest } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Button, Field, FieldDescription, FieldLabel, ResponsiveDialog, Textarea } from "@ihsp/ui"
import { type FormEvent, useId, useMemo, useState } from "react"
import { parseBulkTests, type BulkCase } from "../../utils/bulk-tests"

/** A parsed case as a test of the block. */
export function casesToTests(cases: BulkCase[]): CodeTest[] {
  return cases.map((item) => ({
    id: `t-${crypto.randomUUID().slice(0, 8)}`,
    name: "",
    code: "",
    stdin: item.input,
    expected_stdout: item.expected,
    hidden: item.hidden,
  }))
}

/** Pastes many tests at once (JSON array or `---` / `===` blocks) with a live preview of the cases and the errors. */
export function BulkTestsDialog({
  room,
  onAdd,
  onCancel,
}: {
  /** How many more tests the block can take. */
  room: number
  onAdd: (tests: CodeTest[]) => void
  onCancel: () => void
}) {
  const t = useT("codeRunner")
  const id = useId()
  const [text, setText] = useState("")
  const { cases, errors } = useMemo(() => parseBulkTests(text), [text])
  const tooMany = cases.length > room
  const canAdd = cases.length > 0 && errors.length === 0 && !tooMany

  function submit(event: FormEvent) {
    event.preventDefault()
    if (canAdd) onAdd(casesToTests(cases))
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onCancel()}
      title={t("bulkTitle")}
      size="lg"
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onCancel} className="min-h-11 md:min-h-8">
            {t("bulkCancel")}
          </Button>
          <Button type="submit" disabled={!canAdd} className="min-h-11 md:min-h-8">
            {t("bulkAdd", { count: cases.length })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field>
          <FieldLabel htmlFor={id}>{t("bulkLabel")}</FieldLabel>
          <FieldDescription>{t("bulkHint")}</FieldDescription>
          <Textarea
            id={id}
            value={text}
            rows={10}
            spellCheck={false}
            aria-invalid={errors.length > 0}
            placeholder={t("bulkPlaceholder")}
            onChange={(event) => setText(event.target.value)}
            className="font-mono text-base md:text-sm"
          />
        </Field>
        <div role="status" className="flex flex-col gap-1 text-sm" data-bulk-preview>
          {text.trim() ? (
            <p className="tabular-nums" data-bulk-count={cases.length}>
              {t("bulkParsed", { count: cases.length })}
            </p>
          ) : null}
          {tooMany ? <p className="text-destructive text-xs">{t("bulkTooMany", { room })}</p> : null}
          {errors.map((error) => (
            <p key={`${error.line}-${error.code}`} className="text-destructive text-xs" data-bulk-error>
              {t("bulkLine", { line: error.line })}: {t(`bulkErrors.${error.code}`, { detail: error.detail ?? "" })}
            </p>
          ))}
          {cases.length > 0 ? (
            <ol className="flex flex-col gap-1">
              {cases.slice(0, 20).map((item, index) => (
                <li key={index} className="rounded border px-2 py-1 font-mono text-xs">
                  <span className="text-muted-foreground">{index + 1}. </span>
                  {item.hidden ? <span className="text-muted-foreground">[{t("hidden")}] </span> : null}
                  {item.input.replace(/\n/g, "↵ ")} → {item.expected.replace(/\n/g, "↵ ")}
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </div>
    </ResponsiveDialog>
  )
}
