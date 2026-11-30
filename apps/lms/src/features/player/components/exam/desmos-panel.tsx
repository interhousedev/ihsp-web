"use client"

import { useT } from "@ihsp/i18n"
import { Button, Icons } from "@ihsp/ui"
import { useState } from "react"
import { useEscapeKey } from "./use-escape-key"

/** The Desmos graphing calculator with its expression list (`?embed` would show the graph alone). */
export const DESMOS_URL = "https://www.desmos.com/calculator"

/**
 * The player's own Desmos calculator, outside any template frame (a Desmos frame nested in the sandboxed
 * template page never loads). A side panel on wide screens; on phones a sheet under the question (in the
 * layout, so the question above it still scrolls and answers) that the student can minimize to its title bar.
 * It stays mounted while hidden or minimized so the student's graphs survive.
 */
export function ExamDesmosPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT("examPlayer")
  const [collapsed, setCollapsed] = useState(false)
  useEscapeKey(onClose, open)
  return (
    <aside
      aria-label={t("desmosTitle")}
      hidden={!open}
      data-exam-desmos
      className={`bg-background flex shrink-0 flex-col border-t shadow-[0_-4px_12px_rgb(0_0_0/0.08)] lg:h-auto lg:w-[28rem] lg:border-t-0 lg:border-l lg:shadow-none ${collapsed ? "h-auto" : "h-[45dvh]"}`}
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-1">
        <h2 className="text-sm font-semibold">{t("desmosTitle")}</h2>
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? t("desmosExpand") : t("desmosCollapse")}
            aria-expanded={!collapsed}
            className="size-11 lg:hidden"
            data-exam-desmos-collapse
          >
            {collapsed ? <Icons.chevronUp aria-hidden /> : <Icons.chevronDown aria-hidden />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t("desmosClose")}
            title={t("desmosClose")}
            className="size-11 md:size-8"
          >
            <Icons.close aria-hidden />
          </Button>
        </div>
      </div>
      <iframe
        src={DESMOS_URL}
        title={t("desmosTitle")}
        referrerPolicy="no-referrer"
        className={`w-full flex-1 border-0 ${collapsed ? "max-lg:hidden" : ""}`}
      />
    </aside>
  )
}
