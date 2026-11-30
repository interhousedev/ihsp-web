"use client"

import { QueryState } from "@ihsp/features-core"
import { useT } from "@ihsp/i18n"
import { Badge, Button, Card, CardContent, Input, Label, PageContainer } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { useAdminMutation } from "../../shared/hooks/use-admin-mutation"
import {
  activateRuntime,
  getRuntimesQuery,
  isBusy,
  retryRuntime,
  runtimeKeys,
  saveRuntime,
  type RuntimeAsset,
  type RuntimeBody,
  type RuntimeSuggestion,
} from "../api"

const EMPTY: RuntimeBody = { runtime: "", version: "", source_url: "", entry: "" }

const mb = (n: number) => `${(n / 1_048_576).toFixed(1)} MB`

const STATUS_VARIANT = { pending: "outline", downloading: "info", ready: "success", failed: "destructive" } as const

/** Runtime files (Pyodide, WebR, clang wasm) that the admin loads from a URL into storage; learners get them same-origin. */
export function RuntimesPage() {
  const t = useT("lmsRuntimes")
  const list = useQuery({
    ...getRuntimesQuery(),
    refetchInterval: (query) => (query.state.data?.items.some(isBusy) ? 3000 : false),
  })
  const [draft, setDraft] = useState<RuntimeBody>(EMPTY)
  const invalidate = [runtimeKeys.list()]
  const save = useAdminMutation({
    mutationFn: () => saveRuntime(draft),
    invalidate,
    success: t("saved"),
    onSuccess: () => setDraft(EMPTY),
  })
  const retry = useAdminMutation({ mutationFn: retryRuntime, invalidate, success: t("retried") })
  const activate = useAdminMutation({ mutationFn: activateRuntime, invalidate, success: t("activated") })
  const set = (key: keyof RuntimeBody) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }))
  const valid = Object.values(draft).every((v) => v.trim() !== "")

  return (
    <PageContainer title={t("title")}>
      <p className="text-muted-foreground max-w-3xl text-sm">{t("description")}</p>
      <QueryState query={list} rows={4}>
        {({ items, suggestions, runtimes }) => (
          <>
            <Card>
              <CardContent>
                <form
                  className="grid gap-4 md:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (valid) save.mutate()
                  }}
                >
                  {suggestions.length > 0 ? (
                    <div className="flex flex-col gap-2 md:col-span-2">
                      <span className="text-sm font-medium">{t("suggested")}</span>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.map((s: RuntimeSuggestion) => (
                          <Button
                            key={`${s.runtime}-${s.version}`}
                            type="button"
                            variant="outline"
                            className="min-h-11"
                            title={s.note}
                            onClick={() =>
                              setDraft({
                                runtime: s.runtime,
                                version: s.version,
                                source_url: s.source_url,
                                entry: s.entry,
                              })
                            }
                          >
                            {t("useSuggested", { runtime: s.runtime, version: s.version })}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="rt-runtime">{t("form.runtime")}</Label>
                    <Input
                      id="rt-runtime"
                      list="rt-runtimes"
                      value={draft.runtime}
                      onChange={set("runtime")}
                      maxLength={32}
                      className="min-h-11"
                    />
                    <datalist id="rt-runtimes">
                      {runtimes.map((r) => (
                        <option key={r} value={r} />
                      ))}
                    </datalist>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="rt-version">{t("form.version")}</Label>
                    <Input
                      id="rt-version"
                      value={draft.version}
                      onChange={set("version")}
                      maxLength={64}
                      className="min-h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <Label htmlFor="rt-url">{t("form.sourceUrl")}</Label>
                    <Input
                      id="rt-url"
                      type="url"
                      inputMode="url"
                      value={draft.source_url}
                      onChange={set("source_url")}
                      maxLength={2000}
                      className="min-h-11"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <Label htmlFor="rt-entry">{t("form.entry")}</Label>
                    <Input
                      id="rt-entry"
                      value={draft.entry}
                      onChange={set("entry")}
                      maxLength={512}
                      className="min-h-11"
                    />
                    <p className="text-muted-foreground text-xs">{t("form.entryHint")}</p>
                  </div>
                  <div className="md:col-span-2">
                    <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={!valid || save.isPending}>
                      {t("form.submit")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
            {items.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("empty")}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {items.map((item) => (
                  <RuntimeRow
                    key={item.id}
                    item={item}
                    busy={retry.isPending || activate.isPending}
                    onRetry={() => retry.mutate(item.id)}
                    onActivate={() => activate.mutate(item.id)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </QueryState>
    </PageContainer>
  )
}

function RuntimeRow({
  item,
  busy,
  onRetry,
  onActivate,
}: {
  item: RuntimeAsset
  busy: boolean
  onRetry: () => void
  onActivate: () => void
}) {
  const t = useT("lmsRuntimes")
  const percent =
    item.bytes_total && item.bytes_total > 0
      ? Math.min(100, Math.round((item.bytes_done / item.bytes_total) * 100))
      : null
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">
                {item.runtime} {item.version}
              </span>
              <Badge variant={STATUS_VARIANT[item.status]}>{t(`status.${item.status}`)}</Badge>
              {item.active ? <Badge variant="success">{t("active")}</Badge> : null}
            </div>
            <span className="text-muted-foreground truncate text-xs">{item.source_url}</span>
            {isBusy(item) ? (
              <span className="text-sm" role="status">
                {percent === null ? mb(item.bytes_done) : t("progress", { percent })}
              </span>
            ) : null}
            {item.status === "ready" ? (
              <span className="text-muted-foreground text-sm">
                {t("meta", {
                  size: mb(item.size ?? 0),
                  files: item.file_count,
                  sha: (item.sha256 ?? "").slice(0, 8),
                })}
              </span>
            ) : null}
            {item.error ? <span className="text-destructive text-sm">{item.error}</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.status === "failed" ? (
              <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onRetry}>
                {t("retry")}
              </Button>
            ) : null}
            {item.status === "ready" && !item.active ? (
              <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onActivate}>
                {t("activate")}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </li>
  )
}
