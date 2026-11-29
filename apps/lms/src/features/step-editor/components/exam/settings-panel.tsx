"use client"

import type { ExamKind, ExamResults, ExamSettings } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Dropdown, Field, FieldLabel, Input } from "@ihsp/ui"
import { useId } from "react"
import { EXAM_MAX_ATTEMPTS, EXAM_MAX_BREAK_SEC } from "./presets"

const RESULTS: readonly ExamResults[] = ["full", "score", "none"]

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value) || min))

/**
 * The sitting rules of an exam: break between sections, going back, shuffling, what results show, attempts.
 * A custom exam shows them open; SAT and AP presets set them and keep them folded.
 */
export function ExamSettingsPanel({
  kind,
  value,
  onChange,
}: {
  kind: ExamKind
  value: ExamSettings
  onChange: (value: ExamSettings) => void
}) {
  const t = useT("examBuilder")
  const ids = { break: useId(), results: useId(), attempts: useId() }
  const set = (patch: Partial<ExamSettings>) => onChange({ ...value, ...patch })
  const check = (key: "allow_back" | "shuffle_questions" | "shuffle_options") => (
    <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
      <input
        type="checkbox"
        className="accent-primary size-5"
        checked={value[key]}
        onChange={(e) => set({ [key]: e.target.checked })}
      />
      {t(`settings.${key}`)}
    </label>
  )
  const body = (
    <div className="flex flex-col gap-3" data-exam-settings>
      <div className="grid gap-3 md:grid-cols-3">
        <Field>
          <FieldLabel htmlFor={ids.break}>{t("settings.breakMinutes")}</FieldLabel>
          <Input
            id={ids.break}
            type="number"
            min={0}
            max={EXAM_MAX_BREAK_SEC / 60}
            value={Math.round(value.break_sec / 60)}
            onChange={(e) => set({ break_sec: clamp(Number(e.target.value), 0, EXAM_MAX_BREAK_SEC / 60) * 60 })}
            className="h-11 md:h-8"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.results}>{t("settings.results")}</FieldLabel>
          <Dropdown
            id={ids.results}
            value={value.results}
            onValueChange={(next) => {
              const results = RESULTS.find((item) => item === next)
              if (results) set({ results })
            }}
            className="w-full"
            options={RESULTS.map((item) => ({ value: item, label: t(`settings.resultsOptions.${item}`) }))}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.attempts}>{t("settings.maxAttempts")}</FieldLabel>
          <Input
            id={ids.attempts}
            type="number"
            min={1}
            max={EXAM_MAX_ATTEMPTS}
            value={value.max_attempts}
            onChange={(e) => set({ max_attempts: clamp(Number(e.target.value), 1, EXAM_MAX_ATTEMPTS) })}
            className="h-11 md:h-8"
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-6">
        {check("allow_back")}
        {check("shuffle_questions")}
        {check("shuffle_options")}
      </div>
      {!value.allow_back ? <p className="text-muted-foreground text-xs">{t("settings.noBackHint")}</p> : null}
    </div>
  )
  return (
    <details className="rounded-lg border p-3" open={kind === "custom"}>
      <summary className="min-h-11 cursor-pointer content-center text-sm font-medium md:min-h-8">
        {t(kind === "custom" ? "settings.title" : "settings.presetTitle")}
      </summary>
      <div className="pt-3">{body}</div>
    </details>
  )
}
