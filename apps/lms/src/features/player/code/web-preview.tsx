"use client"

import { useT } from "@ihsp/i18n"
import { Button } from "@ihsp/ui"
import { useMemo, useState } from "react"

export interface WebFiles {
  html: string
  css: string
  js: string
}

/** The js file is inlined last so it sees the parsed document; a closing script tag in it is escaped. */
export function buildSrcDoc({ html, css, js }: WebFiles) {
  const safeJs = js.replace(/<\/script/gi, "<\\/script")
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}<script>${safeJs}</script></body></html>`
}

export function WebPreview({ files }: { files: WebFiles }) {
  const t = useT("player")
  const [nonce, setNonce] = useState(0)
  const srcDoc = useMemo(() => buildSrcDoc(files), [files.html, files.css, files.js, nonce])

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={() => setNonce((n) => n + 1)}>
          {t("code.web.refresh")}
        </Button>
      </div>
      <iframe
        key={nonce}
        title={t("code.web.title")}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        className="h-80 w-full rounded-card border bg-white"
      />
    </div>
  )
}
