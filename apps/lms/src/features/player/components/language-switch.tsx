"use client"

import { useT } from "@ihsp/i18n"
import { cn } from "@ihsp/ui"

/** The content language of a course for the learner: one button per offered language; hidden for a single language. */
export function LanguageSwitch({
  languages,
  value,
  source,
  onChange,
}: {
  languages: readonly string[]
  value: string | undefined
  /** The source language of the course: picking it clears the `?lang=` parameter. */
  source: string
  onChange: (lang: string | undefined) => void
}) {
  const t = useT("player")
  if (languages.length < 2) return null
  const active = value ?? source
  return (
    <div role="group" aria-label={t("contentLanguage")} className="flex items-center gap-0.5 px-1">
      {languages.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={code === active}
          aria-label={t(`languages.${code}`)}
          onClick={() => onChange(code === source ? undefined : code)}
          className={cn(
            "min-h-11 min-w-11 rounded-md px-2 text-xs font-semibold uppercase outline-none focus-visible:ring-2 focus-visible:ring-(--stepik-green) md:min-h-8 md:min-w-8",
            code === active ? "bg-white/20" : "opacity-70 hover:opacity-100",
          )}
        >
          {code}
        </button>
      ))}
    </div>
  )
}
