"use client"

import {
  getLmsPreviewStepCaptionsQuery,
  getLmsPreviewStepVideoQuery,
  getLmsStepCaptionsQuery,
  getLmsStepVideoQuery,
  getLmsVideoPosition,
  postLmsInteractionAnswer,
  putLmsVideoPosition,
  type InteractionAnswer,
  type InteractionResult,
  type LearningInteraction,
  type LearningInteractiveVideoBlock,
  type VideoCaption,
  type VideoTranscript,
} from "@ihsp/api"
import { useErrorMessage, useLocale, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Badge, Button, Icons } from "@ihsp/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useReportRequired } from "../hooks/required-gate"
import { refreshProgress } from "../utils/fresh"
import { CaptionControls, CaptionOverlay, useCues } from "./caption-layer"
import {
  dueInteraction,
  embedUrl,
  formatTime,
  isRequired,
  pausesAt,
  pickCaptionLang,
  requiredProgress,
  SEEK_JUMP_SEC,
  seekBlocker,
  sortInteractions,
  videoSource,
} from "../utils/interactive-video"
import { nativeController, vimeoController, youtubeController, type VideoController } from "../utils/video-controller"

/** Saves the position at most this often while the video plays. */
const SAVE_EVERY_MS = 10_000

/**
 * An interactive video: the player stops at each pause the author placed (a question, a note or a link), shows it
 * under the video and goes on when the student continues. The first answer to a question is graded by the server
 * and counts; a preview grades nothing. A required question cannot be skipped by seeking past it (the player snaps
 * back to it); the block is complete once every required question is answered. The position is saved for a resume.
 */

export function InteractiveVideoBlock({
  block,
  courseId,
  stepId,
  slug,
  preview,
}: {
  block: LearningInteractiveVideoBlock
  courseId: string
  stepId: string
  slug: string | null
  preview: boolean
}) {
  const t = useT("player")
  const locale = useLocale()
  const queryClient = useQueryClient()
  const sorted = useMemo(() => sortInteractions(block.interactions), [block.interactions])
  const captions = block.captions ?? []
  const transcripts = block.transcripts ?? []
  const [answers, setAnswers] = useState<Record<string, InteractionAnswer>>(block.answers ?? {})
  const [seen, setSeen] = useState<Set<string>>(() => new Set(Object.keys(block.answers ?? {})))
  const [active, setActive] = useState<LearningInteraction | null>(null)
  const [ready, setReady] = useState(false)
  const [lang, setLang] = useState<string | null>(
    () => pickCaptionLang(captions, locale) ?? transcripts[0]?.lang ?? null,
  )
  const controller = useRef<VideoController | null>(null)
  const last = useRef(0)
  const activeRef = useRef<LearningInteraction | null>(null)
  const pausedByUs = useRef(false)
  const seenRef = useRef(seen)
  seenRef.current = seen
  const answeredIds = useMemo(() => new Set(Object.keys(answers)), [answers])
  const answeredRef = useRef(answeredIds)
  answeredRef.current = answeredIds
  const progress = requiredProgress(sorted, answeredIds)
  // "Next step" / "Finish" stay held while a required question has no answer.
  const reportRequired = useReportRequired()
  const unanswered = progress.total - progress.answered
  useEffect(() => {
    if (!preview) reportRequired?.(block.id, unanswered)
  }, [preview, reportRequired, block.id, unanswered])
  // Uploaded captions over a YouTube / Vimeo embed (a native video shows them through its <track>s).
  const embedded = block.source !== "upload" && ["youtube", "vimeo"].includes(videoSource(block.url).kind)
  // Uploaded tracks carry only a file id: the learner endpoint signs their short-lived storage URLs.
  const signed = useQuery({
    ...(preview
      ? getLmsPreviewStepCaptionsQuery(courseId, stepId, block.id)
      : getLmsStepCaptionsQuery(courseId, stepId, block.id)),
    enabled: embedded && captions.some((c) => !c.url && c.file_id),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const tracks = [
    ...captions.filter((c) => c.url),
    ...(signed.data?.tracks ?? []).filter((s) => !captions.some((c) => c.url && c.lang === s.lang)),
  ]
  const [captionsOn, setCaptionsOn] = useState(true)
  const [time, setTime] = useState(0)
  const shownTrack = embedded && captionsOn ? (tracks.find((c) => c.lang === lang) ?? tracks[0] ?? null) : null
  const { cues } = useCues(shownTrack?.url ?? null)

  // --- resume: the saved position is read once, seeked to once, and saved again while watching
  const position = useQuery({
    queryKey: ["lms", "video-position", stepId, block.id] as const,
    queryFn: ({ signal }) => getLmsVideoPosition(stepId, block.id, { signal }),
    enabled: !preview,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const resumed = useRef(false)
  const saved = useRef({ at: 0, value: -1 })
  const save = useCallback(
    (force: boolean) => {
      const value = Math.floor(last.current)
      if (preview || !resumed.current || value <= 0 || value === saved.current.value) return
      const now = Date.now()
      if (!force && now - saved.current.at < SAVE_EVERY_MS) return
      saved.current = { at: now, value }
      // a failed background save only loses the resume point
      void putLmsVideoPosition(stepId, block.id, value).catch(() => undefined)
    },
    [preview, stepId, block.id],
  )
  const saveRef = useRef(save)
  saveRef.current = save

  useEffect(() => {
    if (preview) resumed.current = true
    if (resumed.current || !ready || position.data === undefined) return
    resumed.current = true
    let target = position.data.position_sec
    const blocker = sorted.find((item) => isRequired(item) && !answeredRef.current.has(item.id) && item.at_sec < target)
    if (blocker) target = blocker.at_sec
    if (target > 1) {
      last.current = target
      controller.current?.seek(target)
    }
  }, [preview, ready, position.data, position.isError, sorted])
  // a failed read must not block saving forever
  useEffect(() => {
    if (position.isError) resumed.current = true
  }, [position.isError])

  useEffect(() => {
    const flush = () => saveRef.current(true)
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [])

  function open(item: LearningInteraction) {
    if (pausesAt(item)) {
      controller.current?.pause()
      pausedByUs.current = true
    }
    activeRef.current = item
    setActive(item)
  }

  function onTime(seconds: number) {
    setTime(seconds)
    const previous = last.current
    if (!preview) {
      const blocker = seekBlocker(sorted, previous, seconds, answeredRef.current, activeRef.current?.id ?? null)
      if (blocker) {
        // a jump past a required question: back to it, and keep it open
        controller.current?.seek(blocker.at_sec)
        last.current = blocker.at_sec
        if (activeRef.current?.id !== blocker.id) open(blocker)
        else if (pausesAt(blocker)) controller.current?.pause()
        return
      }
    }
    last.current = seconds
    save(false)
    if (activeRef.current) return
    // a forward jump skips the checkpoints it crosses (required ones were handled above)
    if (seconds - previous > SEEK_JUMP_SEC) return
    const done = new Set([...seenRef.current, ...answeredRef.current])
    const due = dueInteraction(sorted, previous, seconds, done)
    if (due) open(due)
  }

  function close() {
    const current = activeRef.current
    if (current) {
      setSeen((done) => new Set(done).add(current.id))
      seenRef.current = new Set(seenRef.current).add(current.id)
      // pauses crossed by the same jump come next: scan again from this one
      last.current = Math.min(last.current, current.at_sec)
    }
    activeRef.current = null
    setActive(null)
    if (pausedByUs.current) controller.current?.play()
    pausedByUs.current = false
  }

  return (
    <figure className="flex flex-col gap-3" data-interactive-video={block.id}>
      <Player
        block={block}
        courseId={courseId}
        stepId={stepId}
        preview={preview}
        controller={controller}
        onTime={onTime}
        onPause={() => save(true)}
        onReady={setReady}
        captions={captions}
        lang={lang}
        overlay={shownTrack ? <CaptionOverlay cues={cues} time={time} /> : null}
      />
      {embedded && tracks.length > 0 ? (
        <CaptionControls
          tracks={tracks}
          lang={shownTrack?.lang ?? lang}
          on={captionsOn}
          onLang={setLang}
          onToggle={() => setCaptionsOn((on) => !on)}
        />
      ) : null}
      {block.caption ? <figcaption className="text-muted-foreground text-sm">{block.caption}</figcaption> : null}
      {progress.total > 0 ? (
        <p
          role="status"
          className={progress.answered === progress.total ? "text-sm text-success" : "text-muted-foreground text-sm"}
        >
          {progress.answered === progress.total
            ? t("interactive.complete")
            : t("interactive.progress", { answered: progress.answered, total: progress.total })}
        </p>
      ) : null}
      {active ? (
        <InteractionPanel
          key={active.id}
          item={active}
          answer={answers[active.id]}
          stepId={stepId}
          blockId={block.id}
          preview={preview}
          onAnswered={(answer) => {
            setAnswers((all) => ({ ...all, [active.id]: answer }))
            // The server completes the step once every question is answered: reload its progress (Playful footer).
            if (!preview) void refreshProgress(queryClient, { courseId, stepId, slug })
          }}
          onContinue={close}
        />
      ) : null}
      {sorted.length > 0 ? (
        <ol aria-label={t("interactive.markers")} className="flex flex-wrap gap-2">
          {sorted.map((item) => {
            const answer = answers[item.id]
            return (
              <li
                key={item.id}
                className="bg-muted flex items-center gap-1 rounded-full px-2.5 py-1 text-xs"
                data-marker={item.id}
              >
                {answer ? (
                  answer.correct ? (
                    <Icons.check aria-hidden className="size-3.5 text-success" />
                  ) : (
                    <Icons.close aria-hidden className="text-destructive size-3.5" />
                  )
                ) : null}
                <span>
                  {formatTime(item.at_sec)} · {t(`interactive.kinds.${item.kind}`)}
                </span>
                {isRequired(item) ? <Badge variant="outline">{t("interactive.required")}</Badge> : null}
              </li>
            )
          })}
        </ol>
      ) : null}
      {transcripts.length > 0 ? (
        <TranscriptPanel
          transcripts={transcripts}
          captions={captions}
          lang={lang}
          onLang={setLang}
          onSeek={(seconds) => controller.current?.seek(seconds)}
        />
      ) : null}
    </figure>
  )
}

/** The transcript of the chosen language; cue times come from the caption file it was made from, else plain text. */
function TranscriptPanel({
  transcripts,
  captions,
  lang,
  onLang,
  onSeek,
}: {
  transcripts: VideoTranscript[]
  captions: VideoCaption[]
  lang: string | null
  onLang: (lang: string) => void
  onSeek: (seconds: number) => void
}) {
  const t = useT("player")
  const current = transcripts.find((item) => item.lang === lang) ?? transcripts[0]!
  const text = current.text ?? ""
  const track =
    (current.file_id ? captions.find((c) => c.file_id === current.file_id) : undefined) ??
    (!text && !current.file_id ? captions.find((c) => c.lang === current.lang) : undefined)
  const { cues, pending } = useCues(track?.url || null)
  return (
    <details className="bg-card rounded-lg border p-3" data-transcript>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">{t("interactive.transcript")}</summary>
      {transcripts.length > 1 ? (
        <div role="group" aria-label={t("interactive.transcriptLang")} className="flex flex-wrap gap-2 pb-2">
          {transcripts.map((item) => (
            <Button
              key={item.lang}
              type="button"
              size="sm"
              variant={item.lang === current.lang ? "default" : "outline"}
              aria-pressed={item.lang === current.lang}
              onClick={() => onLang(item.lang)}
              className="min-h-11 md:min-h-8"
            >
              {item.lang.toUpperCase()}
            </Button>
          ))}
        </div>
      ) : null}
      {pending ? (
        <div className="bg-muted h-16 w-full animate-pulse rounded-md" aria-hidden />
      ) : cues.length > 0 ? (
        <ol className="flex max-h-64 flex-col overflow-y-auto">
          {cues.map((cue, index) => (
            <li key={`${cue.start}-${index}`}>
              <button
                type="button"
                onClick={() => onSeek(cue.start)}
                aria-label={t("interactive.seekTo", { time: formatTime(cue.start) })}
                className="hover:bg-muted flex min-h-11 w-full items-start gap-3 rounded-md px-2 py-2 text-start text-sm"
              >
                <span className="text-muted-foreground shrink-0 tabular-nums">{formatTime(cue.start)}</span>
                <span className="break-words">{cue.text}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : text ? (
        <p className="max-h-64 overflow-y-auto text-sm break-words whitespace-pre-line">{text}</p>
      ) : null}
    </details>
  )
}

function Player({
  block,
  courseId,
  stepId,
  preview,
  controller,
  onTime,
  onPause,
  onReady,
  captions,
  lang,
  overlay,
}: {
  block: LearningInteractiveVideoBlock
  courseId: string
  stepId: string
  preview: boolean
  controller: React.MutableRefObject<VideoController | null>
  onTime: (seconds: number) => void
  onPause: () => void
  onReady: (ready: boolean) => void
  captions: VideoCaption[]
  lang: string | null
  /** Drawn over a YouTube / Vimeo embed (our uploaded captions). */
  overlay: ReactNode
}) {
  const t = useT("player")
  const listener = useRef(onTime)
  listener.current = onTime
  const pauseListener = useRef(onPause)
  pauseListener.current = onPause
  const upload = block.source === "upload" && block.file_id !== null
  const stream = useQuery({
    ...(preview
      ? getLmsPreviewStepVideoQuery(courseId, stepId, block.id)
      : getLmsStepVideoQuery(courseId, stepId, block.id)),
    enabled: upload,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const source = upload ? null : videoSource(block.url)
  const label = block.caption || t("video")
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const src = upload ? (stream.data?.url ?? null) : source?.kind === "file" ? source.src : null

  useEffect(() => {
    const report = (seconds: number) => listener.current(seconds)
    const paused = () => pauseListener.current()
    let made: VideoController | null = null
    if (video.current) made = nativeController(video.current, report, paused)
    else if (frame.current && source?.kind === "youtube")
      made = youtubeController(frame.current, report, window, paused)
    else if (frame.current && source?.kind === "vimeo") made = vimeoController(frame.current, report, window, paused)
    controller.current = made
    onReady(made !== null)
    return () => {
      made?.destroy()
      controller.current = null
      onReady(false)
    }
  }, [controller, onReady, source?.kind, src])

  if (upload && stream.isPending)
    return <div className="bg-muted aspect-video w-full animate-pulse rounded-lg" aria-hidden />
  if (src) {
    return (
      // oxlint-disable-next-line jsx-a11y/media-has-caption -- the captions <track> elements are rendered from `captions` below
      <video
        ref={video}
        src={src}
        controls
        playsInline
        preload="metadata"
        aria-label={label}
        // tracks from another origin (the file storage) are loaded with CORS
        crossOrigin={captions.some((c) => c.url) ? "anonymous" : undefined}
        className="aspect-video w-full rounded-lg border bg-black"
      >
        {captions
          .filter((c) => c.url)
          .map((c) => (
            <track
              key={`${c.lang}-${c.url}`}
              kind="captions"
              src={c.url}
              srcLang={c.lang}
              label={c.label}
              default={c.lang === lang}
            />
          ))}
      </video>
    )
  }
  if (source && (source.kind === "youtube" || source.kind === "vimeo")) {
    return (
      <div className="relative">
        <iframe
          ref={frame}
          id={`iv-${block.id}`}
          src={embedUrl(source, typeof window === "undefined" ? "" : window.location.origin)}
          title={label}
          allowFullScreen
          allow="autoplay; fullscreen; picture-in-picture"
          // Only the YouTube/Vimeo players (embedUrl, pinned by video.test.ts) may get this sandbox: with
          // allow-same-origin it grants full access to its own origin, so never reuse it for LMS-origin content.
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
          className="block aspect-video w-full rounded-lg border"
        />
        {overlay}
      </div>
    )
  }
  return <p className="text-muted-foreground text-sm">{t("videoUnavailable")}</p>
}

function InteractionPanel({
  item,
  answer,
  stepId,
  blockId,
  preview,
  onAnswered,
  onContinue,
}: {
  item: LearningInteraction
  answer: InteractionAnswer | undefined
  stepId: string
  blockId: string
  preview: boolean
  onAnswered: (answer: InteractionAnswer) => void
  onContinue: () => void
}) {
  const t = useT("player")
  const errorMessage = useErrorMessage()
  const [chosen, setChosen] = useState<string[]>(answer?.option_ids ?? [])
  const [graded, setGraded] = useState<InteractionResult | null>(null)
  const correctIds = graded?.correct_option_ids ?? null
  const submit = useMutation({
    mutationFn: () => postLmsInteractionAnswer(stepId, blockId, item.id, chosen),
    onSuccess: (result) => {
      setGraded(result)
      onAnswered(result.answer)
    },
  })
  const required = isRequired(item)
  const continueButton = useRef<HTMLButtonElement>(null)
  const done = answer !== undefined || item.kind !== "question"
  // a required question cannot be left unanswered (a preview grades nothing, so it may go on)
  const canLeave = done || preview || !required

  useEffect(() => {
    if (done) continueButton.current?.focus()
  }, [done])

  // The panel opens under the video, possibly below the fold or under the Playful fixed footer: bring it into view.
  // The bottom scroll margin keeps its buttons clear of that footer.
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [])

  function toggle(id: string) {
    setChosen((current) =>
      item.multiple ? (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]) : [id],
    )
  }

  return (
    <section
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-label={t(`interactive.kinds.${item.kind}`)}
      className="bg-card flex scroll-mb-44 flex-col gap-3 rounded-lg border p-4"
    >
      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        {formatTime(item.at_sec)} · {t(`interactive.kinds.${item.kind}`)}
        {required ? <Badge variant="outline">{t("interactive.required")}</Badge> : null}
      </p>
      {item.text ? <p className="text-base break-words whitespace-pre-line">{item.text}</p> : null}
      {item.kind === "link" && item.url ? (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary w-fit break-all underline underline-offset-2"
        >
          {item.url}
        </a>
      ) : null}
      {item.kind === "question" ? (
        <fieldset className="flex flex-col gap-2" disabled={answer !== undefined || submit.isPending}>
          <legend className="sr-only">{item.text}</legend>
          {item.options.map((option) => {
            const right = correctIds?.includes(option.id)
            const optionFeedback = graded?.option_feedback?.[option.id]
            return (
              <div key={option.id} className="flex flex-col gap-1">
                <label
                  className="has-[:checked]:border-primary flex min-h-11 cursor-pointer items-center gap-3 rounded-md border p-2"
                  data-correct={right === undefined ? undefined : String(right)}
                >
                  <input
                    type={item.multiple ? "checkbox" : "radio"}
                    name={`interaction-${item.id}`}
                    checked={chosen.includes(option.id)}
                    onChange={() => toggle(option.id)}
                    className="size-4"
                  />
                  <span className="break-words">{option.text}</span>
                  {right ? (
                    <Icons.check aria-label={t("interactive.rightOption")} className="ms-auto size-4 text-success" />
                  ) : null}
                </label>
                {optionFeedback ? (
                  <p className="text-muted-foreground ps-3 text-sm break-words whitespace-pre-line">{optionFeedback}</p>
                ) : null}
              </div>
            )
          })}
        </fieldset>
      ) : null}
      {answer ? (
        <p role="status" className={answer.correct ? "text-sm text-success" : "text-destructive text-sm"}>
          {answer.correct ? t("interactive.correct") : t("interactive.wrong")}
        </p>
      ) : null}
      {graded?.feedback ? <p className="text-sm break-words whitespace-pre-line">{graded.feedback}</p> : null}
      {submit.error ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(submit.error)}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {item.kind === "question" && answer === undefined && !preview ? (
          <Button
            type="button"
            disabled={chosen.length === 0 || submit.isPending}
            onClick={() => submit.mutate()}
            className="min-h-11 md:min-h-8"
          >
            {t("interactive.answer")}
          </Button>
        ) : null}
        {canLeave ? (
          <Button
            ref={continueButton}
            type="button"
            variant={done || preview ? "default" : "outline"}
            onClick={onContinue}
            className="min-h-11 md:min-h-8"
          >
            <Icons.chevronRight aria-hidden />
            {done || preview ? t("interactive.continue") : t("interactive.skip")}
          </Button>
        ) : null}
      </div>
    </section>
  )
}
