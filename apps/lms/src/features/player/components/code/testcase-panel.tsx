"use client"

import { useT } from "@ihsp/i18n"
import { Button, Icons, Tabs, TabsContent, TabsList, TabsTrigger } from "@ihsp/ui"
import type { CaseResult, TestCase } from "./custom-cases"

const fieldClass =
  "border-input bg-background w-full rounded-md border p-2 font-mono text-xs focus-visible:ring-2 focus-visible:outline-none"
const outputClass = "bg-muted rounded-md p-2 font-mono text-xs break-words whitespace-pre-wrap"

export type TestcaseTab = "testcase" | "result"

/**
 * LeetCode-style testcases: "Testcase" lists Case 1..N (public examples read-only with their expected output,
 * custom cases editable and deletable, "+" copies the selected case); "Test Result" shows each case's outcome.
 */
export function TestcasePanel({
  cases,
  selected,
  onSelect,
  onAdd,
  onRemove,
  onEdit,
  results,
  tab,
  onTab,
  disabled = false,
}: {
  cases: TestCase[]
  selected: string | null
  onSelect: (id: string) => void
  onAdd: () => void
  onRemove: (id: string) => void
  onEdit: (id: string, input: string) => void
  results: CaseResult[] | null
  tab: TestcaseTab
  onTab: (tab: TestcaseTab) => void
  disabled?: boolean
}) {
  const t = useT("codeRunner")
  const current = cases.find((entry) => entry.id === selected) ?? cases[0] ?? null
  const currentResult = results?.find((entry) => entry.id === current?.id) ?? null
  const passed = results?.filter((entry) => entry.status === "passed").length ?? 0
  const checked = results?.filter((entry) => entry.expected !== null).length ?? 0

  const caseTabs = (withStatus: boolean) => (
    <div className="flex items-center gap-1 overflow-x-auto pb-1" role="tablist" data-code-case-tabs>
      {cases.map((entry, index) => {
        const result = withStatus ? results?.find((found) => found.id === entry.id) : undefined
        const active = entry.id === current?.id
        return (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(entry.id)}
            className={`flex min-h-11 shrink-0 items-center gap-1 rounded-md px-3 text-xs font-medium whitespace-nowrap md:min-h-8 ${
              active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60"
            }`}
            data-code-case={entry.id}
            data-custom={entry.custom}
            data-status={result?.status}
          >
            {result ? (
              <span
                aria-hidden
                className={`size-2 rounded-full ${
                  result.status === "passed"
                    ? "bg-success"
                    : result.status === "ran"
                      ? "bg-muted-foreground"
                      : "bg-destructive"
                }`}
              />
            ) : null}
            {t("caseN", { n: index + 1 })}
          </button>
        )
      })}
      {withStatus ? null : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onAdd}
          disabled={disabled}
          aria-label={t("addCase")}
          className="size-11 shrink-0 md:size-8"
          data-code-action="add-case"
        >
          <Icons.add aria-hidden />
        </Button>
      )}
    </div>
  )

  return (
    <Tabs value={tab} onValueChange={(value) => onTab(value as TestcaseTab)} className="gap-2" data-code-testcases>
      <div className="overflow-x-auto">
        <TabsList>
          <TabsTrigger value="testcase" className="min-h-11 md:min-h-8" data-code-tab="testcase">
            {t("testcase")}
          </TabsTrigger>
          <TabsTrigger value="result" className="min-h-11 md:min-h-8" data-code-tab="result">
            {t("testResult")}
            {results && checked > 0 ? (
              <span className="ms-1 tabular-nums opacity-80">
                {passed}/{checked}
              </span>
            ) : null}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="testcase" className="flex flex-col gap-2">
        {caseTabs(false)}
        {current ? (
          <div className="flex flex-col gap-2" data-code-case-body={current.id}>
            <label className="flex flex-col gap-1 text-xs font-medium">
              {t("caseInput")}
              <textarea
                value={current.input}
                readOnly={!current.custom}
                onChange={(event) => onEdit(current.id, event.target.value)}
                rows={3}
                spellCheck={false}
                className={fieldClass}
                data-code-case-input
              />
            </label>
            {current.expected !== null ? (
              <div className="flex flex-col gap-1 text-xs font-medium">
                {t("expectedOutput")}
                <pre className={outputClass} data-code-case-expected>
                  {current.expected}
                </pre>
              </div>
            ) : null}
            {current.custom ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => onRemove(current.id)}
                disabled={disabled}
                className="min-h-11 self-start md:min-h-8"
                data-code-action="remove-case"
              >
                <Icons.trash aria-hidden />
                {t("removeCase")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </TabsContent>
      <TabsContent value="result" className="flex flex-col gap-2">
        {results === null ? (
          <p className="text-muted-foreground text-sm">{t("noCaseResults")}</p>
        ) : (
          <>
            {caseTabs(true)}
            {currentResult ? <CaseResultView result={currentResult} /> : null}
          </>
        )}
      </TabsContent>
    </Tabs>
  )
}

/** One case's outcome: pass/fail with expected vs actual for a public case, the output alone for a custom one. */
export function CaseResultView({ result }: { result: CaseResult }) {
  const t = useT("codeRunner")
  const label =
    result.status === "passed"
      ? t("passed")
      : result.status === "failed"
        ? t("failed")
        : result.status === "ran"
          ? t("output")
          : t("caseError")
  return (
    <div className="flex flex-col gap-2 text-xs" data-code-case-result={result.id} data-status={result.status}>
      <p
        className={`text-sm font-medium ${
          result.status === "passed" ? "text-success" : result.status === "ran" ? "" : "text-destructive"
        }`}
      >
        {label}
      </p>
      <div className="flex flex-col gap-1 font-medium">
        {t("caseInput")}
        <pre className={outputClass}>{result.input}</pre>
      </div>
      <div className="flex flex-col gap-1 font-medium">
        {t("actualOutput")}
        <pre className={outputClass} data-code-case-actual>
          {result.actual}
        </pre>
      </div>
      {result.expected !== null ? (
        <div className="flex flex-col gap-1 font-medium">
          {t("expectedOutput")}
          <pre className={outputClass} data-code-case-expected>
            {result.expected}
          </pre>
        </div>
      ) : null}
      {result.error ? (
        <pre className={`${outputClass} text-destructive`} data-code-case-error>
          {result.error === "runtimeMissing" || result.error === "timedOut" || result.error === "stopped"
            ? t(result.error)
            : result.error}
        </pre>
      ) : null}
    </div>
  )
}
