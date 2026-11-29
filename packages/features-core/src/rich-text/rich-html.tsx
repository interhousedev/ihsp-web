"use client"

import { MATH_OPTIONS, cn, useKatex } from "@ihsp/ui"
import { useEffect, useMemo, useRef } from "react"
import { gateFrames, type FrameGate } from "./frames"

/** The typography of text blocks (the same look the Markdown renderer gave them), for the reader and the editor. */
export const RICH_HTML_CLASSES = cn(
  "text-sm break-words",
  "[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2:first-child]:mt-0",
  "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-semibold [&_h3:first-child]:mt-0",
  "[&_h4]:mt-3 [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-semibold [&_h4:first-child]:mt-0",
  "[&_p]:my-2 [&_p]:leading-relaxed [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:ps-6 [&_li]:my-0.5",
  "[&_blockquote]:border-border [&_blockquote]:text-muted-foreground [&_blockquote]:my-2 [&_blockquote]:border-s-4 [&_blockquote]:ps-3",
  "[&_hr]:border-border [&_hr]:my-4",
  "[&_a]:text-primary [&_a]:break-words [&_a]:underline [&_a]:underline-offset-2",
  "[&_u]:underline [&_u]:underline-offset-2",
  "[&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em]",
  "[&_pre]:bg-muted [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-md",
  "[&_table]:my-2 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:border-border [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-start [&_th]:font-medium",
  "[&_td]:border-border [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_td]:align-top",
  "[&_span.math-display]:my-2 [&_span.math-display]:block [&_span.math-display]:overflow-x-auto",
  "[&_.ihsp-embed]:bg-muted [&_.ihsp-embed]:my-3 [&_.ihsp-embed]:w-full [&_.ihsp-embed]:overflow-hidden [&_.ihsp-embed]:rounded-lg [&_.ihsp-embed]:border",
  "[&_.ihsp-embed-frame]:block [&_.ihsp-embed-frame]:size-full [&_.ihsp-embed-frame]:border-0",
  "[&_.ihsp-embed-link]:my-3 [&_.ihsp-embed-link]:flex [&_.ihsp-embed-link]:flex-col [&_.ihsp-embed-link]:gap-1 [&_.ihsp-embed-link]:rounded-lg [&_.ihsp-embed-link]:border [&_.ihsp-embed-link]:p-3",
  "[&_.ihsp-embed-link_a]:inline-flex [&_.ihsp-embed-link_a]:min-h-11 [&_.ihsp-embed-link_a]:items-center [&_.ihsp-embed-link_a]:break-all md:[&_.ihsp-embed-link_a]:min-h-8",
  "[&_.ihsp-embed-link-label]:!m-0 [&_.ihsp-embed-link-label]:font-medium [&_.ihsp-embed-link-note]:!m-0 [&_.ihsp-embed-link-note]:text-muted-foreground [&_.ihsp-embed-link-note]:text-xs",
)

/**
 * The HTML of a text block. The server sanitizes it on every save (a small tag allowlist, links forced to open in a new
 * tab), so it goes into the DOM as is; `span.math-inline` / `span.math-display` hold TeX that KaTeX renders in place.
 * Images uploaded to the files module are stored as `/files/<id>`; the server signs them in every view it returns.
 * Each `<iframe>` passes `frameGate` before the HTML is injected (see `gateFrames`); without a gate it is a link card.
 * Pass a stable `frameGate` (memoized): a new one re-parses the HTML.
 */
export function RichHtml({ html, className, frameGate }: { html: string; className?: string; frameGate?: FrameGate }) {
  const root = useRef<HTMLDivElement>(null)
  const gated = useMemo(() => gateFrames(html, frameGate), [html, frameGate])
  const katex = useKatex()

  useEffect(() => {
    for (const link of root.current?.querySelectorAll("a[href]") ?? []) {
      link.setAttribute("target", "_blank")
      link.setAttribute("rel", "noopener noreferrer nofollow")
    }
  }, [gated])

  useEffect(() => {
    const element = root.current
    if (!element || !katex) return
    for (const span of element.querySelectorAll<HTMLElement>("span.math-inline, span.math-display")) {
      const source = span.dataset.tex ?? span.textContent ?? ""
      span.dataset.tex = source
      try {
        katex.render(source, span, { ...MATH_OPTIONS, displayMode: span.classList.contains("math-display") })
      } catch {
        span.textContent = source
      }
    }
  }, [gated, katex])

  return <div ref={root} className={cn(RICH_HTML_CLASSES, className)} dangerouslySetInnerHTML={{ __html: gated }} />
}
