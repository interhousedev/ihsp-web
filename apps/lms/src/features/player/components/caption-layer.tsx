"use client"

import { useT } from "@ihsp/i18n"
import { Button } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { activeCue, parseVtt, type Cue } from "../utils/interactive-video"

/** An uploaded WebVTT track: `src` is its storage URL or a local `blob:` URL. */
export type CaptionTrack = { lang: string; label: string; src: string }

/** The cues of one WebVTT file (cached per address; the storage URL is fetched without cookies). */
export function useCues(src: string | null): { cues: Cue[]; pending: boolean } {
  const query = useQuery({
    queryKey: ["lms", "vtt", src] as const,
    queryFn: async ({ signal }) => {
      const response = await fetch(src!, { signal, credentials: "omit" })
      if (!response.ok) throw new Error(String(response.status))
      return parseVtt(await response.text())
    },
    enabled: src !== null,
    staleTime: Infinity,
    retry: false,
  })
  return { cues: query.data ?? [], pending: src !== null && query.isPending }
}

/**
 * Our uploaded captions drawn over an embedded player (YouTube, Vimeo), synced to the time the player reports. The
 * embed's own captions are never switched on, so only these show. Clicks pass through to the player.
 */
export function CaptionOverlay({ cues, time }: { cues: readonly Cue[]; time: number }) {
  const cue = activeCue(cues, time)
  if (!cue) return null
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-[14%] flex justify-center px-3"
      data-caption-overlay
      aria-live="off"
    >
      <span className="max-w-[90%] rounded bg-black/75 px-2 py-1 text-center text-sm leading-snug text-white md:text-base">
        {cue.text}
      </span>
    </div>
  )
}

/** The CC toggle and, with several tracks, the language buttons (44px targets on touch screens). */
export function CaptionControls({
  tracks,
  lang,
  on,
  onLang,
  onToggle,
}: {
  tracks: readonly { lang: string; label: string }[]
  lang: string | null
  on: boolean
  onLang: (lang: string) => void
  onToggle: () => void
}) {
  const t = useT("player")
  return (
    <div className="flex flex-wrap items-center gap-2" data-caption-controls>
      <Button
        type="button"
        size="sm"
        variant={on ? "default" : "outline"}
        aria-pressed={on}
        aria-label={t("captions")}
        onClick={onToggle}
        className="min-h-11 min-w-11 md:min-h-8"
      >
        CC
      </Button>
      {on && tracks.length > 1 ? (
        <div role="group" aria-label={t("captionsLang")} className="flex flex-wrap gap-2">
          {tracks.map((track) => (
            <Button
              key={track.lang}
              type="button"
              size="sm"
              variant={track.lang === lang ? "secondary" : "outline"}
              aria-pressed={track.lang === lang}
              title={track.label}
              onClick={() => onLang(track.lang)}
              className="min-h-11 min-w-11 md:min-h-8"
            >
              {track.lang.toUpperCase()}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
