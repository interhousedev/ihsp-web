/** Required video questions hold back Next/Finish; uploaded captions draw over a YouTube embed; phone top bar layout. */
import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { LearningInteractiveVideoBlock } from "@ihsp/api"
import { server } from "@ihsp/test-utils"
import { act, screen, waitFor } from "@testing-library/react"
import { http } from "msw"
import { InteractiveVideoBlock } from "../features/player/components/interactive-video-block"
import { LearnerTopBar } from "../features/player/components/learner-topbar"
import { LessonFooter } from "../features/player/components/lesson-footer"
import { activeCue, unansweredRequired } from "../features/player/utils/interactive-video"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

describe("required gate", () => {
  it("counts required questions without an answer", () => {
    const items = [
      { id: "q1", kind: "question" as const, required: true },
      { id: "q2", kind: "question" as const, required: false },
      { id: "n1", kind: "note" as const, required: true },
      { id: "q3", kind: "question" as const, required: true },
    ]
    expect(unansweredRequired(items, {})).toBe(2)
    expect(unansweredRequired(items, { q1: {} })).toBe(1)
    expect(unansweredRequired(items, { q1: {}, q3: {} })).toBe(0)
  })

  it("disables Finish with the reason while questions are open", () => {
    renderLms(<LessonFooter previous={null} next={null} hrefFor={() => "/x"} finishHref="/my/" blocked={2} />)
    const button = screen.getByRole("button", { name: "Finish" })
    expect(button).toBeDisabled()
    expect(screen.queryByRole("link", { name: /Finish/ })).toBeNull()
    expect(screen.getByRole("status").textContent).toContain("2 left")
  })

  it("keeps the Finish link once every required question is answered", () => {
    renderLms(<LessonFooter previous={null} next={null} hrefFor={() => "/x"} finishHref="/done" blocked={0} />)
    expect(screen.getByRole("link", { name: /Finish/ }).getAttribute("href")).toBe("/done")
  })
})

describe("caption overlay", () => {
  it("finds the cue at a time", () => {
    const cues = [
      { start: 1, end: 3, text: "One" },
      { start: 4, end: 6, text: "Two" },
    ]
    expect(activeCue(cues, 0.5)).toBeNull()
    expect(activeCue(cues, 2)?.text).toBe("One")
    expect(activeCue(cues, 3.5)).toBeNull()
    expect(activeCue(cues, 5)?.text).toBe("Two")
  })

  it("draws uploaded captions over a YouTube embed, synced to its time, with a CC toggle", async () => {
    server.use(
      http.get("https://www.youtube-nocookie.com/*", () => new Response("<html></html>")),
      http.get("http://localhost/", () => new Response("")),
      http.get("https://cdn.test/en.vtt", () => new Response("WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nHello there\n")),
      http.get("https://cdn.test/ru.vtt", () => new Response("WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nПривет\n")),
    )
    const block: LearningInteractiveVideoBlock = {
      id: "iv",
      type: "interactive_video",
      source: "link",
      url: "https://youtu.be/dQw4w9WgXcQ",
      file_id: null,
      caption: "",
      interactions: [],
      passed: false,
      captions: [
        { lang: "en", label: "English", file_id: "f1", url: "https://cdn.test/en.vtt", default: true },
        { lang: "ru", label: "Русский", file_id: "f2", url: "https://cdn.test/ru.vtt", default: false },
      ],
    }
    const { container, user } = renderLms(
      <InteractiveVideoBlock block={block} courseId="c1" stepId="s1" slug={null} preview />,
    )
    const frame = container.querySelector("iframe")!
    Object.defineProperty(frame, "contentWindow", { value: { postMessage: () => undefined }, configurable: true })
    const source = frame.contentWindow as unknown as MessageEventSource
    const tick = (currentTime: number) =>
      act(() => {
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://www.youtube-nocookie.com",
            source,
            data: JSON.stringify({ event: "infoDelivery", info: { currentTime } }),
          }),
        )
      })
    tick(1)
    expect(container.querySelector("[data-caption-overlay]")).toBeNull()
    await waitFor(() => {
      tick(2.5)
      expect(screen.getByText("Hello there")).toBeTruthy()
    })
    await user.click(screen.getByRole("button", { name: "RU" }))
    expect(await screen.findByText("Привет")).toBeTruthy()

    await user.click(screen.getByRole("button", { name: "Captions" }))
    expect(container.querySelector("[data-caption-overlay]")).toBeNull()
  })
})

describe("phone top bar", () => {
  it("keeps the language control out of the top bar on phones", () => {
    const { container } = renderLms(
      <LearnerTopBar strip={<div>strip</div>} tools={<span>LANG</span>} onOpenContents={() => undefined} />,
    )
    const header = container.querySelector("header")!
    expect(header.querySelector(".md\\:flex")?.textContent).toBe("LANG")
    expect(container.querySelector("[data-topbar-tools]")).toBeNull()
  })
})
