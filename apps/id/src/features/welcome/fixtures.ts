/**
 * Static synthetic data of the tour mockups: made-up students, grades and courses, never real people.
 * Every text is a key of `welcome.fixtures.*` in the app messages; the screens translate it.
 */

export type FixturePerson = { id: string; avatar: string }

export const PEOPLE: FixturePerson[] = [
  { id: "p1", avatar: "/welcome/avatars/a1.webp" },
  { id: "p2", avatar: "/welcome/avatars/a2.webp" },
  { id: "p3", avatar: "/welcome/avatars/a3.webp" },
  { id: "p4", avatar: "/welcome/avatars/a4.webp" },
  { id: "p5", avatar: "/welcome/avatars/a5.webp" },
  { id: "p6", avatar: "/welcome/avatars/a6.webp" },
]

export const ME = PEOPLE[0]

/** `subject` is a key of `welcome.fixtures.subjects`; `room` is a number or the key `lab`. */
export const TIMETABLE = [
  { time: "08:30", subject: "math", room: "204" },
  { time: "09:20", subject: "english", room: "112" },
  { time: "10:20", subject: "physics", room: "301" },
  { time: "11:10", subject: "native", room: "108" },
  { time: "12:30", subject: "informatics", room: "lab" },
]

export const GRADES = [
  { subject: "math", marks: [5, 4, 5, 5] },
  { subject: "english", marks: [5, 5, 4] },
  { subject: "physics", marks: [4, 4, 5] },
  { subject: "history", marks: [5, 3, 4] },
]

/** Attendance of the week, Monday to Friday: present lessons out of the day's lessons. */
export const ATTENDANCE = [
  { present: 5, total: 5 },
  { present: 6, total: 6 },
  { present: 4, total: 5 },
  { present: 6, total: 6 },
  { present: 5, total: 5 },
]

export const RATING = PEOPLE.slice(0, 5).map((person, index) => ({ ...person, score: 98 - index * 3 }))

/** `name` is a key of `welcome.fixtures.groups`. */
export const GROUPS = [
  { name: "class", members: 24 },
  { name: "english", members: 12 },
  { name: "robotics", members: 9 },
]

/** The keys of `welcome.fixtures.courses`, shown when the public catalog has none. */
export const COURSES = ["python", "sat", "ielts", "algebra", "algorithms"]

/** Keys of `welcome.fixtures.books`, each with a `title` and an `author`. */
export const BOOKS = ["kunlar", "master", "time", "physics"]

export const FLASHCARDS = { due: 12 }

/** Keys of `welcome.fixtures.sources`. */
export const NOTEBOOK_SOURCES = ["biology", "notes", "cell"]

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase()
}
