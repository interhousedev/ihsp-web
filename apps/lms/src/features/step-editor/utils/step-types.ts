import type { Block, Question } from "@ihsp/api"
import { Icons } from "@ihsp/ui"
import {
  newFlashcardsBlock,
  newH5PBlock,
  newInteractiveVideoBlock,
  newQuestion,
  newTestBlock,
  newTextBlock,
  newVideoBlock,
  newExamBlock,
  newCodeBlock,
  newHtmlBlock,
  newAiReviewBlock,
  type QuestionType,
} from "./content-ops"

export type StepTypeId =
  | "text"
  | "video"
  | "interactive_video"
  | "h5p"
  | "flashcards"
  | "test"
  | "string"
  | "number"
  | "random_number"
  | "formula"
  | "code"
  | "free"
  | "exam"
  | "code_block"
  | "html"
  | "ai_review"

export type StepTypeGroup = "materials" | "tests" | "answers"

export type StepType = {
  id: StepTypeId
  group: StepTypeGroup
  icon: keyof typeof Icons
  create: () => Block
}

/** The subtypes of the single "Test" entry: each makes a test block whose one question has this type. */
export const TEST_SUBTYPES: readonly {
  id: QuestionType
  icon: keyof typeof Icons
  create: () => Block
}[] = [
  { id: "single", icon: "checks", create: () => task("single")() },
  { id: "multiple", icon: "checks", create: () => task("multiple")() },
  { id: "sorting", icon: "gripVertical", create: () => task("sorting")() },
  { id: "matching", icon: "links", create: () => task("matching")() },
  { id: "table", icon: "kanban", create: () => task("table")() },
  { id: "blanks", icon: "edit", create: () => task("blanks")() },
]

/** A test block with one question of the type: the "step type" an author picks, like Stepik's. */
function task(type: QuestionType): () => Block {
  return () => {
    const block = newTestBlock()
    const question: Question = newQuestion(type)
    return { ...block, questions: [question] }
  }
}

/** The step types of the picker, in display order, grouped like Stepik's "Choose a step type" dialog. */
export const STEP_TYPES: readonly StepType[] = [
  { id: "text", group: "materials", icon: "text", create: newTextBlock },
  { id: "video", group: "materials", icon: "video", create: newVideoBlock },
  {
    id: "interactive_video",
    group: "materials",
    icon: "media",
    create: newInteractiveVideoBlock,
  },
  { id: "h5p", group: "materials", icon: "sparkles", create: newH5PBlock },
  {
    id: "flashcards",
    group: "materials",
    icon: "flashcards",
    create: newFlashcardsBlock,
  },
  { id: "test", group: "tests", icon: "forms", create: task("single") },
  { id: "string", group: "answers", icon: "post", create: task("text") },
  { id: "number", group: "answers", icon: "grades", create: task("number") },
  {
    id: "random_number",
    group: "answers",
    icon: "sparkles",
    create: task("random_number"),
  },
  {
    id: "formula",
    group: "answers",
    icon: "trendingUp",
    create: task("formula"),
  },
  { id: "code", group: "answers", icon: "code", create: task("code") },
  { id: "free", group: "answers", icon: "chat", create: task("free") },
  { id: "exam", group: "materials", icon: "forms", create: newExamBlock },
  { id: "code_block", group: "materials", icon: "code", create: newCodeBlock },
  { id: "html", group: "materials", icon: "sparkles", create: newHtmlBlock },
  { id: "ai_review", group: "materials", icon: "assistant", create: newAiReviewBlock },
]

export const STEP_TYPE_GROUPS: readonly StepTypeGroup[] = ["materials", "tests", "answers"]
