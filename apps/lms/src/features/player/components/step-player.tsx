"use client"

import { getLmsCoursePreviewStepQuery, isApiError } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { useT } from "@ihsp/i18n"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { LockedNotice } from "../../shared/components/locked-notice"
import { QueryState } from "@ihsp/features-core"
import { reads } from "../../shared/hooks/use-guest"
import { hrefs } from "../../shared/utils/hrefs"
import { lessonNumbers } from "../../shared/utils/outline"
import { useMarkViewed } from "../hooks/use-mark-viewed"
import { useStepOutline } from "../hooks/use-step-outline"
import { blockTargets, firstOpenBlock, resolveBlock, type NavTarget } from "../utils/block-nav"
import { courseProgress } from "../../shared/utils/course-progress"
import { CourseSections } from "./course-sections"
import { useCourseLang } from "../hooks/use-course-lang"
import { LanguageSwitch } from "./language-switch"
import { LearnerFrame } from "./learner-frame"
import { LearnerSidebar } from "./learner-sidebar"
import { LessonFooter } from "./lesson-footer"
import { useRequiredGate } from "../hooks/required-gate"
import { LessonHeader } from "./lesson-header"
import { PreviewBanner } from "./preview-banner"
import type { SidebarLink } from "./sidebar-footer"
import { StepContent } from "./step-content"
import { TutorPanel } from "./tutor-panel"
import { StepStrip } from "./step-strip"
import { PlayfulLessonSkeleton, PlayfulStepPlayer } from "../../skin/lesson/playful-step-player"
import { useSkin } from "../../skin/skin-provider"
import { GuestStorageNotice } from "../../shared/guest/guest-notice"
import {
  guestBlockMode,
  guestCourseProgress,
  recordGuestBlock,
  useGuestProgress,
  withGuestBlocks,
  withGuestOutline,
} from "../../shared/guest/guest-progress"

/**
 * The lesson player (UF-LMS-03, UF-LMS-04) laid out like Stepik: the course sidebar, a strip with one square per step
 * (block) of the lesson, and the open step with a "Next step" button. `block` is the 1-based step from the address;
 * without it the first step not passed yet opens. `mode="preview"` shows the draft to staff with `view_drafts` under a
 * "Preview" banner.
 */
export function StepPlayer({
  courseId,
  stepId,
  slug,
  block = null,
  mode,
}: {
  courseId: string
  stepId: string
  slug: string | null
  block?: number | null
  mode: "learn" | "preview"
}) {
  const t = useT("player")
  const tGuest = useT("guest")
  const preview = mode === "preview"
  const sessionStatus = useSession().status
  const guest = sessionStatus === "anonymous"
  const { lang, setLang } = useCourseLang(courseId)
  const step = useQuery(
    preview ? getLmsCoursePreviewStepQuery(courseId, stepId) : reads.step(guest, courseId, stepId, lang),
  )
  const around = useStepOutline({ courseId, slug, preview, lang })
  const { skin } = useSkin()
  const guestProgress = useGuestProgress(courseId)
  const guestPlay = guest && !preview
  // A guest's passes live in this browser: they fill the step squares and the outline like a learner's record.
  const shownStep = guestPlay && step.data ? withGuestBlocks(step.data, guestProgress) : step.data
  const outline = guestPlay ? withGuestOutline(around.outline, guestProgress) : around.outline

  // Without `block` in the address the first step not passed opens, and stays open while the passes change.
  const [entry, setEntry] = useState<number | null>(null)
  useEffect(() => {
    if (shownStep && entry === null) setEntry(firstOpenBlock(shownStep.blocks))
  }, [shownStep, entry])

  const blocks = shownStep?.blocks ?? []
  const index = resolveBlock(block, blocks, entry)
  const openBlock = blocks[index]
  // A guest passes a block to read (text, a linked video, run-only code) by opening it.
  useEffect(() => {
    if (!guestPlay || !step.data || !openBlock || openBlock.passed || guestBlockMode(openBlock) !== "view") return
    recordGuestBlock(courseId, step.data, openBlock.id)
  }, [guestPlay, step.data, openBlock, courseId])
  const gate = useRequiredGate(openBlock, preview)
  useMarkViewed({
    courseId,
    stepId,
    slug: around.slug,
    step: step.data,
    block: blocks[index],
    enabled: !preview && !guest,
  })

  const stepHref = (id: string, number?: number) =>
    preview ? hrefs.preview(courseId, id, number) : hrefs.step(courseId, id, number)
  const targetHref = (target: NavTarget) => stepHref(target.stepId, target.block ?? undefined)
  const backHref = preview ? hrefs.edit(courseId) : guest ? hrefs.catalog() : hrefs.myCourses()

  const links: SidebarLink[] = preview
    ? [{ key: "editor", label: t("backToEditor"), href: hrefs.edit(courseId) }]
    : [
        ...(around.course?.can_edit ? [{ key: "edit", label: t("editCourse"), href: hrefs.edit(courseId) }] : []),
        guest
          ? { key: "catalog", label: tGuest("catalog"), href: hrefs.catalog() }
          : { key: "my", label: t("myCourses"), href: hrefs.myCourses() },
      ]
  const numbers = around.outline ? lessonNumbers(around.outline) : null
  const { previous, next } = blockTargets({ stepId, index, total: blocks.length, outline: around.outline })

  const outlineLocked = around.outline?.some((section) =>
    section.steps.some((item) => item.step_id === stepId && "locked" in item && item.locked),
  )
  const locked = (outlineLocked ?? false) || isContentLocked(step.error)
  const languageSwitch =
    preview || !around.course?.languages ? null : (
      <LanguageSwitch
        languages={around.course.languages}
        source={around.course.language ?? around.course.languages[0] ?? "en"}
        value={lang}
        onChange={setLang}
      />
    )

  // A Playful learner sees the Playful shape while the session and the step load, never a flash of the Classic player.
  const resolving = sessionStatus === "loading" || (step.isPending && !step.error)
  if (skin === "playful" && !preview && !guest && !locked && resolving) return <PlayfulLessonSkeleton />

  // Playful chrome for a signed-in learner; previews, guests, locked lessons and exams keep the Classic player.
  if (
    skin === "playful" &&
    !preview &&
    !guest &&
    !locked &&
    step.data &&
    !step.data.preview &&
    !step.data.blocks.some((item) => item.type === "exam")
  ) {
    return (
      <PlayfulStepPlayer
        step={step.data}
        index={index}
        courseId={courseId}
        slug={around.slug}
        next={next}
        hrefFor={targetHref}
        pathHref={hrefs.course(around.slug ?? courseId)}
        languageSwitch={languageSwitch}
      />
    )
  }

  const lesson = locked ? (
    <div className="px-4 py-5 md:px-6">
      <LockedNotice kind="lesson" contact={around.course?.contact} />
    </div>
  ) : (
    <QueryState query={step} rows={3}>
      {(data) => {
        const current = (guestPlay && shownStep ? shownStep : data).blocks[index]
        return (
          <gate.Provider>
            <LessonHeader number={numbers?.get(stepId) ?? null} step={data} />
            {current ? (
              <StepContent
                block={current}
                courseId={courseId}
                stepId={stepId}
                slug={around.slug}
                preview={preview || data.preview}
                guestStep={guestPlay ? data : null}
                focusKey={`${stepId}:${index}`}
              />
            ) : (
              <p className="text-muted-foreground px-4 py-5 text-sm md:px-6">{t("emptyStep")}</p>
            )}
            {current && !preview && !guest && !data.preview ? (
              <TutorPanel stepId={stepId} blockId={current.id} />
            ) : null}
            <LessonFooter
              previous={previous}
              next={next}
              hrefFor={targetHref}
              finishHref={backHref}
              blocked={gate.blocked}
            />
          </gate.Provider>
        )
      }}
    </QueryState>
  )

  return (
    <LearnerFrame
      tools={languageSwitch}
      strip={<StepStrip blocks={blocks} current={index} hrefFor={(position) => stepHref(stepId, position + 1)} />}
      sidebar={
        <LearnerSidebar
          title={around.courseTitle}
          progress={guestPlay ? guestCourseProgress(around.course, guestProgress) : courseProgress(around.course)}
          outline={outline}
          unavailable={around.unavailable}
          currentStepId={stepId}
          infoHref={hrefs.courseInfo(courseId, preview)}
          hrefFor={(id) => stepHref(id)}
          links={links}
          languageSwitch={languageSwitch}
        />
      }
    >
      {preview ? <PreviewBanner backHref={backHref} /> : null}
      {guestPlay ? <GuestStorageNotice courseId={courseId} /> : null}
      {preview ? lesson : <CourseSections course={around.course} lesson={lesson} />}
    </LearnerFrame>
  )
}

/** The backend refuses a lesson the caller may not open with `403 lms/content-locked`. */
function isContentLocked(error: unknown): boolean {
  return isApiError(error) && error.status === 403 && error.type === "lms/content-locked"
}
