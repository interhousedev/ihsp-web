/** GEN-3: every text of this app exists in uz, ru and en, and every key used in the code has a message. */
import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import shared from "@ihsp/i18n/messages/en.json"
import { mergeMessages, type Messages } from "@ihsp/i18n"
import { messages } from "./helpers"
import reviewEn from "../../messages/en/homework-review.json"
import reviewRu from "../../messages/ru/homework-review.json"
import reviewUz from "../../messages/uz/homework-review.json"
import mediaEn from "../../messages/en/club-media.json"
import mediaRu from "../../messages/ru/club-media.json"
import mediaUz from "../../messages/uz/club-media.json"

const ROOT = join(import.meta.dir, "..", "..", "..", "..")
/** Folders whose keys live in `messages/<locale>/tools.json` (study tools) or `notebooks.json` (notebooks). */
const STUDY_TOOLS = [
  "features/assistant",
  "features/flashcards",
  "features/files",
  "features/links",
  "app/assistant",
  "app/flashcards",
  "app/files",
  "app/links",
  // Notebooks: keys live in `messages/<locale>/notebooks.json`, checked by nb-messages.test.ts.
  "features/notebooks",
  "app/notebooks",
  // The installable app: keys live in `messages/<locale>/pwa.json`, checked by pwa-messages.test.ts.
  "features/pwa",
  // Red diploma and medals: keys live in `messages/<locale>/honours.json`, checked by honours.test.tsx.
  "features/honours",
  // The student rating page: keys live in `messages/<locale>/rating.json`, checked by features/rating/components/rating-page.test.tsx.
  "features/rating",
  "app/honours",
  // The student card sheet: keys live in `messages/<locale>/student-card.json`, checked by student-card.test.tsx.
  "features/student-card",
  // Student profile and search: keys live in `messages/<locale>/student-profile.json`, checked by student-profile.test.tsx.
  "features/students",
]
const SOURCES = [
  "apps/sp/src",
  "packages/features-core/src/notification-center",
  "packages/features-core/src/notification-bell",
  "packages/features-core/src/notification-settings-form",
]

function flatten(tree: Messages, prefix = ""): Map<string, string> {
  const result = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === "string") result.set(path, value)
    else for (const [inner, text] of flatten(value, path)) result.set(inner, text)
  }
  return result
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === "tests" || name === "node_modules" ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") && !name.endsWith(".test.tsx") ? [path] : []
  })
}

/** `{count}`, `{date}` … the argument names of an ICU message (plural branch bodies like `one {absence}` are text). */
function argumentNames(text: string): string[] {
  const names = new Set<string>()
  for (const match of text.matchAll(/(?<!\b(?:zero|one|two|few|many|other|=\d+)\s*)\{(\w+)(?:,|\})/g))
    names.add(match[1] as string)
  return [...names].toSorted()
}

// Homework review (submissions, EMIS homework) and club media (albums, covers, announcement photos): keys live in
// `messages/<locale>/homework-review.json` and `messages/<locale>/club-media.json`.
const withNamespaces = (base: Messages, ...files: unknown[]) =>
  files.reduce<Messages>((merged, file) => mergeMessages(merged, file as Messages), base)
const en = flatten(withNamespaces(messages.en as Messages, reviewEn, mediaEn))
const ru = flatten(withNamespaces(messages.ru as Messages, reviewRu, mediaRu))
const uz = flatten(withNamespaces(messages.uz as Messages, reviewUz, mediaUz))
const available = flatten(withNamespaces(mergeMessages(shared as Messages, messages.en), reviewEn, mediaEn))

describe("message files", () => {
  test("uz and ru have exactly the keys of en", () => {
    expect([...ru.keys()].toSorted()).toEqual([...en.keys()].toSorted())
    expect([...uz.keys()].toSorted()).toEqual([...en.keys()].toSorted())
  })

  test("no message is empty", () => {
    for (const [locale, map] of [
      ["en", en],
      ["ru", ru],
      ["uz", uz],
    ] as const) {
      for (const [key, text] of map) expect(text.trim(), `${locale}: ${key}`).not.toBe("")
    }
  })

  test("a message uses the same arguments in every language", () => {
    for (const [key, text] of en) {
      expect(argumentNames(ru.get(key) ?? ""), `ru: ${key}`).toEqual(argumentNames(text))
      expect(argumentNames(uz.get(key) ?? ""), `uz: ${key}`).toEqual(argumentNames(text))
    }
  })
})

describe("keys used in the code", () => {
  const used = new Map<string, string>()
  const dynamic = new Map<string, string>()

  for (const source of SOURCES) {
    for (const file of sourceFiles(join(ROOT, source))) {
      const path = relative(ROOT, file)
      if (STUDY_TOOLS.some((folder) => path.includes(folder))) continue
      const text = readFileSync(file, "utf8")
      const namespaces = new Map<string, string>()
      for (const match of text.matchAll(/(?:const|let)\s+(\w+)\s*=\s*useT\(\s*(?:"([^"]*)")?\s*\)/g)) {
        namespaces.set(match[1] as string, match[2] ?? "")
      }
      for (const [name, namespace] of namespaces) {
        for (const call of text.matchAll(new RegExp(`\\b${name}\\(\\s*(["\`])([^"\`]+)\\1`, "g"))) {
          const key = call[2] as string
          const full = namespace ? `${namespace}.${key}` : key
          if (key.includes("${")) dynamic.set(full, path)
          else used.set(full, path)
        }
      }
    }
  }

  test("the scan found the keys", () => {
    expect(used.size).toBeGreaterThan(150)
  })

  test("every key used in the code has an English message", () => {
    const missing = [...used].filter(([key]) => !available.has(key)).map(([key, file]) => `${key} (${file})`)
    expect(missing).toEqual([])
  })

  test("the keys built at run time have messages for every value", () => {
    const expected: Record<string, string[]> = {
      "nav.short.${id}": [
        "today",
        "timetable",
        "subjects",
        "grades",
        "homework",
        "exams",
        "excuses",
        "assistant",
        "notebooks",
        "flashcards",
        "files",
        "links",
        "notifications",
        "settings",
      ],
      "settings.groups.${group}.title": ["profile", "appearance", "notifications", "schedule", "security", "help"],
      "settings.groups.${group.id}.title": ["profile", "appearance", "notifications", "schedule", "security", "help"],
      "settings.groups.${group.id}.description": [
        "profile",
        "appearance",
        "notifications",
        "schedule",
        "security",
        "help",
      ],
      "notifications.filters.${value}": ["all", "activity", "announcements"],
      "notificationSettings.marks.type.${value}": ["lesson", "midterm", "final"],
      "today.alerts.actions.${alert.kind}": [
        "emis_reauth",
        "no_subgroup",
        "files_expiring",
        "pending_approvals",
        "sync_failed",
      ],
      "today.alerts.short.${alert.kind}": [
        "emis_reauth",
        "no_subgroup",
        "files_expiring",
        "pending_approvals",
        "sync_failed",
      ],
      "today.dashboard.groups.${id}": ["study", "control", "news", "tools"],
      "today.getStarted.steps.${step.id}.title": ["telegram", "subgroup", "notifications"],
      "today.getStarted.steps.${step.id}.text": ["telegram", "subgroup", "notifications"],
      "today.getStarted.steps.${step.id}.action": ["telegram", "subgroup", "notifications"],
      "today.dashboard.kinds.${widget.kind}": [
        "timetable",
        "homework",
        "marks",
        "exams",
        "flashcards_due",
        "notebook_prompt",
        "attendance",
        "clock_next_lesson",
        "upcoming_controls",
        "next_lesson",
        "today_lessons",
        "semester_summary",
        "announcements",
        "new_marks",
        "alerts",
        "get_started",
      ],
      "today.dashboard.kinds.${kind}": [
        "timetable",
        "homework",
        "marks",
        "exams",
        "flashcards_due",
        "notebook_prompt",
        "attendance",
        "clock_next_lesson",
        "upcoming_controls",
        "next_lesson",
        "today_lessons",
        "semester_summary",
        "announcements",
        "new_marks",
        "alerts",
        "get_started",
      ],
      "today.dashboard.notebookPrompt.templates.${index}": ["0", "1", "2", "3"],
      "today.marks.type.${mark.type}": ["lesson", "midterm", "final"],
      "grades.tabs.${value}": ["semester", "day", "record"],
      "grades.day.type.${mark.type}": ["lesson", "midterm", "final"],
      "homework.tabs.${value}": ["upcoming", "later", "done"],
      "homework.empty.${tab}": ["upcoming", "later", "done"],
      "subjects.tabs.${value}": ["overview", "marks", "lessons", "materials"],
      "grades.day.views.${item}": ["day", "week", "month"],
      "subjects.overview.type.${type}": ["lesson", "midterm", "final"],
      "subjects.marks.type.${mark.type}": ["lesson", "midterm", "final"],
      "subjects.hub.kind.${row.kind}": ["lecture", "practice", "midterm", "final", "other"],
      "timetable.controlPeriod.short.${period.control}": ["midterm_1", "midterm_2", "final"],
      "timetable.controlPeriod.full.${period.control}": ["midterm_1", "midterm_2", "final"],
      "timetable.sheet.kinds.${lesson.kind}": ["lecture", "practice", "midterm", "final", "other"],
      "timetable.fields.${change.field}": ["room", "teacher", "subject", "date", "period", "topic"],
      "settings.general.themes.${value}": ["light", "dark", "system"],
      "excuses.status.${status}": ["pending", "approved", "rejected", "cancelled"],
      "excuses.origin.${excuse.origin}": ["request", "curator"],
      "excuses.form.errors.${formError}": ["template", "dates", "document"],
      "feedback.status.${item.status}": ["new", "in_review", "planned", "done", "rejected"],
      "feedback.kind.${item.kind}": ["bug", "idea", "other"],
      "feedback.area.${item.area}": [
        "id",
        "my",
        "staff",
        "admin",
        "lms",
        "library",
        "share",
        "bot",
        "ai",
        "notebooks",
        "mail",
        "other",
      ],
      "activities.categories.${c}": ["tech", "sport", "arts", "debate", "volunteering", "academic"],
      "activities.types.${value}": ["all", "club", "clubBadge", "event", "opportunity"],
      "activities.roles.${c.myRole}": ["owner", "co_owner", "team", "member"],
      "activities.form.${key}": ["hint", "availability", "skills", "languages", "about", "save"],
      "activities.caps.${cap}.name": ["forms", "drafting", "points", "roster"],
      "activities.caps.${cap}.hint": ["forms", "drafting", "points", "roster"],
      "activities.aspects.${a}": ["organization", "usefulness", "atmosphere"],
      "activities.profile.${key}": [
        "title",
        "name",
        "category",
        "description",
        "goals",
        "rules",
        "schedule",
        "partners",
        "partnersHint",
        "joinPolicy",
      ],
      "activities.joinPolicies.${p}": ["open", "request", "invite"],
      "activities.suggest.status.${status}": ["draft", "pending_review"],
      "activities.formsAdmin.kind.${KIND_KEY[k]}": ["chips", "text", "number", "bool"],
      "activities.form.${k}": ["hint", "availability", "skills", "languages", "about", "save"],
      "activities.pointsAdmin.${rule.label}": [
        "invalidRule",
        "title",
        "attend",
        "shift",
        "event",
        "noShow",
        "save",
        "saved",
        "manualTitle",
        "member",
        "amount",
        "reason",
        "award",
        "log",
      ],
      "activities.planner.columns.${col}": ["backlog", "planned", "doing", "done"],
      "activities.planner.columns.${c}": ["backlog", "planned", "doing", "done"],
      "activities.planner.kinds.${item.kind}": ["idea", "task", "milestone", "event_plan"],
      "activities.announce.aud.${a}": ["members", "team", "event"],
      "activities.roles.${m.role}": ["owner", "co_owner", "team", "member"],
      "activities.eventsAdmin.status.${e.status}": ["draft", "scheduled", "cancelled", "done"],
      "timetable.gap.kind.${entry.block.kind}": ["lunch", "second_lunch", "break", "assembly", "other"],
      "profile.achievements.stats.${key}": ["courses_enrolled", "courses_completed", "badges", "certificates"],
      "profile.achievements.source.${cert.source}": ["lms", "school"],
    }
    const unknown = [...dynamic.keys()].filter((key) => !(key in expected))
    expect(unknown).toEqual([])
    for (const [pattern, values] of Object.entries(expected)) {
      for (const value of values) {
        const key = pattern.replace(/\$\{[^}]+\}/, value)
        expect(available.has(key), key).toBe(true)
      }
    }
  })

  test("attendance states have a message", () => {
    for (const state of ["present", "absent", "excused", "not_taken"])
      expect(available.has(`attendanceStates.${state}`)).toBe(true)
  })
})
