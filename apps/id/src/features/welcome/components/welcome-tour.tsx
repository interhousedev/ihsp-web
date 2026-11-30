"use client"

import { completeWelcomeTour, getPublicLmsCoursesQuery, getWelcomeTour } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { getConfig } from "@ihsp/config"
import { LinkButton, useTr } from "@ihsp/features-core/id-account"
import { Button } from "@ihsp/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { FlowCard } from "../../shared/components/flow-card"
import { FlowSkeleton } from "../../shared/components/flow-skeleton"
import { COURSES } from "../fixtures"
import {
  AssistantScreen,
  AttendanceScreen,
  BotScreen,
  CoursesScreen,
  FlashcardsScreen,
  GradesScreen,
  GroupsScreen,
  LibraryScreen,
  NotebookScreen,
  PhoneMockup,
  ProfileScreen,
  RatingScreen,
  TimetableScreen,
} from "./phone-mockups"

/** Set on Finish or Skip on this device, signed in or not. */
export const WELCOME_TOUR_DONE_KEY = "ihsp.welcomeTour.done"

const SLIDES = ["my", "lms", "library", "study", "assistant", "bot"] as const
type SlideKey = (typeof SLIDES)[number]

const SWIPE_PX = 50

function markDoneLocally(): void {
  try {
    localStorage.setItem(WELCOME_TOUR_DONE_KEY, new Date().toISOString())
  } catch {
    // Private mode or storage disabled: the server state (when signed in) still records it.
  }
}

function useMockups(slide: SlideKey, courseTitles: string[]): { label: string; screen: ReactNode }[] {
  const t = useTr()
  const s = (key: string) => t(`welcome.screens.${key}`)
  switch (slide) {
    case "my":
      return [
        { label: s("timetable"), screen: <TimetableScreen /> },
        { label: s("grades"), screen: <GradesScreen /> },
        { label: s("attendance"), screen: <AttendanceScreen /> },
        { label: s("rating"), screen: <RatingScreen /> },
        { label: s("groups"), screen: <GroupsScreen /> },
        { label: s("profile"), screen: <ProfileScreen /> },
      ]
    case "lms":
      return [{ label: s("courses"), screen: <CoursesScreen titles={courseTitles} /> }]
    case "library":
      return [{ label: s("library"), screen: <LibraryScreen /> }]
    case "study":
      return [
        { label: s("flashcards"), screen: <FlashcardsScreen /> },
        { label: s("notebook"), screen: <NotebookScreen /> },
      ]
    case "assistant":
      return [{ label: s("assistant"), screen: <AssistantScreen /> }]
    case "bot":
      return [{ label: s("bot"), screen: <BotScreen /> }]
  }
}

/** `/welcome/`: the "welcome to the ecosystem" tour; signed-in users who have seen it get a short view instead. */
export function WelcomeTour() {
  const t = useTr()
  const { status } = useSession()
  const restart = useSearchParams().get("restart") === "1"
  const signedIn = status === "authenticated"
  const state = useQuery({
    queryKey: ["onboarding", "welcome"],
    queryFn: ({ signal }) => getWelcomeTour({ signal }),
    enabled: signedIn,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const complete = useMutation({ mutationFn: () => completeWelcomeTour() })
  const [view, setView] = useState<"auto" | "tour" | "done">("auto")

  const finish = () => {
    markDoneLocally()
    if (signedIn) complete.mutate()
    setView("done")
  }

  if (status === "loading" || (signedIn && state.isPending)) return <FlowSkeleton />
  if (view === "done") return <TourEnd title={t("welcome.done.title")} description={t("welcome.done.description")} />
  if (view === "auto" && !restart && state.data?.completed_at) {
    return (
      <TourEnd
        title={t("welcome.seen.title")}
        description={t("welcome.seen.description")}
        onReplay={() => setView("tour")}
      />
    )
  }
  return <TourSlides onFinish={finish} />
}

function TourEnd({ title, description, onReplay }: { title: string; description: string; onReplay?: () => void }) {
  const t = useTr()
  return (
    <div className="mx-auto w-full max-w-md">
      <FlowCard title={title} description={description}>
        <LinkButton href={getConfig().SP_URL} external>
          {t("welcome.openMy")}
        </LinkButton>
        {onReplay ? (
          <Button type="button" variant="outline" className="h-11 text-base" onClick={onReplay}>
            {t("welcome.replay")}
          </Button>
        ) : null}
      </FlowCard>
    </div>
  )
}

function TourSlides({ onFinish }: { onFinish: () => void }) {
  const t = useTr()
  const [index, setIndex] = useState(0)
  const touchX = useRef<number | null>(null)
  const courses = useQuery({ ...getPublicLmsCoursesQuery(), retry: false, staleTime: 5 * 60_000 })
  const courseTitles = courses.data?.length
    ? courses.data.slice(0, 5).map((course) => course.title)
    : COURSES.map((key) => t(`welcome.fixtures.courses.${key}`))
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1
  const mockups = useMockups(slide, courseTitles)

  const go = useCallback((next: number) => setIndex(Math.min(Math.max(next, 0), SLIDES.length - 1)), [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest("input, textarea, [contenteditable='true']")) return
      if (event.key === "ArrowRight") go(index + 1)
      if (event.key === "ArrowLeft") go(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go, index])

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("welcome.title")}
      className="mx-auto grid w-full gap-5 lg:gap-8"
      onTouchStart={(event) => {
        touchX.current = event.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(event) => {
        const start = touchX.current
        const end = event.changedTouches[0]?.clientX
        touchX.current = null
        if (start === null || end === undefined) return
        // Swipes inside the phone slider scroll the phones; only a swipe elsewhere changes the slide.
        if ((event.target as HTMLElement).closest("[data-phone-slider]")) return
        if (start - end > SWIPE_PX) go(index + 1)
        if (end - start > SWIPE_PX) go(index - 1)
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-primary text-sm font-medium">{t("welcome.title")}</p>
        {last ? null : (
          <Button type="button" variant="ghost" size="sm" onClick={onFinish}>
            {t("welcome.skip")}
          </Button>
        )}
      </div>

      <div
        key={slide}
        role="group"
        aria-roledescription="slide"
        aria-label={t("welcome.position", { current: index + 1, total: SLIDES.length })}
        className="motion-safe:animate-in motion-safe:fade-in grid gap-4 motion-safe:duration-300 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12"
      >
        <div className="grid gap-1.5">
          <h1 className="text-2xl leading-tight font-semibold tracking-tight lg:text-4xl">
            {t(`welcome.slides.${slide}.title`)}
          </h1>
          <p className="text-muted-foreground text-sm lg:text-base">{t(`welcome.slides.${slide}.description`)}</p>
        </div>
        <div
          data-phone-slider
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 motion-safe:scroll-smooth lg:mx-0 lg:px-0 [&>:only-child]:mx-auto"
        >
          {mockups.map((mockup) => (
            <PhoneMockup key={mockup.label} label={mockup.label}>
              {mockup.screen}
            </PhoneMockup>
          ))}
        </div>
      </div>

      <div className="flex justify-center gap-1" role="tablist" aria-label={t("welcome.slidesLabel")}>
        {SLIDES.map((key, position) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={position === index}
            aria-label={t(`welcome.slides.${key}.title`)}
            onClick={() => go(position)}
            className="flex size-11 items-center justify-center"
          >
            <span
              className={`block h-2 rounded-full motion-safe:transition-all ${position === index ? "bg-primary w-6" : "bg-muted-foreground/40 w-2"}`}
            />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 lg:w-80 lg:justify-self-end">
        <Button
          type="button"
          variant="outline"
          className="h-11 text-base"
          disabled={index === 0}
          onClick={() => go(index - 1)}
        >
          {t("welcome.back")}
        </Button>
        {last ? (
          <Button type="button" className="h-11 text-base" onClick={onFinish}>
            {t("welcome.finish")}
          </Button>
        ) : (
          <Button type="button" className="h-11 text-base" onClick={() => go(index + 1)}>
            {t("welcome.next")}
          </Button>
        )}
      </div>
    </section>
  )
}
