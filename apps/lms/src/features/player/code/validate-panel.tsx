"use client"

import { useT } from "@ihsp/i18n"
import { Icons, cn } from "@ihsp/ui"
import { useMemo } from "react"
import { type ValidateFormat, validateSource } from "../utils/validate"

export function ValidatePanel({
  source,
  format,
  schema,
}: {
  source: string
  format: ValidateFormat
  schema?: Record<string, unknown> | null
}) {
  const t = useT("player")
  const result = useMemo(() => validateSource(source, format, schema), [source, format, schema])

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-card border p-3 text-sm",
        result.ok
          ? "border-success/30 bg-success-muted text-success"
          : "border-destructive/30 bg-destructive-muted text-destructive",
      )}
    >
      {result.ok ? (
        <p className="flex items-center gap-2 font-medium">
          <Icons.check className="size-4 shrink-0" aria-hidden />
          {t("code.validate.valid", { format: format.toUpperCase() })}
        </p>
      ) : (
        <ul className="space-y-1">
          {result.issues.map((issue, i) => (
            <li key={i} className="flex items-start gap-2">
              <Icons.alertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">
                {issue.line !== null && (
                  <span className="font-mono font-medium">
                    {t("code.validate.line", { line: issue.line })}
                    {issue.column !== null ? `:${issue.column}` : ""}
                    {" — "}
                  </span>
                )}
                {issue.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
