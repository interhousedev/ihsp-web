import { describe, expect, it } from "bun:test"
import { Editor } from "@tiptap/react"
import { StarterKit } from "@tiptap/starter-kit"
import {
  BUILTIN_ORIGINS,
  checkEmbedUrl,
  isScratchEditorUrl,
  turbowarpEditorUrl,
  turbowarpPlayerUrl,
} from "../features/player/utils/embed-providers"
import { makeFrameGate } from "../features/player/utils/frame-gate"
import { EmbedFrame, embedSrcFrom } from "../features/step-editor/utils/embed-frame"

const copy = {
  external: "External page",
  notApproved: (origin: string) => `approve ${origin}`,
  scratchEditor: "scratch editor",
  openTurbowarp: "TurboWarp",
}
const approved = new Set([...BUILTIN_ORIGINS, "https://phet.colorado.edu"])

describe("frame gate", () => {
  const author = makeFrameGate(approved, copy, true)
  const student = makeFrameGate(approved, copy, false)

  it("frames built-in providers, TurboWarp with downloads, and approved sites", () => {
    expect(author("https://www.youtube-nocookie.com/embed/abc")).toMatchObject({ kind: "frame" })
    const tw = author("https://turbowarp.org/123/embed")
    expect(tw.kind === "frame" && tw.sandbox).toContain("allow-downloads")
    expect(author("https://phet.colorado.edu/sims/x.html")).toMatchObject({ kind: "frame" })
  })

  it("links unapproved sites; only authors see why", () => {
    expect(author("https://evil.example/")).toEqual({
      kind: "link",
      label: "External page",
      note: "approve https://evil.example",
    })
    expect(student("https://evil.example/")).toMatchObject({ kind: "link", note: undefined })
  })

  it("links the Scratch and TurboWarp editors, offering TurboWarp and its playable project", () => {
    const decision = student("https://scratch.mit.edu/projects/123/editor/")
    expect(decision).toMatchObject({
      kind: "link",
      actions: [{ href: "https://turbowarp.org/123/editor", label: "TurboWarp" }],
    })
    expect(student("https://turbowarp.org/editor")).toMatchObject({ kind: "link" })
    expect(isScratchEditorUrl("https://scratch.mit.edu/projects/editor/?tutorial=getStarted")).toBe(true)
    expect(isScratchEditorUrl("https://turbowarp.org/123/editor")).toBe(true)
    expect(isScratchEditorUrl("https://turbowarp.org/123/embed")).toBe(false)
    expect(turbowarpEditorUrl("https://scratch.mit.edu/projects/editor/")).toBe("https://turbowarp.org/editor")
    expect(turbowarpPlayerUrl("https://scratch.mit.edu/projects/123/editor/")).toBe("https://turbowarp.org/123/embed")
    expect(turbowarpPlayerUrl("https://turbowarp.org/editor")).toBeNull()
  })
})

describe("checkEmbedUrl", () => {
  it("accepts TurboWarp and the bare Scratch editor", () => {
    expect(checkEmbedUrl("https://turbowarp.org/123/embed").ok).toBe(true)
    expect(checkEmbedUrl("https://scratch.mit.edu/projects/editor/").ok).toBe(true)
  })

  it("asks to approve an unknown https site", () => {
    expect(checkEmbedUrl("https://evil.example/x", approved)).toMatchObject({
      ok: false,
      reason: "notApproved",
      origin: "https://evil.example",
    })
    expect(checkEmbedUrl("https://phet.colorado.edu/x", approved).ok).toBe(true)
  })
})

describe("editor embed node", () => {
  it("turns pasted embed code and provider pages into frame addresses", () => {
    expect(embedSrcFrom('<iframe width="560" src="https://www.youtube.com/watch?v=abc123"></iframe>')).toBe(
      "https://www.youtube-nocookie.com/embed/abc123",
    )
    expect(embedSrcFrom("https://scratch.mit.edu/projects/10015059/")).toBe(
      "https://scratch.mit.edu/projects/10015059/embed",
    )
    expect(embedSrcFrom("https://www.desmos.com/calculator/abc")).toBe("https://www.desmos.com/calculator/abc")
    expect(embedSrcFrom("http://example.org/")).toBeNull()
    expect(embedSrcFrom("not a link")).toBeNull()
  })

  it("keeps a pasted iframe and drops non-https ones", () => {
    const editor = new Editor({
      extensions: [StarterKit, EmbedFrame],
      content:
        '<p>Hi</p><iframe src="https://www.desmos.com/calculator/abc" height="400" onload="x()"></iframe><iframe src="javascript:1"></iframe>',
    })
    const html = editor.getHTML()
    expect(html).toContain('<iframe src="https://www.desmos.com/calculator/abc"')
    expect(html).toContain('height="400"')
    expect(html).not.toContain("onload")
    expect(html).not.toContain("javascript:")
    editor.commands.insertContent({ type: "embedFrame", attrs: { src: "https://turbowarp.org/editor" } })
    expect(editor.getHTML()).toContain('src="https://turbowarp.org/editor"')
    editor.destroy()
  })
})
