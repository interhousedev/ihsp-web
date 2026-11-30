// Course translations, whole-block variants and exam templates of @ihsp/api (lms-translations, lms-block-variants,
// lms-exam-templates).
import type {
  BlockVariantView,
  ExamTemplate,
  ExamTemplateParam,
  ExamTemplatePreview,
  TranslationFieldView,
  TranslationKey,
  TranslationsView,
} from "@ihsp/api"
import { HttpResponse, http } from "msw"
import { apiUrl, nextId, param, readJson } from "./utils"

/** A translated field as the server returns it after a review: stored, reviewed and current. */
function reviewedField(key: TranslationKey): TranslationFieldView {
  return {
    ...key,
    origin: "ai",
    review: "reviewed",
    source: "Fractions",
    status: "current",
    text: "Kasrlar",
  } as TranslationFieldView
}

export const examParamsFixture: ExamTemplateParam[] = [
  {
    name: "show_timer",
    type: "bool",
    default: true,
    label: { en: "Show the timer", ru: "Показывать таймер", uz: "Taymerni koʻrsatish" },
  },
]

export const examTemplatesFixture: ExamTemplate[] = [
  {
    kind: "sat",
    variant: "desktop",
    builtin: false,
    source: "<main>{{ question.text }}</main>",
    params_schema: examParamsFixture,
    updated_at: "2026-11-01T09:00:00Z",
  },
]

export const lmsTranslationsHandlers = [
  http.post(apiUrl("/v1/lms/courses/:courseId/translations/review"), async ({ request }) => {
    const body = await readJson<{ lang: string; items: TranslationKey[] }>(request)
    const view: TranslationsView = {
      fields: (body.items ?? []).map(reviewedField),
      languages: ["uz", "ru", "en"],
      source_lang: "en",
    }
    return HttpResponse.json(view)
  }),
  http.post(apiUrl("/v1/lms/courses/:courseId/translations/ai-draft"), () =>
    HttpResponse.json({ job_id: nextId(7) }, { status: 202 }),
  ),
  http.post(apiUrl("/v1/lms/courses/:courseId/steps/:stepId/block-variants/:blockId/:lang/review"), ({ params }) => {
    const view: BlockVariantView = {
      block: { type: "text", html: "<p>Kasrlar</p>" },
      block_id: param(params, "blockId"),
      block_type: "text",
      lang: param(params, "lang"),
      origin: "ai",
      review: "reviewed",
      source: { type: "text", html: "<p>Fractions</p>" },
      status: "current",
    }
    return HttpResponse.json(view)
  }),
  http.get(apiUrl("/v1/lms/admin/exam-templates"), () => HttpResponse.json(examTemplatesFixture)),
  http.get(apiUrl("/v1/lms/exam-templates/:kind/params-schema"), () => HttpResponse.json(examParamsFixture)),
  http.post(apiUrl("/v1/lms/admin/exam-templates/:kind/:variant/preview"), async ({ request }) => {
    const { source } = await readJson<{ source: string }>(request)
    const preview: ExamTemplatePreview = { html: `<!doctype html><html><body>${source ?? ""}</body></html>` }
    return HttpResponse.json(preview)
  }),
]
