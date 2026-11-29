/**
 * Approved embed providers, mirrored from the backend (`embed_providers.py`, the source of truth: it normalises and
 * validates on save). The client copy only gives instant feedback and builds the picker.
 */
export type EmbedProviderId = "scratch" | "youtube" | "vimeo" | "geogebra" | "desmos"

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
    path: /^\/projects\/\d{1,12}(\/(embed|editor|fullscreen|remixes))?\/?$/,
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
]

export type EmbedCheck =
  | { ok: true; provider: EmbedProvider }
  | {
      ok: false
      reason: "empty" | "malformed" | "notHttps" | "unknownHost" | "badPath"
      provider?: EmbedProvider
    }

export function checkEmbedUrl(raw: string): EmbedCheck {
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
  if (!provider) return { ok: false, reason: "unknownHost" }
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
