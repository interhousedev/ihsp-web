import { Node, mergeAttributes } from "@tiptap/react"
import { EMBED_PROVIDERS, frameSandbox } from "../../player/utils/embed-providers"

/** Provider pages an author pastes, turned into their embed address (the server does the same on save). */
const TO_EMBED: { host: RegExp; path: RegExp; embed: (match: RegExpMatchArray, url: URL) => string }[] = [
  {
    host: /^(www\.)?scratch\.mit\.edu$/,
    path: /^\/projects\/(\d{1,12})\/?(fullscreen\/?)?$/,
    embed: (m) => `https://scratch.mit.edu/projects/${m[1]}/embed`,
  },
  {
    host: /^(www\.|m\.)?youtube\.com$/,
    path: /^\/watch\/?$/,
    embed: (_m, url) => `https://www.youtube-nocookie.com/embed/${url.searchParams.get("v") ?? ""}`,
  },
  { host: /^youtu\.be$/, path: /^\/([\w-]{6,20})\/?$/, embed: (m) => `https://www.youtube-nocookie.com/embed/${m[1]}` },
  { host: /^turbowarp\.org$/, path: /^\/(\d{1,12})\/?$/, embed: (m) => `https://turbowarp.org/${m[1]}/embed` },
  { host: /^vimeo\.com$/, path: /^\/(\d{1,12})\/?$/, embed: (m) => `https://player.vimeo.com/video/${m[1]}` },
]

/**
 * The frame address in what an author pasted: `<iframe src>` embed code or a plain https address; a provider page
 * becomes its embed address. `null` when there is no usable https address.
 */
export function embedSrcFrom(input: string): string | null {
  const text = input.trim()
  let raw = text
  if (/^<iframe[\s>]/i.test(text)) {
    // Read `src` of the opening tag as text ("…", '…' or unquoted); no HTML is parsed.
    const match = text.match(/^<iframe\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i)
    raw = (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").replace(/&amp;/gi, "&")
  }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null
  for (const rule of TO_EMBED) {
    const match = rule.host.test(url.hostname) ? url.pathname.match(rule.path) : null
    if (match) return rule.embed(match, url)
  }
  return url.href
}

/**
 * An embedded page in a text block, stored as `<iframe src title height>` (the attributes the sanitizer keeps).
 * The editor shows it in a sandboxed preview frame; the lesson decides whether learners get the frame or a link.
 */
export const EmbedFrame = Node.create({
  name: "embedFrame",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      title: { default: null },
      height: {
        default: null,
        parseHTML: (el) => {
          const value = Number(el.getAttribute("height"))
          return value >= 100 && value <= 2000 ? value : null
        },
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: "iframe[src]",
        getAttrs: (el) => (/^https:\/\//i.test((el as HTMLElement).getAttribute("src") ?? "") ? null : false),
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ["iframe", mergeAttributes(HTMLAttributes)]
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div")
      dom.className = "ihsp-embed"
      dom.dataset.embedPreview = ""
      const src = String(node.attrs.src)
      dom.style.aspectRatio = node.attrs.height ? "" : "16 / 9"
      if (node.attrs.height) dom.style.height = `${node.attrs.height}px`
      const frame = document.createElement("iframe")
      frame.src = src
      frame.className = "ihsp-embed-frame"
      frame.title = String(node.attrs.title ?? src)
      frame.loading = "lazy"
      frame.referrerPolicy = "strict-origin-when-cross-origin"
      frame.setAttribute("sandbox", frameSandbox(new URL(src).origin))
      dom.append(frame)
      return { dom }
    }
  },
})
