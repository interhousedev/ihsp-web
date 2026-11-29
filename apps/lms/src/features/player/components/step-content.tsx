"use client"

import type { StepView } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { useT } from "@ihsp/i18n"
import { RichHtml } from "@ihsp/features-core/rich-text"
import { useEffect, useRef } from "react"
import { guestBlockMode } from "../../shared/guest/guest-progress"
import { SignInButton } from "../../shell/components/sign-in-button"
import { useFrameGate } from "../hooks/use-frame-gate"
import { FlashcardsBlock } from "./flashcards-block"
import { CodeBlock } from "./code-block"
import { ExamBlock } from "./exam-block"
import { H5PBlock } from "./h5p-block"
import { HtmlBlock } from "./html-block"
import { AiReviewBlock } from "./ai-review/ai-review-block"
import { InteractiveVideoBlock } from "./interactive-video-block"
import { TestBlock } from "./test-block"
import { VideoBlock } from "./video-block"

type Block = StepView["blocks"][number]

/**
 * The open step (block) of the lesson: formatted text, a test or a flash card session. After the learner moves to
 * another step the focus goes to this region so keyboard and screen reader users start at the new content.
 */
export function StepContent({
  block,
  courseId,
  stepId,
  slug,
  preview,
  focusKey,
  guestStep = null,
}: {
  block: Block
  courseId: string
  stepId: string
  slug: string | null
  preview: boolean
  /** Changes with the open step; the region takes focus on every change but the first. */
  focusKey: string
  /** The step of a guest (nobody signed in): tests and server-graded code run against the public endpoints. */
  guestStep?: StepView | null
}) {
  const region = useRef<HTMLDivElement>(null)
  const t = useT("guest")
  const tGuest = useT("guestPlay")
  const guest = useSession().status === "anonymous"
  // A guest reads, takes tests and sends server-graded code; blocks that keep a learner's record need an account.
  const needsSignIn = guest && guestBlockMode(block) === "signIn"
  const shown = useRef(focusKey)
  // Authors previewing a draft also see why a page is only linked.
  const frameGate = useFrameGate(preview)

  useEffect(() => {
    if (shown.current === focusKey) return
    shown.current = focusKey
    region.current?.focus({ preventScroll: true })
  }, [focusKey])

  return (
    <div ref={region} tabIndex={-1} className="px-4 py-5 outline-none md:px-6" data-block-type={block.type}>
      {needsSignIn ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border p-4" data-guest-sign-in={block.type}>
          <p className="text-sm">
            {block.type === "ai_review" || block.type === "exam"
              ? tGuest("signInToSubmit")
              : t(block.type === "flashcards" ? "cardsCta" : "mediaCta")}
          </p>
          <SignInButton />
        </div>
      ) : block.type === "text" ? (
        <RichHtml key={block.id} html={block.html} className="text-base" frameGate={frameGate} />
      ) : block.type === "video" ? (
        <VideoBlock
          key={block.id}
          url={block.url}
          caption={block.caption}
          source={block.source}
          fileId={block.file_id}
          blockId={block.id}
          courseId={courseId}
          stepId={stepId}
          preview={preview}
          captions={block.captions}
        />
      ) : block.type === "interactive_video" ? (
        <InteractiveVideoBlock
          key={block.id}
          block={block}
          courseId={courseId}
          stepId={stepId}
          slug={slug}
          preview={preview}
        />
      ) : block.type === "h5p" ? (
        <H5PBlock key={block.id} block={block} courseId={courseId} stepId={stepId} preview={preview} slug={slug} />
      ) : block.type === "exam" ? (
        <ExamBlock
          key={block.id}
          block={block}
          courseId={courseId}
          stepId={stepId}
          mode={preview ? "preview" : "learn"}
          slug={slug}
        />
      ) : block.type === "code" ? (
        <CodeBlock
          key={block.id}
          block={block}
          courseId={courseId}
          stepId={stepId}
          mode={preview ? "preview" : "learn"}
          slug={slug}
          guestStep={guest ? guestStep : null}
        />
      ) : block.type === "html" ? (
        <HtmlBlock
          key={block.id}
          block={block}
          courseId={courseId}
          stepId={stepId}
          mode={preview ? "preview" : "learn"}
          slug={slug}
        />
      ) : block.type === "ai_review" ? (
        <AiReviewBlock key={block.id} block={block} courseId={courseId} stepId={stepId} preview={preview} slug={slug} />
      ) : block.type === "test" ? (
        <TestBlock
          key={block.id}
          courseId={courseId}
          stepId={stepId}
          block={block}
          preview={preview}
          slug={slug}
          guestStep={guest ? guestStep : null}
        />
      ) : (
        <FlashcardsBlock key={block.id} stepId={stepId} block={block} readOnly={preview} />
      )}
    </div>
  )
}
