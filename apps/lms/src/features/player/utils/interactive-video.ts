import type { LearningInteraction } from "@ihsp/api"

/** Interactions in time order (the author may add them in any order). */
export function sortInteractions<T extends { at_sec: number }>(items: readonly T[]): T[] {
  return items.toSorted((a, b) => a.at_sec - b.at_sec)
}

/**
 * The interaction the player must stop at when the time moves from `previous` to `current`: the first one in
 * `(previous, current]` that is not done yet. Seeking backwards never triggers; seeking forwards past a pause stops
 * there, so a student cannot skip a question by dragging the slider.
 */
export function dueInteraction(
  sorted: readonly LearningInteraction[],
  previous: number,
  current: number,
  done: ReadonlySet<string>,
): LearningInteraction | null {
  if (current <= previous) return null
  return sorted.find((item) => item.at_sec > previous && item.at_sec <= current && !done.has(item.id)) ?? null
}

/** `m:ss` (or `h:mm:ss`) of a time in seconds. */
export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

/** Parses `90`, `1:30` or `1:02:03` into seconds; null when it is not a time. */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":")
  if (parts.length === 0 || parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null
  return parts.reduce((total, part) => total * 60 + Number(part), 0)
}

/** Which player drives a link: the YouTube or Vimeo iframe (controlled by postMessage) or a native video. */
export type VideoSourceKind =
  | { kind: "youtube"; id: string }
  | { kind: "vimeo"; id: string }
  | { kind: "file"; src: string }
  | { kind: "none" }

export function videoSource(url: string): VideoSourceKind {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return { kind: "none" }
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return { kind: "none" }
  const host = parsed.hostname.replace(/^www\./, "")
  const youtube =
    host === "youtu.be"
      ? parsed.pathname.slice(1)
      : host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com"
        ? (parsed.searchParams.get("v") ?? parsed.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1])
        : null
  if (youtube !== null && youtube !== undefined) {
    return /^[\w-]{6,20}$/.test(youtube) ? { kind: "youtube", id: youtube } : { kind: "none" }
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parsed.pathname.match(/\/(\d+)/)?.[1]
    return id ? { kind: "vimeo", id } : { kind: "none" }
  }
  return { kind: "file", src: parsed.toString() }
}

/** The embed URL with the JS API switched on (YouTube needs the page origin to post messages back). */
export function embedUrl(source: { kind: "youtube" | "vimeo"; id: string }, origin: string): string {
  if (source.kind === "youtube") {
    const query = new URLSearchParams({ enablejsapi: "1", origin, playsinline: "1", rel: "0" })
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(source.id)}?${query}`
  }
  return `https://player.vimeo.com/video/${source.id}?api=1&playsinline=1`
}

/** A forward jump (a drag on the slider, a keyboard skip) rather than normal playback: time updates come every ~0.25 s. */
export const SEEK_JUMP_SEC = 1.5

type Checkpoint = Pick<LearningInteraction, "id" | "at_sec" | "kind" | "required" | "pause">

/** Only a question can be required, and it is unless the author turned that off. */
export function isRequired(item: Pick<Checkpoint, "kind" | "required">): boolean {
  return item.kind === "question" && item.required !== false
}

/** Whether playback stops at the checkpoint (default yes). */
export function pausesAt(item: Pick<Checkpoint, "pause">): boolean {
  return item.pause !== false
}

/**
 * The required checkpoint a forward seek from `previous` to `current` must not pass: the first required one not
 * answered at or before `current`, past `previous` (or the one still open). Optional checkpoints may be skipped.
 */
export function seekBlocker<T extends Checkpoint>(
  sorted: readonly T[],
  previous: number,
  current: number,
  answered: ReadonlySet<string>,
  openId: string | null = null,
): T | null {
  if (current - previous <= SEEK_JUMP_SEC) return null
  return (
    sorted.find(
      (item) =>
        isRequired(item) &&
        !answered.has(item.id) &&
        item.at_sec <= current &&
        (item.at_sec > previous || item.id === openId),
    ) ?? null
  )
}

/** How many required questions exist and how many of them have an answer. */
export function requiredProgress(
  items: readonly Checkpoint[],
  answered: ReadonlySet<string>,
): { answered: number; total: number } {
  const required = items.filter(isRequired)
  return { answered: required.filter((item) => answered.has(item.id)).length, total: required.length }
}

/** How many required questions have no answer yet (they hold back "Next step" and "Finish"). */
export function unansweredRequired(
  items: readonly Pick<Checkpoint, "id" | "kind" | "required">[],
  answers: Readonly<Record<string, unknown>>,
): number {
  return items.filter((item) => isRequired(item) && !(item.id in answers)).length
}

export type Cue = { start: number; end: number; text: string }

function cueSeconds(text: string): number | null {
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(text.trim())
  if (!match) return null
  const fraction = match[4] ? Number(`0.${match[4]}`) : 0
  return Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) + fraction
}

/** The cues of a WebVTT file (start, end and plain text; markup tags are dropped). */
export function parseVtt(source: string): Cue[] {
  const cues: Cue[] = []
  for (const block of source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)) {
    const lines = block.split("\n")
    const timing = lines.findIndex((line) => line.includes("-->"))
    if (timing < 0) continue
    const [from, to] = lines[timing]!.split("-->")
    const start = cueSeconds(from ?? "")
    const end = cueSeconds((to ?? "").trim().split(/\s+/)[0] ?? "")
    let text = lines.slice(timing + 1).join(" ")
    // Strip tags until none is left: one pass could join fragments such as `<<b>script>` into a new tag.
    for (let previous = ""; previous !== text;) {
      previous = text
      text = text.replace(/<[^>]*>/g, "")
    }
    text = text.replace(/[<>]/g, "").trim()
    if (start !== null && end !== null && text) cues.push({ start, end, text })
  }
  return cues
}

/** The cue shown at a time (the last one started when cues overlap), or null between cues. */
export function activeCue(cues: readonly Cue[], seconds: number): Cue | null {
  let found: Cue | null = null
  for (const cue of cues) {
    if (cue.start > seconds) break
    if (seconds < cue.end) found = cue
  }
  return found
}

/** The caption language to show: the author's default, else the interface language, else the first track. */
export function pickCaptionLang(
  captions: readonly { lang: string; default?: boolean }[],
  locale: string,
): string | null {
  return (captions.find((c) => c.default) ?? captions.find((c) => c.lang === locale) ?? captions[0])?.lang ?? null
}
