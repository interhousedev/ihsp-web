"use client"

import { useTr } from "@ihsp/features-core/id-account"
import { useState, type ReactNode } from "react"
import {
  ATTENDANCE,
  BOOKS,
  FLASHCARDS,
  GRADES,
  GROUPS,
  ME,
  NOTEBOOK_SOURCES,
  RATING,
  TIMETABLE,
  initials,
  type FixturePerson,
} from "../fixtures"

/** A phone frame around a mini page; purely illustrative, so screen readers get only its label. */
export function PhoneMockup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="w-44 shrink-0 snap-center sm:w-48" aria-label={label}>
      <div className="border-foreground/80 bg-background relative h-80 overflow-hidden rounded-[1.75rem] border-[6px] shadow-lg sm:h-88">
        <div className="bg-foreground/80 absolute top-1.5 left-1/2 h-1.5 w-12 -translate-x-1/2 rounded-full" />
        <div aria-hidden className="flex h-full flex-col gap-2 px-2.5 pt-5 pb-2 text-[10px] leading-tight">
          {children}
        </div>
      </div>
      <figcaption className="text-muted-foreground mt-2 text-center text-xs">{label}</figcaption>
    </figure>
  )
}

/** The fixture avatar, or the initials when the picture fails to load. */
export function MiniAvatar({ person, size = "size-6" }: { person: FixturePerson; size?: string }) {
  const t = useTr()
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span
        data-testid="avatar-initials"
        className={`${size} bg-primary/15 text-primary flex shrink-0 items-center justify-center rounded-full text-[8px] font-semibold`}
      >
        {initials(t(`welcome.fixtures.people.${person.id}`))}
      </span>
    )
  }
  return (
    // oxlint-disable-next-line nextjs/no-img-element -- static export, the avatar is a plain file of /public
    <img
      src={person.avatar}
      alt=""
      className={`${size} shrink-0 rounded-full object-cover`}
      onError={() => setFailed(true)}
    />
  )
}

function Title({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold">{children}</p>
}

function Row({ children }: { children: ReactNode }) {
  return <div className="bg-muted/60 flex items-center gap-1.5 rounded-md px-1.5 py-1">{children}</div>
}

export function TimetableScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.timetable")}</Title>
      {TIMETABLE.map((lesson) => (
        <Row key={lesson.time}>
          <span className="text-muted-foreground w-8 tabular-nums">{lesson.time}</span>
          <span className="flex-1 truncate font-medium">{t(`welcome.fixtures.subjects.${lesson.subject}`)}</span>
          <span className="text-muted-foreground">
            {lesson.room === "lab" ? t("welcome.fixtures.rooms.lab") : lesson.room}
          </span>
        </Row>
      ))}
    </>
  )
}

export function GradesScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.grades")}</Title>
      {GRADES.map((row) => (
        <Row key={row.subject}>
          <span className="flex-1 truncate">{t(`welcome.fixtures.subjects.${row.subject}`)}</span>
          {row.marks.map((mark, index) => (
            <span
              key={index}
              className={`flex size-4 items-center justify-center rounded font-semibold ${mark >= 5 ? "bg-primary/15 text-primary" : "bg-muted"}`}
            >
              {mark}
            </span>
          ))}
        </Row>
      ))}
    </>
  )
}

export function AttendanceScreen() {
  const t = useTr()
  const days = ["mon", "tue", "wed", "thu", "fri"] as const
  return (
    <>
      <Title>{t("welcome.screens.attendance")}</Title>
      {ATTENDANCE.map((day, index) => (
        <Row key={days[index]}>
          <span className="w-8">{t(`welcome.days.${days[index]}`)}</span>
          <span className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
            <span className="bg-primary block h-full" style={{ width: `${(day.present / day.total) * 100}%` }} />
          </span>
          <span className="tabular-nums">
            {day.present}/{day.total}
          </span>
        </Row>
      ))}
    </>
  )
}

export function RatingScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.rating")}</Title>
      {RATING.map((person, index) => (
        <Row key={person.id}>
          <span className="w-3 font-semibold">{index + 1}</span>
          <MiniAvatar person={person} size="size-5" />
          <span className="flex-1 truncate">{t(`welcome.fixtures.people.${person.id}`)}</span>
          <span className="tabular-nums">{person.score}</span>
        </Row>
      ))}
    </>
  )
}

export function GroupsScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.groups")}</Title>
      {GROUPS.map((group) => (
        <Row key={group.name}>
          <span className="flex-1 truncate font-medium">{t(`welcome.fixtures.groups.${group.name}`)}</span>
          <span className="text-muted-foreground">{group.members}</span>
        </Row>
      ))}
    </>
  )
}

export function ProfileScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.profile")}</Title>
      <div className="flex flex-col items-center gap-1 py-2">
        <MiniAvatar person={ME} size="size-14" />
        <span className="text-xs font-semibold">{t(`welcome.fixtures.people.${ME.id}`)}</span>
        <span className="text-muted-foreground">11-A</span>
      </div>
      <Row>{t("welcome.screens.certificates")}</Row>
      <Row>{t("welcome.screens.security")}</Row>
    </>
  )
}

export function CoursesScreen({ titles }: { titles: string[] }) {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.courses")}</Title>
      {titles.map((title, index) => (
        <div key={title} className="bg-muted/60 grid gap-1 rounded-md p-1.5">
          <span className="line-clamp-2 font-medium">{title}</span>
          <span className="bg-muted h-1 overflow-hidden rounded-full">
            <span className="bg-primary block h-full" style={{ width: `${(index * 23 + 15) % 100}%` }} />
          </span>
        </div>
      ))}
    </>
  )
}

export function LibraryScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.library")}</Title>
      <div className="grid grid-cols-2 gap-1.5">
        {BOOKS.map((book, index) => (
          <div key={book} className="grid gap-0.5">
            <span
              className={`h-14 rounded ${["bg-primary/30", "bg-warning/30", "bg-info/30", "bg-success/30"][index % 4]}`}
            />
            <span className="line-clamp-2 font-medium">{t(`welcome.fixtures.books.${book}.title`)}</span>
            <span className="text-muted-foreground truncate">{t(`welcome.fixtures.books.${book}.author`)}</span>
          </div>
        ))}
      </div>
    </>
  )
}

export function FlashcardsScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.flashcards")}</Title>
      <span className="text-muted-foreground">{t("welcome.screens.due", { count: FLASHCARDS.due })}</span>
      <div className="bg-muted/60 flex flex-1 flex-col items-center justify-center gap-2 rounded-lg p-2 text-center">
        <span className="text-sm font-semibold">{t("welcome.fixtures.flashcard.front")}</span>
        <span className="text-muted-foreground">{t("welcome.fixtures.flashcard.back")}</span>
      </div>
      <div className="grid grid-cols-3 gap-1 text-center">
        <span className="rounded bg-destructive/15 py-1">1</span>
        <span className="rounded bg-warning/15 py-1">2</span>
        <span className="rounded bg-success/15 py-1">3</span>
      </div>
    </>
  )
}

export function NotebookScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.notebook")}</Title>
      {NOTEBOOK_SOURCES.map((source) => (
        <Row key={source}>
          <span className="truncate">{t(`welcome.fixtures.sources.${source}`)}</span>
        </Row>
      ))}
      <div className="bg-primary/10 rounded-md p-1.5">{t("welcome.screens.notebookAnswer")}</div>
    </>
  )
}

function Bubble({ mine, children }: { mine?: boolean; children: ReactNode }) {
  return (
    <div
      className={`max-w-[85%] rounded-lg px-2 py-1 ${mine ? "bg-primary text-primary-foreground self-end" : "bg-muted self-start"}`}
    >
      {children}
    </div>
  )
}

export function AssistantScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.assistant")}</Title>
      <Bubble mine>{t("welcome.screens.assistantAsk")}</Bubble>
      <Bubble>{t("welcome.screens.assistantAnswer")}</Bubble>
    </>
  )
}

export function BotScreen() {
  const t = useTr()
  return (
    <>
      <Title>{t("welcome.screens.bot")}</Title>
      <Bubble>{t("welcome.screens.botCode")}</Bubble>
      <Bubble>{t("welcome.screens.botGrade")}</Bubble>
      <Bubble>{t("welcome.screens.botHomework")}</Bubble>
    </>
  )
}
