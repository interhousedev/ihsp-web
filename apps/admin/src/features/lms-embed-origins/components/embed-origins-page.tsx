"use client"

import { embedOriginKeys, getEmbedOriginsQuery, putEmbedOrigins, type EmbedOrigin } from "@ihsp/api"
import { QueryState } from "@ihsp/features-core"
import { useT } from "@ihsp/i18n"
import { Badge, Button, Card, CardContent, Input, Label, PageContainer } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { useId, useState } from "react"
import { useAdminMutation } from "../../shared/hooks/use-admin-mutation"

/** The sites lesson authors may embed in frames: built-in providers (read-only) plus the ones an admin approves. */
export function EmbedOriginsPage() {
  const t = useT("lmsEmbedOrigins")
  const ids = { origin: useId(), label: useId() }
  const list = useQuery(getEmbedOriginsQuery())
  const [origin, setOrigin] = useState("")
  const [label, setLabel] = useState("")
  const save = useAdminMutation({
    mutationFn: (items: EmbedOrigin[]) =>
      putEmbedOrigins({ origins: items.filter((i) => !i.builtin).map((i) => ({ origin: i.origin, label: i.label })) }),
    invalidate: [embedOriginKeys.list()],
    success: t("saved"),
    onSuccess: () => {
      setOrigin("")
      setLabel("")
    },
  })

  return (
    <PageContainer title={t("title")}>
      <p className="text-muted-foreground max-w-3xl text-sm">{t("description")}</p>
      <QueryState query={list} rows={4}>
        {(items) => (
          <>
            <Card>
              <CardContent>
                <form
                  className="grid gap-4 md:grid-cols-[2fr_1fr_auto] md:items-end"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (origin.trim() !== "")
                      save.mutate([...items, { origin: origin.trim(), label: label.trim(), builtin: false }])
                  }}
                >
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={ids.origin}>{t("origin")}</Label>
                    <Input
                      id={ids.origin}
                      value={origin}
                      inputMode="url"
                      placeholder="https://example.org"
                      maxLength={300}
                      className="min-h-11 md:min-h-8"
                      onChange={(e) => setOrigin(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={ids.label}>{t("label")}</Label>
                    <Input
                      id={ids.label}
                      value={label}
                      maxLength={80}
                      className="min-h-11 md:min-h-8"
                      onChange={(e) => setLabel(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="min-h-11 md:min-h-8"
                    disabled={save.isPending || origin.trim() === ""}
                  >
                    {t("add")}
                  </Button>
                </form>
              </CardContent>
            </Card>
            <ul className="flex flex-col divide-y rounded-lg border" data-embed-origins>
              {items.map((item) => (
                <li key={item.origin} className="flex flex-wrap items-center gap-2 p-3">
                  <span className="min-w-0 flex-1 text-sm break-all">
                    <span className="font-medium">{item.origin}</span>
                    {item.label ? <span className="text-muted-foreground"> · {item.label}</span> : null}
                  </span>
                  {item.builtin ? (
                    <Badge variant="outline">{t("builtin")}</Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 md:min-h-8"
                      disabled={save.isPending}
                      onClick={() => save.mutate(items.filter((i) => i.origin !== item.origin))}
                    >
                      {t("remove")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </QueryState>
    </PageContainer>
  )
}
