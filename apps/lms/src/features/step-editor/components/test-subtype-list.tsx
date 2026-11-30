"use client"

import { useT } from "@ihsp/i18n"
import { Icons } from "@ihsp/ui"
import type { QuestionType } from "../utils/content-ops"
import { TEST_SUBTYPES } from "../utils/step-types"

/** The subtypes of a test (choice, sorting, matching, table, blanks) as large touch buttons. */
export function TestSubtypeList({ onPick }: { onPick: (type: QuestionType) => void }) {
  const t = useT("stepEditor")
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {TEST_SUBTYPES.map((subtype) => {
        const Icon = Icons[subtype.icon]
        return (
          <li key={subtype.id}>
            <button
              type="button"
              data-test-subtype={subtype.id}
              onClick={() => onPick(subtype.id)}
              className="hover:bg-muted/60 focus-visible:ring-ring flex min-h-11 w-full items-start gap-3 rounded-lg border p-3 text-start outline-none focus-visible:ring-2"
            >
              <Icon aria-hidden className="text-primary mt-0.5 size-5 shrink-0" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{t(`typePicker.subtypes.${subtype.id}.title`)}</span>
                <span className="text-muted-foreground text-xs">
                  {t(`typePicker.subtypes.${subtype.id}.description`)}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
