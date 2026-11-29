import type { FrameGate } from "@ihsp/features-core/rich-text"
import { BUILTIN_ORIGINS, frameSandbox, isScratchEditorUrl, turbowarpEditorUrl } from "./embed-providers"

export type FrameGateCopy = {
  /** Card heading of a page that is not framed. */
  external: string
  /** Author note: the origin is not on the approved list ({origin} filled in). */
  notApproved: (origin: string) => string
  /** Author note: Scratch does not allow its editor in a frame. */
  scratchEditor: string
  /** The TurboWarp editor link offered instead of the Scratch editor. */
  openTurbowarp: string
}

/**
 * The frame gate of text blocks: a built-in provider or an approved origin plays in a sandbox; the Scratch editor
 * (which refuses framing) and every other page become a link card. Authors also see why.
 */
export function makeFrameGate(approved: ReadonlySet<string>, copy: FrameGateCopy, author: boolean): FrameGate {
  return (src) => {
    const origin = new URL(src).origin
    if (isScratchEditorUrl(src))
      return {
        kind: "link",
        label: copy.external,
        note: author ? copy.scratchEditor : undefined,
        actions: [{ href: turbowarpEditorUrl(src), label: copy.openTurbowarp }],
      }
    if (BUILTIN_ORIGINS.has(origin) || approved.has(origin))
      return { kind: "frame", src, sandbox: frameSandbox(origin) }
    return { kind: "link", label: copy.external, note: author ? copy.notApproved(origin) : undefined }
  }
}
