"use client"

import { getEmbedOriginsQuery } from "@ihsp/api"
import type { FrameGate } from "@ihsp/features-core/rich-text"
import { useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { BUILTIN_ORIGINS } from "../utils/embed-providers"
import { makeFrameGate } from "../utils/frame-gate"

/** The origins a lesson may frame: the built-in providers plus the runtime list (built-ins only while it loads). */
export function useApprovedOrigins(): ReadonlySet<string> {
  const list = useQuery({ ...getEmbedOriginsQuery(), retry: false })
  return useMemo(() => new Set([...BUILTIN_ORIGINS, ...(list.data ?? []).map((item) => item.origin)]), [list.data])
}

/** The frame gate of text blocks for `RichHtml`; `author` adds why a page is only linked. */
export function useFrameGate(author: boolean): FrameGate {
  const t = useT("player")
  const approved = useApprovedOrigins()
  return useMemo(
    () =>
      makeFrameGate(
        approved,
        {
          external: t("embed.external"),
          notApproved: (origin) => t("embed.notApproved", { origin }),
          scratchEditor: t("embed.scratchEditor"),
          openTurbowarp: t("embed.openTurbowarp"),
        },
        author,
      ),
    [approved, author, t],
  )
}
