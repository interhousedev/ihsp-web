/**
 * Play / pause and the current time of a video, the same way for a native `<video>` and for the YouTube and Vimeo
 * iframes. The iframes are driven by their documented postMessage protocols, so no third-party script is loaded
 * (the page CSP allows scripts from 'self' only).
 */
export type VideoController = {
  play: () => void
  pause: () => void
  /** Jumps to a time in seconds. */
  seek: (seconds: number) => void
  /** Shows the captions of a language where the player lets the page choose (YouTube, Vimeo); a native video uses its `<track>`s. */
  setCaptionLanguage?: (lang: string) => void
  /** Stops listening. */
  destroy: () => void
}

export type TimeListener = (seconds: number) => void
/** Called when the video is paused (by the student, a checkpoint or the end). */
export type PauseListener = () => void

export function nativeController(
  video: HTMLVideoElement,
  onTime: TimeListener,
  onPause?: PauseListener,
): VideoController {
  const listener = () => onTime(video.currentTime)
  const paused = () => onPause?.()
  video.addEventListener("timeupdate", listener)
  video.addEventListener("seeked", listener)
  video.addEventListener("pause", paused)
  return {
    play: () => void video.play().catch(() => undefined),
    pause: () => video.pause(),
    seek: (seconds) => {
      video.currentTime = seconds
      // before the metadata is loaded the assignment may be dropped: repeat it once the duration is known
      if (video.readyState < 1)
        video.addEventListener("loadedmetadata", () => (video.currentTime = seconds), { once: true })
    },
    destroy: () => {
      video.removeEventListener("timeupdate", listener)
      video.removeEventListener("seeked", listener)
      video.removeEventListener("pause", paused)
    },
  }
}

const YOUTUBE_ORIGINS = new Set(["https://www.youtube-nocookie.com", "https://www.youtube.com"])
const VIMEO_ORIGIN = "https://player.vimeo.com"

/** The origin of the frame's address when it is a YouTube origin, otherwise null. */
function youtubeOriginOf(frame: HTMLIFrameElement): string | null {
  try {
    const origin = new URL(frame.src).origin
    return YOUTUBE_ORIGINS.has(origin) ? origin : null
  } catch {
    return null
  }
}

function parse(data: unknown): Record<string, unknown> | null {
  if (typeof data === "string") {
    try {
      const value: unknown = JSON.parse(data)
      return value && typeof value === "object" ? (value as Record<string, unknown>) : null
    } catch {
      return null
    }
  }
  return data && typeof data === "object" ? (data as Record<string, unknown>) : null
}

/** YouTube IFrame API over postMessage: `listening` subscribes, `infoDelivery` carries `currentTime`. */
export function youtubeController(
  frame: HTMLIFrameElement,
  onTime: TimeListener,
  target: Window = window,
  onPause?: PauseListener,
): VideoController {
  let language: string | null = null
  // The command goes to the frame's own YouTube origin only (never "*"); without one, nothing is sent.
  const post = (message: object) => {
    const origin = youtubeOriginOf(frame)
    if (origin) frame.contentWindow?.postMessage(JSON.stringify(message), origin)
  }
  const command = (func: string, args: unknown[] = []) => post({ event: "command", func, args })
  const applyLanguage = () => {
    if (!language) return
    command("loadModule", ["captions"])
    command("setOption", ["captions", "track", { languageCode: language }])
  }
  const onMessage = (event: MessageEvent) => {
    if (!YOUTUBE_ORIGINS.has(event.origin) || event.source !== frame.contentWindow) return
    const message = parse(event.data)
    const info = message?.info as { currentTime?: unknown; playerState?: unknown } | undefined
    if (message?.event === "infoDelivery" && typeof info?.currentTime === "number") onTime(info.currentTime)
    if (message?.event === "infoDelivery" && info?.playerState === 2) onPause?.()
  }
  const onLoad = () => {
    post({ event: "listening", id: frame.id, channel: "widget" })
    applyLanguage()
  }
  target.addEventListener("message", onMessage)
  frame.addEventListener("load", onLoad)
  onLoad()
  return {
    play: () => command("playVideo"),
    pause: () => command("pauseVideo"),
    seek: (seconds) => command("seekTo", [seconds, true]),
    setCaptionLanguage: (lang) => {
      language = lang
      applyLanguage()
    },
    destroy: () => {
      target.removeEventListener("message", onMessage)
      frame.removeEventListener("load", onLoad)
    },
  }
}

/** Vimeo Player API over postMessage: subscribe to `timeupdate`, send `play` / `pause`. */
export function vimeoController(
  frame: HTMLIFrameElement,
  onTime: TimeListener,
  target: Window = window,
  onPause?: PauseListener,
): VideoController {
  let language: string | null = null
  const post = (message: object) => frame.contentWindow?.postMessage(JSON.stringify(message), VIMEO_ORIGIN)
  const applyLanguage = () => {
    if (language) post({ method: "enableTextTrack", value: { language, kind: "captions" } })
  }
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== VIMEO_ORIGIN || event.source !== frame.contentWindow) return
    const message = parse(event.data)
    if (message?.event === "ready") {
      post({ method: "addEventListener", value: "timeupdate" })
      post({ method: "addEventListener", value: "pause" })
      applyLanguage()
    }
    if (message?.event === "pause") onPause?.()
    const data = message?.data as { seconds?: unknown } | undefined
    if (message?.event === "timeupdate" && typeof data?.seconds === "number") onTime(data.seconds)
  }
  target.addEventListener("message", onMessage)
  return {
    play: () => post({ method: "play" }),
    pause: () => post({ method: "pause" }),
    seek: (seconds) => post({ method: "setCurrentTime", value: seconds }),
    setCaptionLanguage: (lang) => {
      language = lang
      applyLanguage()
    },
    destroy: () => target.removeEventListener("message", onMessage),
  }
}
