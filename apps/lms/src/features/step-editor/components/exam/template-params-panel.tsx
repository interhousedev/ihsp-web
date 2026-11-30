"use client"

import {
  getLmsExamParamsSchemaQuery,
  type ExamKind,
  type ExamTemplateParam,
  type ExamTemplateParamValue,
} from "@ihsp/api"
import { useLocale, useT } from "@ihsp/i18n"
import { Dropdown, Field, FieldLabel, Input, Switch } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { useId } from "react"

type Params = Record<string, ExamTemplateParamValue>

/** The "Template parameters" panel: controls from the admin exam template's params_schema, bound to template_params. */
export function TemplateParamsPanel({
  kind,
  value,
  onChange,
}: {
  kind: ExamKind
  value: Params
  onChange: (value: Params) => void
}) {
  const t = useT("examBuilder")
  const template = useQuery(getLmsExamParamsSchemaQuery(kind))
  const schema = template.data ?? []
  if (template.isPending) return null
  if (template.isError) {
    return (
      <p role="alert" className="text-muted-foreground text-sm">
        {t("templateLoadFailed")}
      </p>
    )
  }
  if (schema.length === 0) return null
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3" data-template-params>
      <legend className="px-1 text-sm font-medium">{t("templateParams")}</legend>
      <p className="text-muted-foreground text-xs">{t("templateParamsHint")}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {schema.map((param) => (
          <ParamControl
            key={param.name}
            param={param}
            value={value[param.name] ?? param.default}
            onChange={(next) => onChange({ ...value, [param.name]: next })}
          />
        ))}
      </div>
    </fieldset>
  )
}

function ParamControl({
  param,
  value,
  onChange,
}: {
  param: ExamTemplateParam
  value: ExamTemplateParamValue
  onChange: (value: ExamTemplateParamValue) => void
}) {
  const id = useId()
  const locale = useLocale() as keyof ExamTemplateParam["label"]
  const label = param.label[locale] || param.label.en || param.name
  if (param.type === "bool") {
    return (
      <label htmlFor={id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
        {label}
        <Switch id={id} checked={value === true} onCheckedChange={(checked) => onChange(checked)} />
      </label>
    )
  }
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {param.type === "enum" ? (
        <Dropdown
          id={id}
          value={String(value)}
          onValueChange={(next) => onChange(next)}
          className="w-full"
          options={(param.options ?? []).map((option) => ({ value: option, label: option }))}
        />
      ) : (
        <Input
          id={id}
          type={param.type === "number" ? "number" : "text"}
          value={String(value)}
          onChange={(e) => onChange(param.type === "number" ? Number(e.target.value) : e.target.value)}
          className="h-11 md:h-8"
        />
      )}
    </Field>
  )
}
