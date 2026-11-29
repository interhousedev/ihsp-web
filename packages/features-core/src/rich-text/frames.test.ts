import { describe, expect, it } from "bun:test"
import { gateFrames, type FrameGate } from "./frames"

const gate: FrameGate = (src) =>
  src.startsWith("https://ok.example/")
    ? { kind: "frame", src, sandbox: "allow-scripts allow-same-origin" }
    : {
        kind: "link",
        label: "External page",
        note: "Ask an admin",
        actions: [{ href: "https://alt.example/", label: "Alt" }],
      }

function parse(html: string) {
  return new DOMParser().parseFromString(html, "text/html").body
}

describe("gateFrames", () => {
  it("frames an allowed iframe in a sandboxed responsive wrapper", () => {
    const body = parse(gateFrames('<p><iframe src="https://ok.example/a" onload="x()"></iframe></p>', gate))
    const wrap = body.querySelector("[data-embed-frame]")!
    expect(wrap.parentElement).toBe(body)
    const frame = wrap.querySelector("iframe")!
    expect(frame.getAttribute("src")).toBe("https://ok.example/a")
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin")
    expect(frame.getAttribute("loading")).toBe("lazy")
    expect(frame.getAttribute("referrerpolicy")).toBe("strict-origin-when-cross-origin")
    expect(frame.hasAttribute("allowfullscreen")).toBe(true)
    expect(frame.hasAttribute("onload")).toBe(false)
  })

  it("turns any other iframe into a link card with the note and actions", () => {
    const body = parse(gateFrames('<iframe src="https://evil.example/x"></iframe>', gate))
    expect(body.querySelector("iframe")).toBeNull()
    const links = [...body.querySelectorAll("[data-embed-link] a")]
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://evil.example/x", "https://alt.example/"])
    expect(links[0]!.getAttribute("rel")).toContain("noopener")
    expect(body.querySelector("[data-embed-note]")?.textContent).toBe("Ask an admin")
  })

  it("links every iframe without a gate and every non-https iframe", () => {
    expect(parse(gateFrames('<iframe src="https://ok.example/a"></iframe>')).querySelector("iframe")).toBeNull()
    expect(parse(gateFrames('<iframe src="javascript:alert(1)"></iframe>', gate)).querySelector("iframe")).toBeNull()
  })

  it("leaves HTML without iframes unchanged", () => {
    expect(gateFrames("<p>Hi</p>", gate)).toBe("<p>Hi</p>")
  })
})
