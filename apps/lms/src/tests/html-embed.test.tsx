import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { LearningHtmlBlock } from "@ihsp/api"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { HtmlBlock } from "../features/player/components/html-block"
import { checkEmbedUrl } from "../features/player/utils/embed-providers"
import { HtmlBlockEditor } from "../features/step-editor/components/html-block-editor"
import { newHtmlBlock, type HtmlBlock as AuthorBlock } from "../features/step-editor/utils/content-ops"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

const embed: LearningHtmlBlock = {
  id: "e1",
  type: "html",
  title: "Maze",
  source: "embed",
  package_id: "",
  entry: "index.html",
  embed_url: "https://scratch.mit.edu/projects/10015059/embed",
  open_url: "https://scratch.mit.edu/projects/10015059/editor/",
  frame_origin: "https://scratch.mit.edu",
  allowed_sources: [],
  height_px: 480,
  allow_fullscreen: false,
  graded: false,
  passed: false,
}

describe("embed URL check", () => {
  it("recognises provider pages and explains the rest", () => {
    expect(checkEmbedUrl("https://scratch.mit.edu/projects/10015059/")).toMatchObject({ ok: true })
    expect(checkEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toMatchObject({ ok: true })
    expect(checkEmbedUrl("https://scratch.mit.edu/users/x/")).toMatchObject({
      ok: false,
      reason: "badPath",
    })
    expect(checkEmbedUrl("https://evil.example/projects/1")).toMatchObject({
      ok: false,
      reason: "unknownHost",
    })
    expect(checkEmbedUrl("nope")).toMatchObject({
      ok: false,
      reason: "malformed",
    })
    expect(checkEmbedUrl("")).toMatchObject({ ok: false, reason: "empty" })
  })
})

describe("HTML block player, embed mode", () => {
  it("frames the embed player and always links out; Scratch says so", async () => {
    const { container } = renderLms(<HtmlBlock block={embed} courseId="c" stepId="s" mode="learn" slug={null} />)
    const frame = container.querySelector("iframe")!
    expect(frame.getAttribute("src")).toBe("https://scratch.mit.edu/projects/10015059/embed")
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin allow-popups")
    expect(frame.getAttribute("loading")).toBe("lazy")
    expect(frame.getAttribute("title")).toBe("Maze")
    const link = await screen.findByRole("link", { name: "Open in Scratch" })
    expect(link.getAttribute("href")).toBe("https://scratch.mit.edu/projects/10015059/editor/")
    expect(link.getAttribute("target")).toBe("_blank")
  })

  it("uses the generic label for other providers", async () => {
    renderLms(
      <HtmlBlock
        block={{
          ...embed,
          embed_url: "https://www.desmos.com/calculator/abcd1234?embed",
          open_url: "https://www.desmos.com/calculator/abcd1234",
          frame_origin: "https://www.desmos.com",
        }}
        courseId="c"
        stepId="s"
        mode="learn"
        slug={null}
      />,
    )
    expect(await screen.findByRole("link", { name: "Open in new tab" })).toBeTruthy()
  })
})

function Harness({ initial }: { initial: AuthorBlock }) {
  const [block, setBlock] = useState(initial)
  return (
    <>
      <HtmlBlockEditor block={block} onChange={setBlock} />
      <output data-testid="state">{JSON.stringify(block)}</output>
    </>
  )
}

describe("HTML block editor", () => {
  it("toggles to Embed URL, validates the link and keeps it", async () => {
    const user = userEvent.setup()
    renderLms(<Harness initial={newHtmlBlock()} />)
    expect(screen.getByText("Upload widget")).toBeTruthy()
    await user.click(screen.getByRole("radio", { name: "Embed URL" }))
    expect(screen.queryByText("Upload widget")).toBeNull()
    const input = screen.getByLabelText("Embed link")
    await user.type(input, "https://evil.example/x")
    expect(await screen.findByText(/Ask an admin to approve https:\/\/evil\.example/)).toBeTruthy()
    await user.clear(input)
    await user.type(input, "https://scratch.mit.edu/projects/10015059/")
    expect(screen.getByText("Scratch link recognised")).toBeTruthy()
    expect(JSON.parse(screen.getByTestId("state").textContent!)).toMatchObject({
      source: "embed",
      embed_url: "https://scratch.mit.edu/projects/10015059/",
    })
  })

  it("lets an upload widget nest allowed sources", async () => {
    const user = userEvent.setup()
    renderLms(<Harness initial={newHtmlBlock()} />)
    await user.click(screen.getByRole("checkbox", { name: "Scratch" }))
    expect(JSON.parse(screen.getByTestId("state").textContent!).allowed_sources).toEqual(["https://scratch.mit.edu"])
    await user.click(screen.getByRole("checkbox", { name: "Scratch" }))
    expect(JSON.parse(screen.getByTestId("state").textContent!).allowed_sources).toEqual([])
  })
})
