"use client"

import {
  getLmsPreviewStepCaptionsQuery,
  getLmsPreviewStepVideoQuery,
  getLmsStepCaptionsQuery,
  getLmsStepVideoQuery,
  type LearningCaptionTrack,
} from "@ihsp/api"
import { useLocale, useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { VideoFile } from "../../shared/components/video-file"
import { type CaptionSource, useCaptionTracks } from "../../shared/hooks/use-caption-tracks"
import { embedUrl, pickCaptionLang, videoSource } from "../utils/interactive-video"
import { videoEmbed } from "../utils/video"
import { vimeoController, youtubeController } from "../utils/video-controller"
import { CaptionControls, CaptionOverlay, useCues } from "./caption-layer"

/** Stream URLs live 15 minutes; fetch a new one a little before. */
const STREAM_STALE_MS = 10 * 60_000

type Where = {
  courseId: string
  stepId: string
  blockId: string
  preview: boolean
}

/**
 * A video step: an embed for YouTube / Vimeo links, a native player for direct files and for uploads. An upload plays
 * from a short-lived storage URL that the LMS issues after checking the enrollment (or the staff right in a preview).
 * WebVTT caption tracks play on the native player; over a YouTube / Vimeo embed the page draws them itself.
 */
export function VideoBlock({
  url,
  caption,
  source = "link",
  fileId = null,
  blockId,
  courseId,
  stepId,
  preview = false,
  captions = [],
}: {
  url: string
  caption: string
  source?: "link" | "upload"
  fileId?: string | null
  blockId?: string
  courseId?: string
  stepId?: string
  preview?: boolean
  captions?: LearningCaptionTrack[]
}) {
  const t = useT("player")
  const embed = videoEmbed(url)
  const where: Where | null =
    source === "upload" && fileId && blockId && courseId && stepId ? { courseId, stepId, blockId, preview } : null
  const tracks = useCaptions(
    captions.length && blockId && courseId && stepId ? { courseId, stepId, blockId, preview } : null,
  )
  return (
    <figure className="flex flex-col gap-2">
      {where && fileId ? (
        <UploadedVideo where={where} fileId={fileId} label={caption || t("video")} tracks={tracks} />
      ) : source === "upload" ? (
        <p className="text-muted-foreground text-sm">{t("videoUnavailable")}</p>
      ) : embed.kind === "iframe" && tracks.length > 0 && isApiEmbed(url) ? (
        <CaptionedEmbed url={url} label={caption || t("video")} tracks={tracks} />
      ) : embed.kind === "iframe" ? (
        <iframe
          src={embed.src}
          title={caption || t("video")}
          allowFullScreen
          // Only the YouTube/Vimeo players (videoEmbed, pinned by video.test.ts) may get this sandbox: with
          // allow-same-origin it grants full access to its own origin, so never reuse it for LMS-origin content.
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video w-full rounded-lg border"
        />
      ) : embed.kind === "file" ? (
        <VideoFile src={embed.src} label={caption || t("video")} positionKey={embed.src} tracks={tracks} />
      ) : (
        <p className="text-muted-foreground text-sm">{t("videoUnavailable")}</p>
      )}
      {embed.kind === "iframe" && source !== "upload" && captions.length && !isApiEmbed(url) ? (
        <p className="text-muted-foreground text-sm">{t("captionsEmbedUnsupported")}</p>
      ) : null}
      {caption ? <figcaption className="text-muted-foreground text-sm">{caption}</figcaption> : null}
    </figure>
  )
}

function isApiEmbed(url: string): boolean {
  const kind = videoSource(url).kind
  return kind === "youtube" || kind === "vimeo"
}

/** A YouTube / Vimeo embed with its JS API on, so our uploaded captions follow the time it reports. */
function CaptionedEmbed({ url, label, tracks }: { url: string; label: string; tracks: CaptionSource[] }) {
  const locale = useLocale()
  const source = videoSource(url) as { kind: "youtube" | "vimeo"; id: string }
  const frame = useRef<HTMLIFrameElement>(null)
  const [time, setTime] = useState(0)
  const [on, setOn] = useState(true)
  const [lang, setLang] = useState<string | null>(() => pickCaptionLang(tracks, locale))
  const shown = on ? (tracks.find((track) => track.lang === lang) ?? tracks[0] ?? null) : null
  const { cues } = useCues(shown?.src ?? null)
  useEffect(() => {
    if (!frame.current) return
    const made =
      source.kind === "youtube" ? youtubeController(frame.current, setTime) : vimeoController(frame.current, setTime)
    return () => made.destroy()
  }, [source.kind])
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <iframe
          ref={frame}
          id={`v-${source.id}`}
          src={embedUrl(source, typeof window === "undefined" ? "" : window.location.origin)}
          title={label}
          allowFullScreen
          // Only the YouTube/Vimeo players (embedUrl, pinned by video.test.ts) may get this sandbox: with
          // allow-same-origin it grants full access to its own origin, so never reuse it for LMS-origin content.
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          referrerPolicy="strict-origin-when-cross-origin"
          className="block aspect-video w-full rounded-lg border"
        />
        {shown ? <CaptionOverlay cues={cues} time={time} /> : null}
      </div>
      <CaptionControls
        tracks={tracks}
        lang={shown?.lang ?? lang}
        on={on}
        onLang={setLang}
        onToggle={() => setOn((value) => !value)}
      />
    </div>
  )
}

/** Caption track URLs of the block (when it has tracks), loaded into local `blob:` URLs. */
function useCaptions(where: Where | null): CaptionSource[] {
  const options = where?.preview
    ? getLmsPreviewStepCaptionsQuery(where.courseId, where.stepId, where.blockId)
    : getLmsStepCaptionsQuery(where?.courseId ?? "", where?.stepId ?? "", where?.blockId ?? "")
  const query = useQuery({
    ...options,
    enabled: where !== null,
    staleTime: STREAM_STALE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  })
  return useCaptionTracks(query.data?.tracks)
}

function UploadedVideo({
  where,
  fileId,
  label,
  tracks,
}: {
  where: Where
  fileId: string
  label: string
  tracks: CaptionSource[]
}) {
  const t = useT("player")
  const [failures, setFailures] = useState(0)
  const options = where.preview
    ? getLmsPreviewStepVideoQuery(where.courseId, where.stepId, where.blockId)
    : getLmsStepVideoQuery(where.courseId, where.stepId, where.blockId)
  const stream = useQuery({
    ...options,
    staleTime: STREAM_STALE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  })

  if (stream.isPending) return <div className="bg-muted aspect-video w-full animate-pulse rounded-lg" aria-hidden />
  if (!stream.data || failures > 1) return <p className="text-muted-foreground text-sm">{t("videoUnavailable")}</p>
  return (
    <VideoFile
      src={stream.data.url}
      label={label}
      positionKey={fileId}
      tracks={tracks}
      onError={() => {
        // The signed URL has probably expired: ask for a new one once.
        setFailures((count) => count + 1)
        void stream.refetch()
      }}
    />
  )
}
