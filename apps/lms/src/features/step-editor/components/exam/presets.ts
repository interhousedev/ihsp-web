import type { ExamKind, ExamModule, ExamSection, ExamSettings } from "@ihsp/api"
import { newQuestion, newTempId, type ExamBlock, type QuestionType } from "../../utils/content-ops"

/** Question types an exam module may ask (EXAM_QUESTION_TYPES of the backend). */
export const EXAM_QUESTION_TYPES: readonly QuestionType[] = ["single", "multiple", "number", "text", "free"]

export const EXAM_MAX_SECTIONS = 6
export const EXAM_MAX_MODULES = 4
export const EXAM_MAX_BREAK_SEC = 3600
export const EXAM_MAX_ATTEMPTS = 10

/** The sitting rules the backend assumes when a block leaves them out. */
export const EXAM_DEFAULT_SETTINGS: ExamSettings = {
  break_sec: 0,
  allow_back: true,
  shuffle_questions: false,
  shuffle_options: false,
  results: "full",
  max_attempts: 1,
}

/** The block's sitting rules with defaults filled in. */
export function examSettings(block: ExamBlock): ExamSettings {
  return {
    break_sec: block.break_sec ?? EXAM_DEFAULT_SETTINGS.break_sec,
    allow_back: block.allow_back ?? EXAM_DEFAULT_SETTINGS.allow_back,
    shuffle_questions: block.shuffle_questions ?? EXAM_DEFAULT_SETTINGS.shuffle_questions,
    shuffle_options: block.shuffle_options ?? EXAM_DEFAULT_SETTINGS.shuffle_options,
    results: block.results ?? EXAM_DEFAULT_SETTINGS.results,
    max_attempts: block.max_attempts ?? EXAM_DEFAULT_SETTINGS.max_attempts,
  }
}

/** Bluebook rules: a 10-minute break between sections, free navigation inside a module, fixed order, one sitting. */
const STANDARD_SETTINGS: ExamSettings = { ...EXAM_DEFAULT_SETTINGS, break_sec: 600 }

/** Localized default titles of new sections and modules (the `examBuilder` messages). */
export type ExamTitles = {
  section: (number: number) => string
  module: (number: number) => string
  moduleHarder: string
  moduleEasier: string
}

export function newExamModule(title: string, minutes: number, type: QuestionType = "single"): ExamModule {
  return { id: newTempId(), title, time_limit_sec: minutes * 60, questions: [newQuestion(type)] }
}

export function newExamSection(title: string, modules: ExamModule[], adaptive = false): ExamSection {
  return { id: newTempId(), title, adaptive, modules }
}

/** Replace the structure with a preset; keeps the id, title, directions and reference sheet. */
export function applyPreset(block: ExamBlock, kind: ExamKind, titles: ExamTitles): ExamBlock {
  if (kind === "sat") {
    // SAT and AP section names are the official English names of the tests
    const adaptive = (title: string, minutes: number, type: QuestionType) =>
      newExamSection(
        title,
        [
          newExamModule(titles.module(1), minutes, type),
          newExamModule(titles.moduleHarder, minutes, type),
          newExamModule(titles.moduleEasier, minutes, type),
        ],
        true,
      )
    return {
      ...block,
      ...STANDARD_SETTINGS,
      kind,
      calculator: "desmos",
      scaling: { min_score: 200, max_score: 800 },
      sections: [adaptive("Reading and Writing", 32, "single"), adaptive("Math", 35, "number")],
    }
  }
  if (kind === "ap") {
    return {
      ...block,
      ...STANDARD_SETTINGS,
      kind,
      calculator: "scientific",
      scaling: { min_score: 1, max_score: 5 },
      sections: [
        newExamSection("Multiple choice", [newExamModule("Section I", 90, "single")]),
        newExamSection("Free response", [newExamModule("Section II", 90, "free")]),
      ],
    }
  }
  return {
    ...block,
    kind,
    sections:
      block.sections.length > 0
        ? block.sections
        : [newExamSection(titles.section(1), [newExamModule(titles.module(1), 30)])],
  }
}
