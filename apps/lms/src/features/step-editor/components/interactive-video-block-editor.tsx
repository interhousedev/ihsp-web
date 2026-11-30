"use client"

import { useT } from "@ihsp/i18n"
import { Button, Field, FieldLabel, Icons, Input } from "@ihsp/ui"
import { useId, useLayoutEffect, useRef, useState } from "react"
import { formatTime, parseTime, sortInteractions } from "../../player/utils/interactive-video"
import type { FlashcardsBlock, Interaction, InteractiveVideoBlock } from "../utils/content-ops"
import { CaptionTracksEditor } from "./caption-tracks-editor"
import { createInteraction, INTERACTION_KINDS, InteractionEditor } from "./interaction-editor"
import { InteractionTimeline } from "./interaction-timeline"
import { TranscriptsEditor } from "./transcripts-editor"
import { VideoBlockEditor } from "./video-block-editor"
import { VideoChecksDialog } from "./video-checks-dialog"

/**
 * An interactive video: the video source (link or upload, like a video block), a timeline of pauses, the caption
 * tracks and the transcripts. Each pause stops the player at its time and shows a multiple-choice question, a note or
 * a link.
 */
export function InteractiveVideoBlockEditor({
  block,
  onChange,
  keyOf = (id) => id,
  courseId,
  stepId,
  onAddBlock,
}: {
  block: InteractiveVideoBlock
  onChange: (block: InteractiveVideoBlock) => void
  keyOf?: (id: string) => string
  courseId?: string
  stepId?: string
  /** Inserts a block after this one (the recap flash cards). */
  onAddBlock?: (block: FlashcardsBlock) => void
}) {
  const t = useT("stepEditor")
  const atId = useId()
  const [at, setAt] = useState("0:00")
  const [suggesting, setSuggesting] = useState(false)
  // The preview player's time (only an uploaded video has one); a link has no player, so the time is typed.
  const [player, setPlayer] = useState<{ current: number; duration: number } | null>(null)
  const playerTime = useRef<number | null>(null)
  const atSeconds = player ? Math.floor(player.current) : parseTime(at)
  const sorted = sortInteractions(block.interactions)
  // Accepted checks arrive one by one while the dialog is open; each one must build on the previous one.
  const latest = useRef(block)
  useLayoutEffect(() => {
    latest.current = block
  }, [block])

  function onPlayerTime(current: number, duration: number) {
    const whole = Math.floor(current)
    const length = Number.isFinite(duration) ? duration : 0
    playerTime.current = whole
    setPlayer((previous) =>
      previous && Math.floor(previous.current) === whole && previous.duration === length
        ? previous
        : { current, duration: length },
    )
  }

  function add(kind: Interaction["kind"]) {
    if (atSeconds === null) return
    onChange({ ...block, interactions: [...block.interactions, createInteraction(kind, atSeconds)] })
  }

  function update(id: string, next: Interaction) {
    onChange({ ...block, interactions: block.interactions.map((item) => (item.id === id ? next : item)) })
  }

  function acceptCheck(interaction: Interaction) {
    const next = {
      ...latest.current,
      interactions: [
        ...latest.current.interactions,
        { required: true, pause: true, feedback_correct: "", feedback_incorrect: "", ...interaction },
      ],
    }
    latest.current = next
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <VideoBlockEditor
        block={block}
        onChange={onChange}
        courseId={courseId}
        stepId={stepId}
        onPlayerTime={onPlayerTime}
      />
      <section aria-labelledby={`${atId}-title`} className="flex flex-col gap-3">
        <h4 id={`${atId}-title`} className="text-sm font-semibold">
          {t("interactive.timeline")}
        </h4>
        {sorted.length > 0 ? (
          <InteractionTimeline
            items={sorted}
            duration={player?.duration ?? 0}
            current={player ? player.current : null}
            onMove={(id, atSec) => {
              const item = block.interactions.find((other) => other.id === id)
              if (item && item.at_sec !== atSec) update(id, { ...item, at_sec: atSec })
            }}
          />
        ) : null}
        <div className="flex flex-wrap items-end gap-2">
          {player ? null : (
            <Field className="w-28">
              <FieldLabel htmlFor={atId}>{t("interactive.at")}</FieldLabel>
              <Input
                id={atId}
                value={at}
                onChange={(event) => setAt(event.target.value)}
                inputMode="numeric"
                placeholder="1:30"
                aria-invalid={atSeconds === null}
                className="h-11 md:h-8"
              />
            </Field>
          )}
          {INTERACTION_KINDS.map((kind) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              disabled={atSeconds === null}
              onClick={() => add(kind)}
              className="min-h-11 md:min-h-8"
            >
              <Icons.add aria-hidden />
              {player
                ? t(`interactive.addNow.${kind}`, { time: formatTime(atSeconds ?? 0) })
                : t(`interactive.add.${kind}`)}
            </Button>
          ))}
        </div>
        {courseId && stepId ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setSuggesting(true)}
            className="min-h-11 self-start md:min-h-8"
          >
            <Icons.sparkles aria-hidden />
            {t("videoChecks.open")}
          </Button>
        ) : null}
        {sorted.length === 0 ? <p className="text-muted-foreground text-sm">{t("interactive.none")}</p> : null}
        <ol className="flex flex-col gap-3">
          {sorted.map((item) => (
            <li key={keyOf(item.id)}>
              <InteractionEditor
                item={item}
                keyOf={keyOf}
                onChange={(next) => update(item.id, next)}
                onRemove={() =>
                  onChange({ ...block, interactions: block.interactions.filter((other) => other.id !== item.id) })
                }
              />
            </li>
          ))}
        </ol>
      </section>
      <CaptionTracksEditor
        tracks={block.captions ?? []}
        onChange={(captions) => onChange({ ...block, captions })}
        allowUrl
      />
      <TranscriptsEditor
        transcripts={block.transcripts ?? []}
        onChange={(transcripts) => onChange({ ...block, transcripts })}
      />
      {courseId && stepId ? (
        <VideoChecksDialog
          open={suggesting}
          onOpenChange={setSuggesting}
          courseId={courseId}
          stepId={stepId}
          blockId={block.id}
          title={block.caption}
          onAcceptCheck={acceptCheck}
          onAddCards={onAddBlock}
        />
      ) : null}
    </div>
  )
}
