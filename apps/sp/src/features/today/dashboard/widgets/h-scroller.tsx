"use client"

import { useT } from "@ihsp/i18n"
import { Icons } from "@ihsp/ui"
import { useRef, type ReactNode } from "react"

/** A row that scrolls sideways with snap (touch and trackpad) and has prev/next buttons from the `md` breakpoint. */
export function HScroller({ children, label }: { children: ReactNode; label: string }) {
  const t = useT("today.dashboard")
  const ref = useRef<HTMLUListElement>(null)
  const step = (dir: 1 | -1) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" })
  }
  return (
    <div className="relative min-w-0">
      <ul
        ref={ref}
        aria-label={label}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      <button
        type="button"
        aria-label={t("scrollPrev")}
        onClick={() => step(-1)}
        className="bg-background/90 absolute top-1/2 left-0 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border shadow md:flex"
      >
        <Icons.chevronLeft aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label={t("scrollNext")}
        onClick={() => step(1)}
        className="bg-background/90 absolute top-1/2 right-0 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border shadow md:flex"
      >
        <Icons.chevronRight aria-hidden className="size-4" />
      </button>
    </div>
  )
}
