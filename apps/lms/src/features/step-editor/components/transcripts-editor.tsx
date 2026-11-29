"use client"

import { useT } from "@ihsp/i18n"
import { Field, FieldLabel, Textarea } from "@ihsp/ui"
import { useId } from "react"

type Lang = "uz" | "ru" | "en"
type Transcript = { lang: Lang; text: string; file_id: string | null }

const LANGS: readonly Lang[] = ["uz", "ru", "en"]

/** A plain-text transcript of the video per language (WCAG 1.2.1); an empty text removes it. */
export function TranscriptsEditor({
  transcripts,
  onChange,
}: {
  transcripts: Transcript[]
  onChange: (transcripts: Transcript[]) => void
}) {
  const t = useT("stepEditor")
  const id = useId()

  function set(lang: Lang, text: string) {
    const current = transcripts.find((item) => item.lang === lang)
    const next = text ? { lang, text, file_id: current?.file_id ?? null } : null
    onChange(
      LANGS.flatMap((code) => {
        if (code !== lang) return transcripts.filter((item) => item.lang === code)
        return next ? [next] : []
      }),
    )
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">{t("transcripts.title")}</legend>
      {LANGS.map((lang) => (
        <Field key={lang}>
          <FieldLabel htmlFor={`${id}-${lang}`}>{t(`captions.languages.${lang}`)}</FieldLabel>
          <Textarea
            id={`${id}-${lang}`}
            value={transcripts.find((item) => item.lang === lang)?.text ?? ""}
            rows={3}
            onChange={(event) => set(lang, event.target.value)}
          />
        </Field>
      ))}
    </fieldset>
  )
}
