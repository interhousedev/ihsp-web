"use client"

import {
  getLmsBlockVariantsQuery,
  getLmsCourseSettingsQuery,
  getLmsTranslationsQuery,
  lmsTranslationsKey,
  postLmsTranslationsAiDraft,
  postLmsTranslationsReview,
  putLmsTranslations,
  type TranslationFieldView,
  type TranslationLang,
  type TranslationsView,
} from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Badge, Button, Textarea, cn } from "@ihsp/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import {
  fieldKey,
  fieldsSignature,
  filterFields,
  mergeTouched,
  pendingCount,
  type FieldFilter,
} from "../utils/translation-fields"
import { BlockVariantEditor } from "./block-variant-editor"

const FILTERS: FieldFilter[] = ["all", "missing", "stale"]
/** Polls without any change after which an AI draft counts as finished. */
const QUIET_POLLS = 3
const MAX_POLLS = 90

/**
 * Side-by-side source and translation of every text of a step (or the whole course), in one target language: a stale
 * badge when the source changed after the translation, an AI draft for the missing and stale fields, review and
 * edit-and-save (a human edit counts as reviewed). On a step, each block can also be translated as a whole; the fields
 * of a block with such a variant are hidden (learners see the variant).
 */
export function TranslationPanel({
  courseId,
  stepId,
  lang,
  canEdit,
  pollMs = 2000,
}: {
  courseId: string
  stepId?: string | null
  lang: TranslationLang
  canEdit: boolean
  /** How often the fields are read while an AI draft is running. */
  pollMs?: number
}) {
  const t = useT("translations")
  const tBlocks = useT("blockVariants")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const key = lmsTranslationsKey(courseId, lang, stepId)
  const [filter, setFilter] = useState<FieldFilter>("all")
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [drafting, setDrafting] = useState(false)
  const [draftNotice, setDraftNotice] = useState<"done" | "failed" | null>(null)

  const view = useQuery({
    ...getLmsTranslationsQuery(courseId, lang, stepId),
    refetchInterval: drafting ? pollMs : false,
  })
  const variants = useQuery({ ...getLmsBlockVariantsQuery(courseId, stepId ?? "", lang), enabled: Boolean(stepId) })

  // A new language or step starts with a clean slate.
  useEffect(() => {
    setEdits({})
    setDrafting(false)
    setDraftNotice(null)
  }, [lang, stepId])

  // Watch the polled fields: a draft is over when nothing is pending or nothing has changed for a few polls.
  const watch = useRef({ signature: "", polls: 0, quiet: 0, changed: false })
  useEffect(() => {
    if (!drafting || !view.data) return
    const w = watch.current
    const signature = fieldsSignature(view.data.fields)
    w.polls += 1
    if (signature === w.signature) w.quiet += 1
    else {
      if (w.signature !== "") w.changed = true
      w.quiet = 0
      w.signature = signature
    }
    const finished = pendingCount(view.data.fields) === 0 || (w.changed && w.quiet >= QUIET_POLLS)
    if (finished || w.polls >= MAX_POLLS) {
      setDrafting(false)
      setDraftNotice(finished || w.changed ? "done" : "failed")
    }
  }, [drafting, view.data, view.dataUpdatedAt])

  const merge = (touched: TranslationsView) =>
    queryClient.setQueryData<TranslationsView>(key, (current) => mergeTouched(current, touched))

  const save = useMutation({
    mutationFn: (field: TranslationFieldView) =>
      putLmsTranslations(courseId, {
        lang,
        items: [
          {
            entity_kind: field.entity_kind as "course" | "section" | "module" | "step",
            entity_id: field.entity_id,
            field_path: field.field_path,
            text: edits[fieldKey(field)] ?? field.text ?? "",
          },
        ],
      }),
    onSuccess: (touched, field) => {
      merge(touched)
      setEdits(({ [fieldKey(field)]: _saved, ...rest }) => rest)
    },
  })
  const review = useMutation({
    mutationFn: (field: TranslationFieldView) =>
      postLmsTranslationsReview(courseId, {
        lang,
        items: [{ entity_kind: field.entity_kind as "step", entity_id: field.entity_id, field_path: field.field_path }],
      }),
    onSuccess: merge,
  })
  const aiDraft = useMutation({
    mutationFn: () => postLmsTranslationsAiDraft(courseId, { lang, step_id: stepId ?? null }),
    onSuccess: () => {
      watch.current = { signature: "", polls: 0, quiet: 0, changed: false }
      setDraftNotice(null)
      setDrafting(true)
    },
  })

  const covered = (variants.data?.blocks ?? [])
    .filter((item) => item.block !== null)
    .map((item) => `b:${item.block_id}/`)
  const fields = (view.data?.fields ?? []).filter(
    (field) => field.entity_kind !== "step" || !covered.some((prefix) => field.field_path.startsWith(prefix)),
  )
  const shown = filterFields(fields, filter)
  const error = save.error ?? review.error ?? aiDraft.error ?? (view.isError ? view.error : null)

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3" data-testid="translation-panel">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t("title")} className="flex gap-1">
          {FILTERS.map((item) => (
            <Button
              key={item}
              size="sm"
              variant={filter === item ? "default" : "outline"}
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className="min-h-11 md:min-h-7"
            >
              {t(`filter${item === "all" ? "All" : item === "missing" ? "Missing" : "Stale"}`)}
            </Button>
          ))}
        </div>
        {canEdit ? (
          <Button
            size="sm"
            variant="outline"
            disabled={drafting || aiDraft.isPending}
            onClick={() => aiDraft.mutate()}
            className="ms-auto min-h-11 md:min-h-7"
          >
            {drafting || aiDraft.isPending ? t("drafting") : t("aiDraft")}
          </Button>
        ) : null}
      </div>
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
      {draftNotice ? (
        <Alert variant={draftNotice === "failed" ? "destructive" : undefined}>
          <AlertDescription>{draftNotice === "failed" ? t("draftFailed") : t("draftDone")}</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(error)}</AlertDescription>
        </Alert>
      ) : null}
      {view.isSuccess && shown.length === 0 ? <p className="text-muted-foreground text-sm">{t("empty")}</p> : null}
      {stepId && variants.data && variants.data.blocks.length > 0 ? (
        <section aria-label={tBlocks("title")} className="flex flex-col gap-2" data-testid="block-variants">
          <h3 className="text-sm font-semibold">{tBlocks("title")}</h3>
          <ul className="flex flex-col gap-3">
            {variants.data.blocks.map((item, index) => (
              <BlockVariantEditor
                key={item.block_id}
                courseId={courseId}
                stepId={stepId}
                lang={lang}
                item={item}
                index={index}
                canEdit={canEdit}
              />
            ))}
          </ul>
          <h3 className="text-sm font-semibold">{tBlocks("fieldsHeading")}</h3>
        </section>
      ) : null}
      <ul className="flex flex-col gap-3">
        {shown.map((field) => {
          const id = fieldKey(field)
          const edited = edits[id]
          const dirty = edited !== undefined && edited !== (field.text ?? "")
          return (
            <li key={id} className="grid gap-2 rounded-md border p-3 md:grid-cols-2" data-testid="translation-field">
              <div className="flex flex-col gap-1 md:col-span-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground text-xs font-medium">
                    {t(`kind.${field.entity_kind}`)} · {field.field_path}
                  </span>
                  {field.status === "stale" ? <Badge variant="destructive">{t("stale")}</Badge> : null}
                  {field.status === "missing" ? <Badge variant="secondary">{t("missing")}</Badge> : null}
                  {field.review ? <Badge variant="outline">{t(field.review)}</Badge> : null}
                  {field.origin ? <Badge variant="outline">{t(field.origin)}</Badge> : null}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground text-xs">{t("source")}</span>
                <p className="bg-muted/40 rounded-md p-2 text-sm break-words whitespace-pre-wrap">{field.source}</p>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`tr-${id}`} className="text-muted-foreground text-xs">
                  {t("translation")}
                </label>
                <Textarea
                  id={`tr-${id}`}
                  rows={3}
                  value={edited ?? field.text ?? ""}
                  readOnly={!canEdit}
                  placeholder={t("placeholder", { lang: t(`languages.${lang}`) })}
                  className={cn(field.status === "stale" && "border-destructive/60")}
                  onChange={(event) => setEdits((current) => ({ ...current, [id]: event.target.value }))}
                />
                {canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={!dirty || save.isPending}
                      onClick={() => save.mutate(field)}
                      className="min-h-11 md:min-h-7"
                    >
                      {save.isPending && save.variables && fieldKey(save.variables) === id ? t("saving") : t("save")}
                    </Button>
                    {field.text !== null && !dirty && (field.review === "draft" || field.status === "stale") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={review.isPending}
                        onClick={() => review.mutate(field)}
                        className="min-h-11 md:min-h-7"
                      >
                        {t("markReviewed")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Source language plus the translation languages of the course; picking one opens the translation panel. */
export function LanguageBar({
  courseId,
  value,
  onChange,
}: {
  courseId: string
  value: TranslationLang | null
  onChange: (lang: TranslationLang | null) => void
}) {
  const t = useT("translations")
  const settings = useQuery({ ...getLmsCourseSettingsQuery(courseId), retry: false })
  const source = settings.data?.language
  const others = (settings.data?.languages ?? []).filter((code) => code !== source)
  if (!source || others.length === 0) return null
  return (
    <div role="group" aria-label={t("language")} className="flex flex-wrap items-center gap-1">
      {[source, ...others].map((code) => {
        const active = code === (value ?? source)
        return (
          <Button
            key={code}
            size="sm"
            variant={active ? "default" : "outline"}
            aria-pressed={active}
            onClick={() => onChange(code === source ? null : (code as TranslationLang))}
            className="min-h-11 md:min-h-7"
          >
            {t(`languages.${code}`)}
          </Button>
        )
      })}
    </div>
  )
}
