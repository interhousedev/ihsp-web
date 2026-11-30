"use client"

import { useT } from "@ihsp/i18n"
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icons, cn } from "@ihsp/ui"

const FLAGS: Record<string, string> = { uz: "🇺🇿", ru: "🇷🇺", en: "🇬🇧" }

function Flag({ code }: { code: string }) {
  return (
    <span aria-hidden className="text-lg leading-none">
      {FLAGS[code] ?? code.toUpperCase()}
    </span>
  )
}

/**
 * The content language of a course for the learner: a compact dropdown (flag and language name) of the languages the
 * course has; hidden for a single language. Used in the top bar and at the top of the phone drawer.
 */
export function LanguageSwitch({
  languages,
  value,
  source,
  onChange,
  className,
}: {
  languages: readonly string[]
  value: string | undefined
  /** The source language of the course: picking it clears the `?lang=` parameter. */
  source: string
  onChange: (lang: string | undefined) => void
  className?: string
}) {
  const t = useT("player")
  if (languages.length < 2) return null
  const active = value ?? source
  return (
    <div className={cn("px-1", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              aria-label={`${t("contentLanguage")}: ${t(`languages.${active}`)}`}
              className="min-h-11 min-w-11 gap-1.5 px-2 md:min-h-9"
            />
          }
        >
          <Flag code={active} />
          <Icons.chevronDown aria-hidden className="size-4 opacity-70" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {languages.map((code) => (
            <DropdownMenuItem
              key={code}
              aria-current={code === active ? "true" : undefined}
              className={cn("min-h-11 gap-2 md:min-h-8", code === active && "font-semibold")}
              onClick={() => onChange(code === source ? undefined : code)}
            >
              <Flag code={code} />
              {t(`languages.${code}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
