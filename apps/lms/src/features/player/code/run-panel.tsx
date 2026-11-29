"use client"

import type { LearningGrade } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Badge, Icons, Spinner, Tabs, TabsContent, TabsList, TabsTrigger } from "@ihsp/ui"
import { runMessageKey } from "../utils/code-runner"
import type { RunState } from "./use-code-runner"

export type PanelTest = { id: string; name: string; hidden: boolean; code: string }

type Row = {
  id: string
  name: string
  hidden: boolean
  code: string
  status: "not-run" | "passed" | "failed"
  detail: string
}

/**
 * The output console (stdout, stderr, errors) and the per-test results of the last run or of the server's grade.
 * A hidden test shows only its name and pass/fail: never its code, stdout or message.
 */
export function RunPanel({
  state,
  tests,
  grade = null,
  pilot = false,
}: {
  state: RunState
  tests: PanelTest[]
  grade?: LearningGrade | null
  /** The runtime is a pilot: a hint says it may not work in every browser. */
  pilot?: boolean
}) {
  const t = useT("codeRunner")
  const result = state.result
  const messageKey = result ? runMessageKey(result) : null

  const rows: Row[] = grade
    ? grade.results.map((found, index) => {
        const known = tests.find((test) => test.id === found.test_id)
        const hidden = found.hidden || (known?.hidden ?? false)
        return {
          id: found.test_id,
          name: hidden ? t("hiddenResult", { n: index + 1 }) : (known?.name ?? ""),
          hidden,
          code: hidden ? "" : (known?.code ?? ""),
          status: found.passed ? "passed" : "failed",
          detail: hidden ? "" : [found.error, found.stdout].filter(Boolean).join("\n"),
        }
      })
    : tests.map((test) => {
        const found = result?.tests.find((entry) => entry.id === test.id)
        return {
          id: test.id,
          name: test.name,
          hidden: test.hidden,
          code: test.hidden ? "" : test.code,
          status: !found ? "not-run" : found.passed ? "passed" : "failed",
          detail: !found || found.passed || test.hidden ? "" : (found.message ?? ""),
        }
      })
  const ran = grade !== null || result !== null
  const passedCount = rows.filter((row) => row.status === "passed").length

  return (
    <Tabs defaultValue="output" className="gap-2">
      <TabsList>
        <TabsTrigger value="output" className="min-h-11 md:min-h-8" data-code-tab="output">
          {t("output")}
        </TabsTrigger>
        <TabsTrigger value="tests" className="min-h-11 md:min-h-8" disabled={rows.length === 0} data-code-tab="tests">
          {t("tests")}
          {ran && rows.length > 0 ? (
            <span className="ms-1 tabular-nums opacity-80">
              {passedCount}/{rows.length}
            </span>
          ) : null}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="output">
        <div
          role="log"
          aria-live="polite"
          aria-label={t("output")}
          className="bg-muted max-h-72 min-h-20 overflow-auto rounded-md p-3 font-mono text-xs break-words whitespace-pre-wrap"
          data-code-output
        >
          {state.phase === "loading" ? <p className="text-muted-foreground">{t("loading")}</p> : null}
          {state.phase === "running" ? <p className="text-muted-foreground">{t("running")}</p> : null}
          {state.stdout ? <span>{state.stdout}</span> : null}
          {state.stderr ? <span className="text-warning">{state.stderr}</span> : null}
          {result?.error ? <span className="text-destructive block">{result.error}</span> : null}
          {messageKey ? (
            <p className="text-destructive font-sans font-medium" data-run-message={messageKey}>
              {t(messageKey)}
            </p>
          ) : null}
          {pilot && messageKey !== "runtimeMissing" ? (
            <p className="text-muted-foreground font-sans" data-pilot-hint>
              {t("pilotHint")}
            </p>
          ) : null}
          {state.truncated ? <p className="text-muted-foreground font-sans">{t("truncated")}</p> : null}
          {state.phase === "idle" && state.warm === "loading" ? (
            <p className="text-muted-foreground flex items-center gap-2 font-sans" role="status" data-warming>
              <Spinner aria-hidden />
              {t("warming")}
            </p>
          ) : null}
          {state.phase === "idle" ? <p className="text-muted-foreground font-sans">{t("idle")}</p> : null}
          {state.phase === "done" && !state.stdout && !state.stderr && !result?.error && !messageKey ? (
            <p className="text-muted-foreground font-sans">{t("noOutput")}</p>
          ) : null}
        </div>
      </TabsContent>
      <TabsContent value="tests">
        <ul className="flex flex-col gap-2" data-code-tests>
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-md border p-2 text-sm"
              data-test-id={row.id}
              data-status={row.status}
              data-hidden={row.hidden}
            >
              <div className="flex flex-wrap items-center gap-2">
                {row.status === "not-run" ? (
                  <Icons.circle aria-hidden className="text-muted-foreground size-4" />
                ) : row.status === "passed" ? (
                  <Icons.circleCheck aria-hidden className="text-success size-4" />
                ) : (
                  <Icons.circleX aria-hidden className="text-destructive size-4" />
                )}
                <span className="font-medium">{row.name || t("unnamedTest")}</span>
                <span className="sr-only">
                  {row.status === "not-run" ? t("notRun") : row.status === "passed" ? t("passed") : t("failed")}
                </span>
                {row.hidden ? <Badge variant="secondary">{t("hiddenTest")}</Badge> : null}
              </div>
              {row.code ? (
                <pre className="text-muted-foreground mt-1 overflow-x-auto font-mono text-xs">{row.code}</pre>
              ) : null}
              {row.detail ? (
                <pre className="text-destructive mt-1 overflow-x-auto font-mono text-xs whitespace-pre-wrap">
                  {row.detail}
                </pre>
              ) : null}
            </li>
          ))}
        </ul>
      </TabsContent>
    </Tabs>
  )
}
