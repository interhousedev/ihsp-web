// LMS — exam (Bluebook-style SAT/AP), runnable code and custom HTML blocks (editor and learner player).
// Mirrors app/modules/lms/domain/step_content.py and application/learning/views.py of iht-backend.

import type { BlockResult } from "./lms-interactive"
import type { Answer } from "./lms-learning"
import type { Question } from "./lms-authoring"
import type { components } from "../generated/openapi"

type S = components["schemas"]
type ExamView = S["LearningExamBlockView"]

export type ExamKind = "sat" | "ap" | "custom"
export type ExamCalculator = ExamView["calculator"]
/** `full`: scores and the review; `score`: scores only; `none`: neither. */
export type ExamResults = NonNullable<ExamView["results"]>
/** Rules of the sitting (custom exams set them; SAT and AP keep the defaults). */
export type ExamSettings = Required<
  Pick<ExamView, "break_sec" | "allow_back" | "shuffle_questions" | "shuffle_options" | "results" | "max_attempts">
>
/** Question types an exam module may ask. */
export type ExamQuestionType = "single" | "multiple" | "number" | "text" | "free"

/** A timed module of an exam section; `time_limit_sec` is 60..14400. */
export type ExamModule = {
  id: string
  title: string
  time_limit_sec: number
  questions: Question[]
}

/** A section of an exam: at most 4 modules, taken in order. */
export type ExamSection = {
  id: string
  title: string
  modules: ExamModule[]
  adaptive: boolean
}

/** The scaled score range of every section (SAT: 200..800). */
export type ExamScaling = { min_score: number; max_score: number }

/** An exam block of the step content (authoring): at most 6 sections. */
export type ExamBlock = {
  id: string
  type: "exam"
  title: string
  kind: ExamKind
  directions: string
  /** Markdown; empty means no reference sheet. */
  reference_sheet: string
  calculator: ExamCalculator
  sections: ExamSection[]
  scaling: ExamScaling | null
  /** Values of the admin exam template's parameters for this block (e.g. `show_desmos`). */
  template_params?: Record<string, boolean | string | number>
} & Partial<ExamSettings>

/** The runtime profile of a code block; `web` is a live HTML/CSS/JS preview, `validate` checks a config file. */
export type CodeRuntime = "javascript" | "sql" | "python" | "c" | "cpp" | "r" | "haskell" | "web" | "validate"
/** Runtimes the server may grade on its own (`grading: "isolated"`). */
export const ISOLATED_RUNTIMES: readonly CodeRuntime[] = ["c", "cpp", "python", "javascript", "sql"]
export type CodeGrading = "browser" | "isolated"
export type ValidateFormat = "yaml" | "json" | "toml" | "ini"
export type WebFiles = { html: string; css: string; js: string }

/**
 * A test of a code block; a hidden test shows only its name to students. `stdin` feeds the program and
 * `expected_stdout` (when set) is compared with its output; `code` is an assertion script of the runtime.
 */
export type CodeTest = {
  id: string
  name: string
  code: string
  stdin: string
  expected_stdout: string
  hidden: boolean
}

/** A runnable code block (authoring); `solution` never reaches students. */
export type CodeBlock = {
  id: string
  type: "code"
  runtime: CodeRuntime
  instructions: string
  starter: string
  solution: string
  stdin_sample: string
  tests: CodeTest[]
  /** 1000..60000, default 5000. */
  time_limit_ms: number
  memory_mb: number
  grading: CodeGrading
  validate_format: ValidateFormat | null
  json_schema: Record<string, unknown> | null
  web_files: WebFiles | null
  graded: boolean
}

/** An author-uploaded HTML widget (authoring); empty `package_id` means not uploaded yet. */
export type HtmlBlock = {
  id: string
  type: "html"
  title: string
  /** `upload`: a sandboxed package; `embed`: an approved provider page framed directly. */
  source: "upload" | "embed"
  package_id: string
  entry: "index.html"
  /** Embed mode: the provider page, normalised by the server (e.g. Scratch `/projects/{id}/embed`). */
  embed_url: string
  /** Upload mode: approved origins the widget may nest in its own frames. */
  allowed_sources: string[]
  /** 200..2000, default 600. */
  height_px: number
  allow_fullscreen: boolean
  graded: boolean
}

/** An exam as the student sees it: structure and timing, no questions or answers. */
export type LearningExamBlock = {
  id: string
  type: "exam"
  title: string
  kind: ExamKind
  directions: string
  reference_sheet: string
  calculator: ExamCalculator
  sections: {
    id: string
    title: string
    adaptive: boolean
    modules: { id: string; title: string; time_limit_sec: number; questions_count: number }[]
  }[]
  scaling: ExamScaling | null
  template_params?: Record<string, boolean | string | number>
  passed: boolean
  /** My exam result once finished (raw points). */
  result?: BlockResult | null
} & Partial<ExamSettings>

/** A test as the student sees it; hidden tests have empty `code`, `stdin` and `expected_stdout`. */
export type LearningCodeTest = {
  id: string
  name: string
  hidden: boolean
  code: string
  stdin: string
  expected_stdout: string
}

/** A code block as the student sees it: no solution; with `grading: "isolated"` hidden tests are not listed. */
export type LearningCodeBlock = {
  id: string
  type: "code"
  runtime: CodeRuntime
  instructions: string
  starter: string
  stdin_sample: string
  tests: LearningCodeTest[]
  time_limit_ms: number
  memory_mb: number
  grading: CodeGrading
  validate_format: ValidateFormat | null
  json_schema: Record<string, unknown> | null
  web_files: WebFiles | null
  graded: boolean
  passed: boolean
  /** My best reported score (graded blocks). */
  result?: BlockResult | null
}

/** My saved draft of a code block (empty fields when none is saved). */
export type LearningCodeDraft = { source: string; stdin: string; files?: WebFiles | null }

/** POST .../grade: source code, or a WebAssembly module compiled in the browser (c/cpp). */
export type LearningGradeBody = { source: string | null; wasm_b64: string | null; stdin?: string | null }

export type LearningGradeTestResult = {
  test_id: string
  passed: boolean
  hidden: boolean
  stdout?: string | null
  /** For hidden tests only an error category. */
  error?: string | null
}

/** The server's grade: `passed` of `total` tests; `score` is 0..100. */
export type LearningGrade = { passed: number; total: number; score: number; results: LearningGradeTestResult[] }

/** An active runtime: its files are served same-origin under `base_url`; `entry` is the loader file. */
export type ActiveRuntime = { runtime: string; version: string; base_url: string; entry: string }

/** The hidden tests of a graded code block, fetched on submit. */
export type LearningHiddenTests = { tests: LearningCodeTest[] }

export type LearningHtmlBlock = {
  id: string
  type: "html"
  title: string
  source: "upload" | "embed"
  package_id: string
  entry: string
  embed_url: string
  /** The provider's own page: always offered as "open in a new tab". */
  open_url: string
  /** Embed mode: the origin the frame loads from. */
  frame_origin: string
  allowed_sources: string[]
  height_px: number
  allow_fullscreen: boolean
  graded: boolean
  passed: boolean
  /** My best reported score (graded widgets). */
  result?: BlockResult | null
}

export type ExamStatus = "not_started" | "in_module" | "between" | "finished"

/** Where a module sits in the exam (`module_no` is 2 for either adaptive second module). */
export type ExamModuleRef = {
  section_id: string
  module_id: string
  section_title: string
  module_title: string
  section_no: number
  module_no: number
  time_limit_sec: number
  questions_count: number
}

/** A question of an exam module, without correctness. */
export type ExamQuestion = {
  id: string
  type: string
  prompt: string
  points: number
  options?: { id: string; text: string }[] | null
  passage?: S["LearningAttemptQuestionView"]["passage"]
}

/** The rendered admin exam template of one question, per device. */
export type ExamQuestionFrame = { question_id: string; desktop_url: string; mobile_url: string }

/** The open module: its server deadline, questions and my saved answers. */
export type ExamModuleRun = ExamModuleRef & {
  started_at: string
  deadline_at: string
  questions: ExamQuestion[]
  answers: Record<string, Answer>
  /** Template pages per question (sandboxed iframes); empty when the exam kind has no template. */
  frames?: ExamQuestionFrame[]
  /** Furthest answered question (run order); without `allow_back`, earlier ones are locked. */
  reached?: S["LearningExamModuleRunView"]["reached"]
}

export type ExamSectionScore = {
  section_id: string
  title: string
  score: number
  max_score: number
  scaled_score: number | null
}

export type ExamReviewItem = {
  question_id: string
  correct: boolean
  correct_answer: Record<string, unknown> | null
  explanation: string | null
}

export type ExamModuleReview = ExamModuleRef & {
  late: boolean
  score: number
  max_score: number
  questions: ExamQuestion[]
  answers: Record<string, Answer>
  review: ExamReviewItem[]
}

export type ExamResult = {
  finished_at: string
  score: number
  max_score: number
  scaled_total: number | null
  scaled_min: number | null
  scaled_max: number | null
  sections: ExamSectionScore[]
  modules: ExamModuleReview[]
}

/** GET/POST .../blocks/{block_id}/exam*: my sitting. Mirrors LearningExamSessionView. */
export type ExamSession = {
  block_id: string
  status: ExamStatus
  server_now: string
  modules_done: number
  current: ExamModuleRun | null
  next: ExamModuleRef | null
  next_is_new_section: boolean
  result: ExamResult | null
  /** 1-based number of this sitting and the retakes still allowed after it. */
  attempt?: S["LearningExamSessionView"]["attempt"]
  attempts_left?: S["LearningExamSessionView"]["attempts_left"]
}

export type AiReviewTemplate = "review_table" | "rubric_checklist" | "strengths_cards" | "image_gallery"
export type AiReviewFileKind = "pdf" | "docx" | "pptx" | "image" | "text"

/** One row of the review: a criterion, what it means and its top score (0..100). */
export type AiReviewCriterion = { name: string; description: string; max_score: number }

/** A reference file the teacher uploaded; never shown to students. */
export type AiReviewFile = { file_id: string; name: string }

/** An AI reviewer of a student's work (authoring). The prompt, files, private topics and criteria descriptions stay
 * on the server; only the title, public instructions, limits and template reach students. */
export type AiReviewBlock = {
  id: string
  type: "ai_review"
  title: string
  instructions_public: string
  teacher_prompt: string
  output_template: AiReviewTemplate
  /** At most 20. */
  criteria: AiReviewCriterion[]
  use_course_materials: boolean
  /** At most 10. */
  reference_files: AiReviewFile[]
  web_search: boolean
  /** Allow the reviewer to use external sources (default false). */
  external_sources?: boolean
  /** At most 30, each up to 200 characters. */
  private_topics: string[]
  /** 1..20, default 3. */
  max_submissions: number
  /** 0..100, default 60: the share of the criteria points a final review needs to pass the block. */
  pass_threshold_pct: number
  /** At least one. */
  accepted_types: AiReviewFileKind[]
}

/** An AI review block as the student sees it (mirrors LearningAiReviewBlockView). */
export type LearningAiReviewBlock = {
  id: string
  type: "ai_review"
  title: string
  instructions_public: string
  output_template: AiReviewTemplate
  criteria: { name: string; max_score: number }[]
  max_submissions: number
  accepted_types: AiReviewFileKind[]
  /** True once I have a reviewed session for the block. */
  passed: boolean | null
}
