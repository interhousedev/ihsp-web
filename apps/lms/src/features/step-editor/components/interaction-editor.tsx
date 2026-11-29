"use client"

import { useT } from "@ihsp/i18n"
import { Button, Dropdown, Field, FieldLabel, Icons, Input, Switch, Textarea } from "@ihsp/ui"
import { useEffect, useId, useState } from "react"
import { formatTime, parseTime } from "../../player/utils/interactive-video"
import { type Interaction, newInteraction } from "../utils/content-ops"
import { kindColor } from "./interaction-timeline"
import { OptionListEditor } from "./option-list-editor"

export const INTERACTION_KINDS: readonly Interaction["kind"][] = ["question", "note", "link"]

/** A new interaction with the interactive video defaults: required, pausing, no feedback yet. */
export function createInteraction(kind: Interaction["kind"], atSec: number): Interaction {
  return { ...newInteraction(kind, atSec), required: true, pause: true, feedback_correct: "", feedback_incorrect: "" }
}

/**
 * One interaction of an interactive video: time, kind, text, the link or the options, whether it is required and
 * pauses the video, and the feedback shown after the answer. The id never changes while editing.
 */
export function InteractionEditor({
  item,
  keyOf,
  onChange,
  onRemove,
}: {
  item: Interaction
  keyOf: (id: string) => string
  onChange: (item: Interaction) => void
  onRemove: () => void
}) {
  const t = useT("stepEditor")
  const id = useId()
  const [time, setTime] = useState(formatTime(item.at_sec))
  useEffect(() => {
    setTime(formatTime(item.at_sec))
  }, [item.at_sec])
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3" data-interaction={item.id}>
      <legend className="sr-only">
        {formatTime(item.at_sec)} · {t(`interactive.kinds.${item.kind}`)}
      </legend>
      <div className="flex flex-wrap items-end gap-2">
        <span className={`${kindColor(item.kind)} mb-3 size-3 shrink-0 rounded-full md:mb-2.5`} aria-hidden />
        <Field className="w-24">
          <FieldLabel htmlFor={`${id}-at`}>{t("interactive.at")}</FieldLabel>
          <Input
            id={`${id}-at`}
            value={time}
            inputMode="numeric"
            onChange={(event) => setTime(event.target.value)}
            onBlur={() => {
              const seconds = parseTime(time)
              if (seconds === null) setTime(formatTime(item.at_sec))
              else onChange({ ...item, at_sec: seconds })
            }}
            className="h-11 md:h-8"
          />
        </Field>
        <Field className="w-36">
          <FieldLabel htmlFor={`${id}-kind`}>{t("interactive.kind")}</FieldLabel>
          <Dropdown
            id={`${id}-kind`}
            value={item.kind}
            onValueChange={(next) => {
              const kind = next as Interaction["kind"]
              const fresh = newInteraction(kind, item.at_sec)
              onChange({ ...item, kind, options: kind === "question" ? fresh.options : [] })
            }}
            className="w-full"
            options={INTERACTION_KINDS.map((kind) => ({ value: kind, label: t(`interactive.kinds.${kind}`) }))}
          />
        </Field>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          aria-label={t("interactive.remove", { time: formatTime(item.at_sec) })}
          className="ms-auto size-11 md:size-8"
        >
          <Icons.trash aria-hidden />
        </Button>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-text`}>
          {item.kind === "question" ? t("interactive.question") : t("interactive.text")}
        </FieldLabel>
        <Textarea
          id={`${id}-text`}
          value={item.text}
          rows={2}
          onChange={(event) => onChange({ ...item, text: event.target.value })}
        />
      </Field>
      {item.kind === "link" ? (
        <Field>
          <FieldLabel htmlFor={`${id}-url`}>{t("interactive.url")}</FieldLabel>
          <Input
            id={`${id}-url`}
            type="url"
            inputMode="url"
            value={item.url}
            placeholder="https://"
            onChange={(event) => onChange({ ...item, url: event.target.value })}
            className="h-11 md:h-8"
          />
        </Field>
      ) : null}
      <div className="flex flex-wrap gap-x-4">
        <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
          <Switch
            checked={item.pause}
            onCheckedChange={(pause) => onChange({ ...item, pause })}
            aria-label={t("interactive.pause")}
          />
          {t("interactive.pause")}
        </label>
        {item.kind === "question" ? (
          <>
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
              <Switch
                checked={item.required}
                onCheckedChange={(required) => onChange({ ...item, required })}
                aria-label={t("interactive.required")}
              />
              {t("interactive.required")}
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
              <Switch
                checked={item.multiple}
                onCheckedChange={(multiple) => onChange({ ...item, multiple })}
                aria-label={t("interactive.multiple")}
              />
              {t("interactive.multiple")}
            </label>
          </>
        ) : null}
      </div>
      {item.kind === "question" ? (
        <>
          <OptionListEditor
            questionId={item.id}
            type={item.multiple ? "multiple" : "single"}
            options={item.options}
            keyOf={keyOf}
            showFeedback
            onChange={(options) => onChange({ ...item, options })}
          />
          <Field>
            <FieldLabel htmlFor={`${id}-fc`}>{t("interactive.feedbackCorrect")}</FieldLabel>
            <Textarea
              id={`${id}-fc`}
              value={item.feedback_correct}
              rows={2}
              onChange={(event) => onChange({ ...item, feedback_correct: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-fi`}>{t("interactive.feedbackIncorrect")}</FieldLabel>
            <Textarea
              id={`${id}-fi`}
              value={item.feedback_incorrect}
              rows={2}
              onChange={(event) => onChange({ ...item, feedback_incorrect: event.target.value })}
            />
          </Field>
        </>
      ) : null}
    </fieldset>
  )
}
