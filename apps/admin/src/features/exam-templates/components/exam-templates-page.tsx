"use client"

import {
  deleteLmsExamTemplate,
  getLmsExamTemplateQuery,
  isApiError,
  lmsExamTemplateKey,
  postLmsExamTemplatePreview,
  putLmsExamTemplate,
  type ExamKind,
  type ExamTemplateBody,
  type ExamTemplateParam,
  type ExamTemplateParamType,
  type ExamTemplateParamValue,
  type ExamTemplateVariant,
} from "@ihsp/api"
import { QueryState } from "@ihsp/features-core"
import { useErrorMessage, useLocale, useT } from "@ihsp/i18n"
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dropdown,
  Icons,
  Input,
  Label,
  PageContainer,
  Textarea,
} from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { useAdminMutation } from "../../shared/hooks/use-admin-mutation"

const KINDS: readonly ExamKind[] = ["sat", "ap", "custom"]
const DEVICES: readonly ExamTemplateVariant[] = ["desktop", "mobile"]
const TYPES: readonly ExamTemplateParamType[] = ["bool", "string", "number", "enum"]
const DEVICE_WIDTH: Record<ExamTemplateVariant, string> = { desktop: "100%", mobile: "375px" }

/** A failed save or preview: the translated error plus the template line of a Jinja error (422). */
function useTemplateError() {
  const t = useT("examTemplates")
  const errorMessage = useErrorMessage()
  return (error: unknown): string => {
    if (!isApiError(error)) return errorMessage(error)
    const line = error.params.line
    const detail =
      error.type === "lms/exam-template-invalid" && typeof error.params.detail === "string"
        ? error.params.detail
        : errorMessage(error)
    return typeof line === "number" ? `${t("line", { line })}: ${detail}` : detail
  }
}

/** Admin: the Jinja page that renders exam questions per exam kind and device, with its parameter schema. */
export function ExamTemplatesPage() {
  const t = useT("examTemplates")
  const [kind, setKind] = useState<ExamKind>("sat")
  const [device, setDevice] = useState<ExamTemplateVariant>("desktop")
  const query = useQuery(getLmsExamTemplateQuery(kind, device))
  return (
    <PageContainer title={t("title")}>
      <p className="text-muted-foreground max-w-3xl text-sm">{t("description")}</p>
      <div className="flex flex-wrap gap-4">
        <Toggle label={t("kind")} options={KINDS} value={kind} onChange={setKind} text={(k) => t(`kinds.${k}`)} />
        <Toggle
          label={t("device")}
          options={DEVICES}
          value={device}
          onChange={setDevice}
          text={(d) => t(`devices.${d}`)}
        />
      </div>
      {query.isError && isApiError(query.error) && query.error.status === 404 ? (
        // no stored and no built-in template (custom): start from an empty one
        <TemplateEditor
          key={`${kind}:${device}`}
          kind={kind}
          device={device}
          template={{ source: "", params_schema: [] }}
        />
      ) : (
        <QueryState query={query} rows={6}>
          {(template) => <TemplateEditor key={`${kind}:${device}`} kind={kind} device={device} template={template} />}
        </QueryState>
      )}
    </PageContainer>
  )
}

function Toggle<T extends string>({
  label,
  options,
  value,
  onChange,
  text,
}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  text: (value: T) => string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant={option === value ? "default" : "outline"}
            aria-pressed={option === value}
            className="min-h-11 md:min-h-9"
            onClick={() => onChange(option)}
          >
            {text(option)}
          </Button>
        ))}
      </div>
    </div>
  )
}

function TemplateEditor({
  kind,
  device,
  template,
}: {
  kind: ExamKind
  device: ExamTemplateVariant
  template: ExamTemplateBody
}) {
  const t = useT("examTemplates")
  const describe = useTemplateError()
  const locale = useLocale()
  const [source, setSource] = useState(template.source)
  const [schema, setSchema] = useState<ExamTemplateParam[]>(template.params_schema)
  const [error, setError] = useState<string | null>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [width, setWidth] = useState<ExamTemplateVariant>(device)
  const invalidate = [lmsExamTemplateKey(kind, device)]
  const body = { source, params_schema: schema }
  const save = useAdminMutation({
    mutationFn: () => putLmsExamTemplate(kind, device, body),
    invalidate,
    success: t("saved"),
    inlineError: true,
    onSuccess: () => setError(null),
  })
  const remove = useAdminMutation({
    mutationFn: () => deleteLmsExamTemplate(kind, device),
    invalidate,
    success: t("deleted"),
    inlineError: true,
    onSuccess: () => setError(null),
  })
  const preview = useAdminMutation({
    mutationFn: () =>
      postLmsExamTemplatePreview(kind, device, {
        ...body,
        params: Object.fromEntries(schema.map((p) => [p.name, p.default])),
        question_type: "single",
        with_passage: false,
        lang: locale as "uz" | "ru" | "en",
      }),
    inlineError: true,
    onSuccess: (result) => {
      setHtml(result.html)
      setError(null)
    },
  })
  const fail = (caught: unknown) => setError(describe(caught))
  const setParam = (index: number, param: ExamTemplateParam) =>
    setSchema((items) => items.map((item, i) => (i === index ? param : item)))

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("source")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Textarea
            aria-label={t("source")}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            rows={20}
            spellCheck={false}
            className="font-mono text-xs"
          />
          <ParamsSchemaEditor schema={schema} onChange={setSchema} onParam={setParam} />
          {error ? (
            <p role="alert" className="text-destructive font-mono text-sm whitespace-pre-wrap">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-h-11 md:min-h-9"
              disabled={save.isPending}
              onClick={() => save.mutate(undefined, { onError: fail })}
            >
              {t("save")}
            </Button>
            <Button
              variant="outline"
              className="min-h-11 md:min-h-9"
              disabled={preview.isPending}
              onClick={() => preview.mutate(undefined, { onError: fail })}
            >
              <Icons.eye aria-hidden />
              {t("preview")}
            </Button>
            <Button
              variant="destructive"
              className="min-h-11 md:min-h-9"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(t("deleteConfirm"))) remove.mutate(undefined, { onError: fail })
              }}
            >
              {t("delete")}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>{t("preview")}</CardTitle>
          <Toggle
            label={t("previewWidth")}
            options={DEVICES}
            value={width}
            onChange={setWidth}
            text={(d) => t(`devices.${d}`)}
          />
        </CardHeader>
        <CardContent>
          {html === null ? (
            <p className="text-muted-foreground text-sm">{t("previewEmpty")}</p>
          ) : (
            <div className="bg-muted flex justify-center overflow-auto rounded p-2">
              <iframe
                title={t("preview")}
                sandbox="allow-scripts"
                srcDoc={html}
                className="bg-background h-[70vh] max-w-full rounded border"
                style={{ width: DEVICE_WIDTH[width] }}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function ParamsSchemaEditor({
  schema,
  onChange,
  onParam,
}: {
  schema: ExamTemplateParam[]
  onChange: (schema: ExamTemplateParam[]) => void
  onParam: (index: number, param: ExamTemplateParam) => void
}) {
  const t = useT("examTemplates")
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">{t("params")}</legend>
      {schema.length === 0 ? <p className="text-muted-foreground text-sm">{t("paramsEmpty")}</p> : null}
      <ol className="flex flex-col gap-3">
        {schema.map((param, index) => (
          <li key={index} className="grid gap-2 rounded border p-2 sm:grid-cols-2 lg:grid-cols-4" data-param-row>
            <Labelled label={t("paramName")}>
              <Input
                value={param.name}
                onChange={(e) => onParam(index, { ...param, name: e.target.value })}
                className="h-11 font-mono md:h-9"
              />
            </Labelled>
            <Labelled label={t("paramType")}>
              <Dropdown
                value={param.type}
                onValueChange={(value) => {
                  const type = TYPES.find((item) => item === value)
                  if (type) onParam(index, { ...param, type, default: defaultOf(type, param.options) })
                }}
                className="w-full"
                options={TYPES.map((type) => ({ value: type, label: t(`types.${type}`) }))}
              />
            </Labelled>
            <Labelled label={t("paramDefault")}>
              {param.type === "bool" ? (
                <Dropdown
                  value={String(param.default === true)}
                  onValueChange={(value) => onParam(index, { ...param, default: value === "true" })}
                  className="w-full"
                  options={[
                    { value: "true", label: t("yes") },
                    { value: "false", label: t("no") },
                  ]}
                />
              ) : (
                <Input
                  type={param.type === "number" ? "number" : "text"}
                  value={String(param.default)}
                  onChange={(e) =>
                    onParam(index, {
                      ...param,
                      default: param.type === "number" ? Number(e.target.value) : e.target.value,
                    })
                  }
                  className="h-11 md:h-9"
                />
              )}
            </Labelled>
            <Labelled label={t("paramOptions")}>
              <Input
                disabled={param.type !== "enum"}
                placeholder={t("paramOptionsHint")}
                value={(param.options ?? []).join(", ")}
                onChange={(e) =>
                  onParam(index, {
                    ...param,
                    options: e.target.value
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean),
                  })
                }
                className="h-11 md:h-9"
              />
            </Labelled>
            {(["en", "ru", "uz"] as const).map((lang) => (
              <Labelled key={lang} label={t("paramLabel", { lang: lang.toUpperCase() })}>
                <Input
                  value={param.label[lang]}
                  onChange={(e) => onParam(index, { ...param, label: { ...param.label, [lang]: e.target.value } })}
                  className="h-11 md:h-9"
                />
              </Labelled>
            ))}
            <div className="flex items-end">
              <Button
                type="button"
                variant="ghost"
                aria-label={t("removeParam", { name: param.name || index + 1 })}
                className="size-11 md:size-9"
                onClick={() => onChange(schema.filter((_, i) => i !== index))}
              >
                <Icons.trash aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-fit md:min-h-9"
        onClick={() =>
          onChange([
            ...schema,
            { name: "", type: "bool", default: false, options: null, label: { en: "", ru: "", uz: "" } },
          ])
        }
      >
        <Icons.add aria-hidden />
        {t("addParam")}
      </Button>
    </fieldset>
  )
}

function defaultOf(type: ExamTemplateParamType, options?: string[] | null): ExamTemplateParamValue {
  if (type === "bool") return false
  if (type === "number") return 0
  if (type === "enum") return options?.[0] ?? ""
  return ""
}

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Label className="flex flex-col items-stretch gap-1 text-xs">
      {label}
      {children}
    </Label>
  )
}
