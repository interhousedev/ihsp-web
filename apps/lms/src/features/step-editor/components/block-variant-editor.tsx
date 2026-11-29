"use client"

import {
  deleteLmsBlockVariant,
  lmsBlockVariantsKey,
  postLmsBlockVariantReview,
  putLmsBlockVariant,
  type Block,
  type BlockVariantsView,
  type BlockVariantView,
} from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Badge, Button, ConfirmDialog } from "@ihsp/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { BlockList } from "./block-list"

/** Block types whose answers or grading live in the block; the server always copies them from the source. */
const GRADED: Partial<Record<string, true>> = {
  test: true,
  exam: true,
  code: true,
  ai_review: true,
  interactive_video: true,
  h5p: true,
}

/**
 * One block of a step in translation mode: its variant status, "translate whole block" (a copy of the source opened
 * in the regular block editor), save, delete and mark reviewed.
 */
export function BlockVariantEditor({
  courseId,
  stepId,
  lang,
  item,
  index,
  canEdit,
}: {
  courseId: string
  stepId: string
  lang: string
  item: BlockVariantView
  index: number
  canEdit: boolean
}) {
  const t = useT("blockVariants")
  const tEditor = useT("stepEditor")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const key = lmsBlockVariantsKey(courseId, stepId, lang)
  const [working, setWorking] = useState<Block | null>(null)
  const [deleting, setDeleting] = useState(false)

  // A fresh server value (another save, a new language) replaces the local copy.
  useEffect(() => setWorking(null), [item.block, lang])

  const stored = (item.block as Block | null) ?? null
  const shown = working ?? stored
  const dirty = working !== null

  const replace = (next: BlockVariantView | null) =>
    queryClient.setQueryData<BlockVariantsView>(key, (current) =>
      current
        ? {
            ...current,
            blocks: current.blocks.map((other) =>
              other.block_id !== item.block_id
                ? other
                : (next ?? { ...other, block: null, status: "missing", review: null, origin: null }),
            ),
          }
        : current,
    )
  const onError = (error: unknown) => toast.error(errorMessage(error))

  const save = useMutation({
    mutationFn: (block: Block) => putLmsBlockVariant(courseId, stepId, item.block_id, lang, { block }),
    onSuccess: (next) => {
      replace(next)
      setWorking(null)
      toast.success(t("saved"))
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: () => deleteLmsBlockVariant(courseId, stepId, item.block_id, lang),
    onSuccess: () => {
      replace(null)
      setWorking(null)
      setDeleting(false)
    },
    onError,
  })
  const review = useMutation({
    mutationFn: () => postLmsBlockVariantReview(courseId, stepId, item.block_id, lang),
    onSuccess: replace,
    onError,
  })

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3" data-testid="block-variant" data-block-id={item.block_id}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-semibold">
          {index + 1}. {tEditor(`blockTypes.${item.block_type}`)}
        </span>
        {item.status === "stale" ? <Badge variant="destructive">{t("stale")}</Badge> : null}
        {item.status === "missing" ? <Badge variant="secondary">{t("missing")}</Badge> : null}
        {item.status === "current" ? <Badge variant="outline">{t("current")}</Badge> : null}
        {item.review ? <Badge variant="outline">{t(item.review)}</Badge> : null}
        {item.origin ? <Badge variant="outline">{t(item.origin)}</Badge> : null}
      </div>

      {shown ? (
        <>
          {GRADED[item.block_type] ? (
            <p className="text-muted-foreground text-xs" data-testid="block-variant-graded-note">
              {t("gradedNote")}
            </p>
          ) : null}
          <div className={canEdit ? undefined : "pointer-events-none"} aria-disabled={!canEdit || undefined}>
            <BlockList
              content={{ title: "", blocks: [shown] }}
              keyOf={(id) => `${id}-${lang}`}
              edit={(update) => {
                if (!canEdit) return
                const next = update({ title: "", blocks: [shown] }).blocks.find((block) => block.id === shown.id)
                if (next) setWorking(next)
              }}
              canEdit={false}
              courseId={courseId}
              stepId={stepId}
            />
          </div>
          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={(!dirty && stored !== null) || save.isPending}
                onClick={() => save.mutate(shown)}
                className="min-h-11 md:min-h-7"
              >
                {save.isPending ? t("saving") : t("save")}
              </Button>
              {dirty ? (
                <Button size="sm" variant="outline" onClick={() => setWorking(null)} className="min-h-11 md:min-h-7">
                  {t("cancel")}
                </Button>
              ) : null}
              {stored && !dirty && (item.review === "draft" || item.status === "stale") ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={review.isPending}
                  onClick={() => review.mutate()}
                  className="min-h-11 md:min-h-7"
                >
                  {t("markReviewed")}
                </Button>
              ) : null}
              {stored ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleting(true)}
                  className="text-destructive min-h-11 md:min-h-7"
                >
                  {t("delete")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setWorking(structuredClone(item.source) as Block)}
            className="min-h-11 md:min-h-7"
          >
            {t("translateWhole")}
          </Button>
          <span className="text-muted-foreground text-xs">{t("translateWholeHint")}</span>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTitle")}
        description={t("deleteDescription")}
        confirmLabel={t("delete")}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </li>
  )
}
