import { describe, expect, it, setDefaultTimeout } from "bun:test"
import type { LearningInteraction, LearningInteractiveVideoBlock } from "@ihsp/api"
import { server } from "@ihsp/test-utils"
import { act, fireEvent, screen, waitFor } from "@testing-library/react"
import { http } from "msw"
import { InteractiveVideoBlock } from "../features/player/components/interactive-video-block"
import { parseVtt, requiredProgress, seekBlocker } from "../features/player/utils/interactive-video"
import { renderLms } from "./helpers"

setDefaultTimeout(60_000)

function question(
  id: string,
  at_sec: number,
  text: string,
  extra: Partial<LearningInteraction> = {},
): LearningInteraction {
  return {
    id,
    at_sec,
    kind: "question",
    text,
    url: "",
    multiple: false,
    points: 1,
    required: true,
    pause: true,
    options: [
      { id: "a", text: `Alpha ${id}` },
      { id: "b", text: `Beta ${id}` },
    ],
    ...extra,
  }
}

function block(
  interactions: LearningInteraction[],
  extra: Partial<LearningInteractiveVideoBlock> = {},
): LearningInteractiveVideoBlock {
  return {
    id: "iv",
    type: "interactive_video",
    source: "link",
    url: "https://cdn.test/a.mp4",
    file_id: null,
    caption: "",
    interactions,
    passed: false,
    ...extra,
  }
}

function mount(value: LearningInteractiveVideoBlock) {
  server.use(http.get("*/v1/lms/courses/c1/steps/s1", () => Response.json({ step_id: "s1", blocks: [] })))
  const view = renderLms(<InteractiveVideoBlock block={value} courseId="c1" stepId="s1" slug={null} preview={false} />)
  const video = view.container.querySelector("video")!
  const seeks: number[] = []
  let time = 0
  Object.defineProperty(video, "currentTime", {
    get: () => time,
    set: (value: number) => {
      time = value
      seeks.push(value)
    },
    configurable: true,
  })
  video.pause = () => undefined
  video.play = () => Promise.resolve()
  // the player reports the time of a `timeupdate`; a test sets it without recording a seek
  const at = (seconds: number) =>
    act(() => {
      time = seconds
      fireEvent.timeUpdate(video)
    })
  return { ...view, video, seeks, at }
}

const served = { option_ids: ["a"], correct: true }

describe("checkpoint model", () => {
  const items = [question("q1", 10, "One"), question("q2", 20, "Two", { required: false })]

  it("blocks a forward jump past an unanswered required question only", () => {
    expect(seekBlocker(items, 0, 30, new Set())?.id).toBe("q1")
    expect(seekBlocker(items, 0, 30, new Set(["q1"]))).toBeNull()
    // normal playback is not a jump
    expect(seekBlocker(items, 9.8, 10.1, new Set())).toBeNull()
    // a backward seek never blocks
    expect(seekBlocker(items, 30, 2, new Set())).toBeNull()
    // the open question stays the blocker while the time is past it
    expect(seekBlocker(items, 12, 40, new Set(), "q1")?.id).toBe("q1")
  })

  it("counts the answered required questions", () => {
    expect(requiredProgress(items, new Set(["q1", "q2"]))).toEqual({ answered: 1, total: 1 })
    expect(requiredProgress([...items, { ...items[0]!, id: "n", kind: "note" }], new Set())).toEqual({
      answered: 0,
      total: 1,
    })
  })

  it("reads the cues of a WebVTT file", () => {
    const cues = parseVtt(
      "WEBVTT\n\n1\n00:00:01.500 --> 00:00:03.000\nHello <b>world</b>\n\n01:02.000 --> 01:04.000\nBye\n",
    )
    expect(cues).toEqual([
      { start: 1.5, end: 3, text: "Hello world" },
      { start: 62, end: 64, text: "Bye" },
    ])
  })
})

describe("interactive video checkpoints", () => {
  it("snaps a seek past an unanswered required checkpoint back to it", async () => {
    const { at, seeks } = mount(block([question("q1", 10, "Which one?")]))
    expect(screen.getByText("0 of 1 required answered")).toBeTruthy()
    expect(screen.getAllByText("Required").length).toBeGreaterThan(0)

    at(30)
    expect(await screen.findByText("Which one?", { selector: "p" })).toBeTruthy()
    expect(seeks).toEqual([10])
    // a required question cannot be left unanswered
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull()

    // dragging further while it is open snaps back again
    at(40)
    await waitFor(() => expect(seeks).toEqual([10, 10]))
  })

  it("lets an optional checkpoint be skipped by seeking", async () => {
    const { at, seeks } = mount(block([question("q1", 10, "Maybe?", { required: false })]))
    at(30)
    expect(seeks).toEqual([])
    expect(screen.queryByText("Maybe?", { selector: "p" })).toBeNull()
    expect(screen.queryByText(/required answered/)).toBeNull()
  })

  it("does not prompt again for a question the server already has an answer to", async () => {
    const { at, seeks } = mount(block([question("q1", 10, "Which one?")], { answers: { q1: served } }))
    expect(screen.getByText("All required questions answered")).toBeTruthy()
    at(30)
    expect(seeks).toEqual([])
    expect(screen.queryByText("Which one?", { selector: "p" })).toBeNull()
  })

  it("shows completion only after every required question is answered, with the feedback", async () => {
    server.use(
      http.post("*/v1/lms/steps/s1/blocks/iv/interactions/:id/answer", async ({ request, params }) => {
        const { option_ids } = (await request.json()) as { option_ids: string[] }
        return Response.json({
          answer: { option_ids, correct: false },
          correct_option_ids: ["b"],
          feedback: `Because of ${String(params.id)}`,
          option_feedback: { a: "Option a is a trap" },
          result: { score: 0, max_score: 2, completed: false },
        })
      }),
    )
    const { at, user } = mount(block([question("q1", 10, "First?"), question("q2", 20, "Second?")]))
    expect(screen.getByText("0 of 2 required answered")).toBeTruthy()
    expect(screen.queryByText("All required questions answered")).toBeNull()

    at(10.1)
    await screen.findByText("First?", { selector: "p" })
    await user.click(screen.getByLabelText("Alpha q1"))
    await user.click(screen.getByRole("button", { name: "Answer" }))
    // a wrong answer still counts as answered; the feedback of the question and of the option shows
    expect(await screen.findByText("Because of q1")).toBeTruthy()
    expect(screen.getByText("Option a is a trap")).toBeTruthy()
    expect(screen.getByText("1 of 2 required answered")).toBeTruthy()
    expect(screen.queryByText("All required questions answered")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Continue" }))

    at(20.1)
    await screen.findByText("Second?", { selector: "p" })
    await user.click(screen.getByLabelText("Beta q2"))
    await user.click(screen.getByRole("button", { name: "Answer" }))
    expect(await screen.findByText("All required questions answered")).toBeTruthy()
    expect(screen.queryByText(/required answered$/)).toBeNull()
  })

  it("resumes from the saved position and saves it on pause", async () => {
    let saved: unknown = null
    server.use(
      http.get("*/v1/lms/learning/steps/s1/blocks/iv/position", () => Response.json({ position_sec: 42 })),
      http.put("*/v1/lms/learning/steps/s1/blocks/iv/position", async ({ request }) => {
        saved = await request.json()
        return Response.json(saved)
      }),
    )
    const { video, seeks, at } = mount(block([question("q1", 10, "Which one?")], { answers: { q1: served } }))
    await waitFor(() => expect(seeks).toEqual([42]))

    at(43)
    fireEvent.pause(video)
    await waitFor(() => expect(saved).toEqual({ position_sec: 43 }))
  })

  it("does not resume past a required question that is still open", async () => {
    server.use(http.get("*/v1/lms/learning/steps/s1/blocks/iv/position", () => Response.json({ position_sec: 42 })))
    const { seeks } = mount(block([question("q1", 10, "Which one?")]))
    await waitFor(() => expect(seeks).toEqual([10]))
  })

  it("renders caption tracks and a transcript whose cues seek the video", async () => {
    server.use(
      http.get("https://cdn.test/en.vtt", () => new Response("WEBVTT\n\n00:00:05.000 --> 00:00:07.000\nHello there\n")),
    )
    const { container, seeks, user } = mount(
      block([], {
        captions: [
          { lang: "en", label: "English", file_id: "f1", url: "https://cdn.test/en.vtt", default: true },
          { lang: "ru", label: "Русский", file_id: null, url: "https://cdn.test/ru.vtt", default: false },
        ],
        transcripts: [
          { lang: "en", text: "", file_id: "f1" },
          { lang: "ru", text: "Привет всем", file_id: null },
        ],
      }),
    )
    const tracks = container.querySelectorAll("track")
    expect(tracks.length).toBe(2)
    expect(tracks[0]?.getAttribute("srclang")).toBe("en")
    expect(tracks[0]?.hasAttribute("default")).toBe(true)

    await user.click(screen.getByText("Transcript"))
    await user.click(await screen.findByRole("button", { name: "Jump to 0:05" }))
    expect(seeks).toEqual([5])

    await user.click(screen.getByRole("button", { name: "RU" }))
    expect(await screen.findByText("Привет всем")).toBeTruthy()
  })
})
