/** Static synthetic data of the tour mockups: made-up students, grades and courses, never real people. */

export type FixturePerson = { name: string; avatar: string }

export const PEOPLE: FixturePerson[] = [
  { name: "Dilnoza Karimova", avatar: "/welcome/avatars/a1.webp" },
  { name: "Timur Rakhimov", avatar: "/welcome/avatars/a2.webp" },
  { name: "Anna Smirnova", avatar: "/welcome/avatars/a3.webp" },
  { name: "Jasur Toʻxtayev", avatar: "/welcome/avatars/a4.webp" },
  { name: "Sevara Yusupova", avatar: "/welcome/avatars/a5.webp" },
  { name: "Ilya Petrov", avatar: "/welcome/avatars/a6.webp" },
]

export const ME = PEOPLE[0]

export const TIMETABLE = [
  { time: "08:30", subject: "Mathematics", room: "204" },
  { time: "09:20", subject: "English", room: "112" },
  { time: "10:20", subject: "Physics", room: "301" },
  { time: "11:10", subject: "Ona tili", room: "108" },
  { time: "12:30", subject: "Informatics", room: "Lab 2" },
]

export const GRADES = [
  { subject: "Mathematics", marks: [5, 4, 5, 5] },
  { subject: "English", marks: [5, 5, 4] },
  { subject: "Physics", marks: [4, 4, 5] },
  { subject: "History", marks: [5, 3, 4] },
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

export const GROUPS = [
  { name: "11-A", members: 24 },
  { name: "11-A · English B2", members: 12 },
  { name: "Robotics club", members: 9 },
]

export const COURSES = [
  "Python asoslari",
  "Подготовка к SAT: математика",
  "IELTS Writing Task 2",
  "Algebra 10–11",
  "Информатика: алгоритмы",
]

export const BOOKS = [
  { title: "Oʻtkan kunlar", author: "Abdulla Qodiriy" },
  { title: "Мастер и Маргарита", author: "М. Булгаков" },
  { title: "A Brief History of Time", author: "S. Hawking" },
  { title: "Physics 11", author: "Textbook" },
]

export const FLASHCARDS = { front: "Photosynthesis", back: "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂", due: 12 }

export const NOTEBOOK_SOURCES = ["Biology — chapter 4.pdf", "Lesson notes 18.11", "Cell structure (video)"]

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase()
}
