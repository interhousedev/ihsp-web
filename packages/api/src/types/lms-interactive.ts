// LMS — H5P packages and interactive video blocks (editor and learner player).
// TODO(contract): hand-written until openapi/openapi.json of iht-backend is exported with these routes.

/** An uploaded `.h5p` package, unpacked under the course; its id goes into an H5P block. */
export type H5PPackage = {
  package_id: string
  title: string
  main_library: string
  files: number
  byte_size: number
}

/** Where the player loads a package from: a signed, short-lived base path on the API (ends with `/`). */
export type H5PLaunch = { base_url: string; expires_in: number }

/** An H5P block of the step content (authoring). */
export type H5PBlock = {
  id: string
  type: "h5p"
  package_id: string
  title: string
  main_library: string
  passing_score_pct: number
}

export type InteractionKind = "question" | "note" | "link"

/** A pause of an interactive video (authoring: options carry `correct`). */
export type Interaction = {
  id: string
  at_sec: number
  kind: InteractionKind
  text: string
  options: { id: string; text: string; correct: boolean; pinned: boolean; feedback?: string }[]
  multiple: boolean
  url: string
  points: number
  /** A question that must be answered to complete the block (default true). */
  required?: boolean
  /** Stops playback at `at_sec` (default true). */
  pause?: boolean
  feedback_correct?: string
  feedback_incorrect?: string
}

export type VideoLang = "uz" | "ru" | "en"

/** A WebVTT caption track: an upload (`file_id`) or an https URL. */
export type VideoCaption = {
  lang: VideoLang
  label: string
  file_id: string | null
  url?: string
  default: boolean
}

/** A transcript of the video in one language: plain text, or an uploaded (caption) file. */
export type VideoTranscript = { lang: VideoLang; text: string; file_id: string | null }

/** An interactive video block (authoring). */
export type InteractiveVideoBlock = {
  id: string
  type: "interactive_video"
  source: "link" | "upload"
  url: string
  file_id: string | null
  caption: string
  interactions: Interaction[]
  captions?: VideoCaption[]
  transcripts?: VideoTranscript[]
}

/** My result of an H5P or interactive video block. */
export type BlockResult = { score: number; max_score: number; completed: boolean }

/** A pause of an interactive video as the student sees it (no correctness). */
export type LearningInteraction = {
  id: string
  at_sec: number
  kind: InteractionKind
  text: string
  url: string
  multiple: boolean
  points: number
  /** Only a question can be required; it must be answered (right or wrong) to complete the block. */
  required?: boolean
  /** Stops playback at `at_sec` (default true). */
  pause?: boolean
  options: { id: string; text: string }[]
}

export type InteractionAnswer = { option_ids: string[]; correct: boolean }

export type LearningH5PBlock = {
  id: string
  type: "h5p"
  package_id: string
  title: string
  main_library: string
  passing_score_pct: number
  result?: BlockResult | null
  passed: boolean
}

export type LearningInteractiveVideoBlock = {
  id: string
  type: "interactive_video"
  source: "link" | "upload"
  url: string
  file_id: string | null
  caption: string
  interactions: LearningInteraction[]
  captions?: VideoCaption[]
  transcripts?: VideoTranscript[]
  answers?: Record<string, InteractionAnswer>
  result?: BlockResult | null
  passed: boolean
}

/** `POST .../interactions/{id}/answer`: the graded answer, the right options and the block total. */
export type InteractionResult = {
  answer: InteractionAnswer
  correct_option_ids: string[]
  /** The question's correct or incorrect text for this answer ("" when none). */
  feedback?: string
  /** Feedback of each chosen option that has one. */
  option_feedback?: Record<string, string>
  result: BlockResult
}

/** `GET/PUT .../learning/steps/{step_id}/blocks/{block_id}/position`: where I stopped, in seconds. */
export type VideoPosition = { position_sec: number }

/** An xAPI statement of the H5P player (only root `completed` / `answered` ones change the result). */
export type XapiStatement = {
  verb?: { id?: string }
  result?: {
    score?: { raw?: number; max?: number; scaled?: number }
    completion?: boolean
    success?: boolean
  }
  context?: { contextActivities?: { parent?: unknown[] } }
  object?: { id?: string }
}
