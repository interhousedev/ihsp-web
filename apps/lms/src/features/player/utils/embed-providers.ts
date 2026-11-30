/**
 * Approved embed providers, mirrored from the backend (`embed_providers.py`, the source of truth: it normalises and
 * validates on save). The client copy only gives instant feedback and builds the picker.
 */
export type EmbedProviderId = "scratch" | "youtube" | "vimeo" | "geogebra" | "desmos" | "turbowarp" | "custom"

/** The sandbox of a framed page: its own origin (players need storage), scripts, popups and forms; never top navigation. */
export const FRAME_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-forms"

export type EmbedProvider = {
  id: EmbedProviderId
  label: string
  /** The origin a frame loads from (what `allowed_sources` holds). */
  origin: string
  hosts: string[]
  path: RegExp
  /** Extra permissions the provider's player needs (appended to the base sandbox). */
  sandbox: string
}

export const EMBED_PROVIDERS: EmbedProvider[] = [
  {
    id: "scratch",
    label: "Scratch",
    origin: "https://scratch.mit.edu",
    hosts: ["scratch.mit.edu", "www.scratch.mit.edu"],
    path: /^\/projects\/(\d{1,12}(\/(embed|editor|fullscreen|remixes))?|editor)\/?$/,
    sandbox: "allow-scripts allow-same-origin allow-popups",
  },
  {
    id: "youtube",
    label: "YouTube",
    origin: "https://www.youtube-nocookie.com",
    hosts: [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtube-nocookie.com",
      "www.youtube-nocookie.com",
      "youtu.be",
    ],
    path: /^\/(watch|embed\/[\w-]{11}|shorts\/[\w-]{11}|live\/[\w-]{11}|v\/[\w-]{11}|[\w-]{11})\/?$/,
    sandbox: "allow-scripts allow-same-origin allow-popups",
  },
  {
    id: "vimeo",
    label: "Vimeo",
    origin: "https://player.vimeo.com",
    hosts: ["vimeo.com", "www.vimeo.com", "player.vimeo.com"],
    path: /^\/(video\/)?\d{1,12}(\/[0-9a-f]{6,20})?\/?$/,
    sandbox: "allow-scripts allow-same-origin allow-popups",
  },
  {
    id: "geogebra",
    label: "GeoGebra",
    origin: "https://www.geogebra.org",
    hosts: ["geogebra.org", "www.geogebra.org"],
    path: /^\/(m|calculator|classic|graphing|geometry|3d|material\/iframe\/id)\/[A-Za-z0-9]{4,20}(\/.*)?$/,
    sandbox: "allow-scripts allow-same-origin allow-popups",
  },
  {
    id: "desmos",
    label: "Desmos",
    origin: "https://www.desmos.com",
    hosts: ["desmos.com", "www.desmos.com"],
    path: /^\/calculator\/[A-Za-z0-9]{4,20}\/?$/,
    sandbox: "allow-scripts allow-same-origin allow-popups",
  },
  {
    id: "turbowarp",
    label: "TurboWarp",
    origin: "https://turbowarp.org",
    hosts: ["turbowarp.org", "www.turbowarp.org"],
    path: /^\/(\d{1,12}(\/(embed|editor|fullscreen))?|editor)?\/?$/,
    // The editor saves projects to the learner's computer.
    sandbox: `${FRAME_SANDBOX} allow-downloads`,
  },
]

export type EmbedCheck =
  | { ok: true; provider: EmbedProvider }
  | {
      ok: false
      reason: "empty" | "malformed" | "notHttps" | "unknownHost" | "badPath" | "notApproved"
      provider?: EmbedProvider
      /** The origin an administrator would have to approve (`notApproved`). */
      origin?: string
    }

/**
 * Checks an embed URL. A page of another host is accepted when its https origin is in `approved` (the runtime list of
 * `GET /v1/lms/embed-origins`); otherwise it is `notApproved` (https) or `unknownHost`.
 */
export function checkEmbedUrl(raw: string, approved?: ReadonlySet<string>): EmbedCheck {
  const value = raw.trim()
  if (!value) return { ok: false, reason: "empty" }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return { ok: false, reason: "malformed" }
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.port) return { ok: false, reason: "notHttps" }
  const host = url.hostname.toLowerCase()
  const provider = EMBED_PROVIDERS.find((p) => p.hosts.includes(host))
  if (!provider) {
    if (url.protocol !== "https:" || !approved) return { ok: false, reason: "unknownHost" }
    if (!approved.has(url.origin)) return { ok: false, reason: "notApproved", origin: url.origin }
    return {
      ok: true,
      provider: {
        id: "custom",
        label: url.host,
        origin: url.origin,
        hosts: [host],
        path: /^/,
        sandbox: FRAME_SANDBOX,
      },
    }
  }
  const path = url.pathname || "/"
  const watch = provider.id === "youtube" && path.replace(/\/$/, "") === "/watch" && url.searchParams.has("v")
  if (!provider.path.test(path) || (provider.id === "youtube" && path.replace(/\/$/, "") === "/watch" && !watch))
    return { ok: false, reason: "badPath", provider }
  return { ok: true, provider }
}

/** The frame sandbox for an embed: the provider's, looked up by the frame origin the server returned. */
export function embedSandbox(frameOrigin: string): string {
  return (
    EMBED_PROVIDERS.find((p) => p.origin === frameOrigin)?.sandbox ?? "allow-scripts allow-same-origin allow-popups"
  )
}

export function openLabelKey(frameOrigin: string): "openInScratch" | "openInNewTab" {
  return frameOrigin === "https://scratch.mit.edu" ? "openInScratch" : "openInNewTab"
}

const SCRATCH_EDITOR = /^\/projects\/(?:(\d{1,12})\/)?editor\/?$/
const TURBOWARP_EDITOR = /^\/(?:(\d{1,12})\/)?editor\/?$/

/** The project id of an editor page, or `undefined`; `null` when the URL is no editor page. */
function editorProject(raw: string): string | undefined | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  const match = ["scratch.mit.edu", "www.scratch.mit.edu"].includes(url.hostname)
    ? SCRATCH_EDITOR.exec(url.pathname)
    : url.hostname === "turbowarp.org"
      ? TURBOWARP_EDITOR.exec(url.pathname)
      : null
  return match ? match[1] : null
}

/**
 * A Scratch or TurboWarp editor page. Neither can be framed: Scratch sends `X-Frame-Options: SAMEORIGIN` and
 * TurboWarp shows "Invalid TurboWarp Embed" inside a frame, so such a page is only linked.
 */
export function isScratchEditorUrl(raw: string): boolean {
  return editorProject(raw) !== null
}

/** The TurboWarp editor of an editor page, opened in a new tab: the same project, or an empty editor. */
export function turbowarpEditorUrl(raw: string): string {
  const id = editorProject(raw)
  return id ? `https://turbowarp.org/${id}/editor` : "https://turbowarp.org/editor"
}

/** The playable TurboWarp project of an editor page (which may be framed), or `null` without a project id. */
export function turbowarpPlayerUrl(raw: string): string | null {
  const id = editorProject(raw)
  return id ? `https://turbowarp.org/${id}/embed` : null
}

/** The origins of the built-in providers (approved without the runtime list). */
export const BUILTIN_ORIGINS: ReadonlySet<string> = new Set(EMBED_PROVIDERS.map((p) => p.origin))

/** The sandbox of a frame from `origin`: the provider's (TurboWarp adds downloads), else the shared one. */
export function frameSandbox(origin: string): string {
  const provider = EMBED_PROVIDERS.find((p) => p.origin === origin)
  return provider?.id === "turbowarp" ? provider.sandbox : FRAME_SANDBOX
}
