/**
 * The `<iframe>`s of a text block, decided before the HTML reaches the DOM. The server sanitizer keeps only
 * `src` (https), `title` and `height`; the reader decides per frame whether it plays (sandboxed, lazy, in a responsive
 * wrapper) or becomes a link card. Without a gate every frame becomes a link: nothing is framed by default.
 */

export type FrameAction = { href: string; label: string }

export type FrameDecision =
  | { kind: "frame"; src: string; sandbox: string }
  | {
      kind: "link"
      /** The card heading (e.g. "External page"). */
      label: string
      /** A line under the link (shown to authors: why the page is not framed). */
      note?: string
      /** Extra links (e.g. "Open in TurboWarp editor"). */
      actions?: FrameAction[]
    }

/** Decides one frame by its `src` (an absolute https URL). */
export type FrameGate = (src: string) => FrameDecision

const FRAME_ALLOW = "fullscreen; autoplay; encrypted-media; picture-in-picture; clipboard-write"

function httpsUrl(raw: string): URL | null {
  try {
    const url = new URL(raw)
    return url.protocol === "https:" ? url : null
  } catch {
    return null
  }
}

function linkCard(doc: Document, url: URL | null, raw: string, decision: Extract<FrameDecision, { kind: "link" }>) {
  const card = doc.createElement("div")
  card.setAttribute("data-embed-link", "")
  card.className = "ihsp-embed-link"
  const label = doc.createElement("p")
  label.className = "ihsp-embed-link-label"
  label.textContent = decision.label
  card.append(label)
  const links = url ? [{ href: url.href, label: url.host + url.pathname.replace(/\/$/, "") }] : []
  for (const action of decision.actions ?? []) if (httpsUrl(action.href)) links.push(action)
  for (const item of links) {
    const anchor = doc.createElement("a")
    anchor.href = item.href
    anchor.textContent = item.label
    anchor.target = "_blank"
    anchor.rel = "noopener noreferrer nofollow"
    card.append(anchor)
  }
  if (!url) card.append(doc.createTextNode(raw))
  if (decision.note) {
    const note = doc.createElement("p")
    note.className = "ihsp-embed-link-note"
    note.setAttribute("data-embed-note", "")
    note.textContent = decision.note
    card.append(note)
  }
  return card
}

function framed(doc: Document, source: HTMLIFrameElement, src: string, sandbox: string) {
  const frame = doc.createElement("iframe")
  frame.src = src
  frame.setAttribute("sandbox", sandbox)
  frame.setAttribute("loading", "lazy")
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin")
  frame.setAttribute("allow", FRAME_ALLOW)
  frame.setAttribute("allowfullscreen", "")
  frame.title = source.getAttribute("title") || new URL(src).host
  frame.className = "ihsp-embed-frame"
  const wrapper = doc.createElement("div")
  wrapper.setAttribute("data-embed-frame", "")
  wrapper.className = "ihsp-embed"
  const height = Number.parseInt(source.getAttribute("height") ?? "", 10)
  // An explicit height (an editor, a tall page) is kept; otherwise the frame is a 16:9 player.
  if (Number.isFinite(height) && height >= 120 && height <= 2000) wrapper.style.height = `${height}px`
  else wrapper.style.aspectRatio = "16 / 9"
  wrapper.append(frame)
  return wrapper
}

/** Rewrites every `<iframe>` of `html` through `gate` (all become link cards without one). */
export function gateFrames(html: string, gate?: FrameGate): string {
  if (!html.includes("<iframe") || typeof DOMParser === "undefined") return html
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html")
  const frames = [...doc.body.querySelectorAll("iframe")]
  if (frames.length === 0) return html
  for (const frame of frames) {
    const raw = frame.getAttribute("src") ?? ""
    const url = httpsUrl(raw)
    const decision: FrameDecision =
      url && gate ? gate(url.href) : { kind: "link", label: frame.getAttribute("title") || "" }
    const replacement =
      decision.kind === "frame" && httpsUrl(decision.src)
        ? framed(doc, frame, decision.src, decision.sandbox)
        : linkCard(doc, url, raw, decision.kind === "link" ? decision : { kind: "link", label: "" })
    // A frame inside a paragraph would split it; the wrapper replaces the paragraph when it holds nothing else.
    const parent = frame.parentElement
    if (
      parent &&
      parent !== doc.body &&
      parent.tagName === "P" &&
      parent.textContent?.trim() === "" &&
      parent.children.length === 1
    )
      parent.replaceWith(replacement)
    else frame.replaceWith(replacement)
  }
  return doc.body.innerHTML
}
