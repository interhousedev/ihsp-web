import type { CodeBlock, CodeRuntime, CodeTest } from "@ihsp/api"

/** Runtimes that cannot share a block with other languages (they are not programs run on stdin). */
export const SINGLE_LANGUAGE_RUNTIMES: CodeRuntime[] = ["web", "validate"]

export type CodeVariant = { starter_code: string; solution: string; tests: CodeTest[] }

/** The block as the backend sends it, with the multi-language fields (not in the generated types yet). */
export type MultiCodeBlock = CodeBlock & { languages?: CodeRuntime[]; variants?: Record<string, CodeVariant> }

export const canHaveLanguages = (runtime: CodeRuntime) => !SINGLE_LANGUAGE_RUNTIMES.includes(runtime)

/** The languages of the block; the default runtime is always first. */
export function blockLanguages(block: MultiCodeBlock): CodeRuntime[] {
  return [block.runtime, ...(block.languages ?? []).filter((language) => language !== block.runtime)]
}

/** The starter, solution and tests of one language: the default one is the block's own fields. */
export function languageContent(block: MultiCodeBlock, language: string): CodeVariant {
  if (language === block.runtime) return { starter_code: block.starter, solution: block.solution, tests: block.tests }
  return block.variants?.[language] ?? { starter_code: "", solution: "", tests: [] }
}

/** The block with a patch applied to one language's content; other languages are untouched. */
export function patchLanguage(block: MultiCodeBlock, language: string, patch: Partial<CodeVariant>): MultiCodeBlock {
  if (language === block.runtime) {
    return {
      ...block,
      ...(patch.starter_code !== undefined ? { starter: patch.starter_code } : {}),
      ...(patch.solution !== undefined ? { solution: patch.solution } : {}),
      ...(patch.tests !== undefined ? { tests: patch.tests } : {}),
    }
  }
  return { ...block, variants: { ...block.variants, [language]: { ...languageContent(block, language), ...patch } } }
}

/** Turns a language on or off. The default language cannot be removed; removing another drops its variant. */
export function toggleLanguage(block: MultiCodeBlock, language: CodeRuntime): MultiCodeBlock {
  if (language === block.runtime || !canHaveLanguages(block.runtime) || !canHaveLanguages(language)) return block
  const current = blockLanguages(block)
  if (current.includes(language)) {
    const languages = current.filter((item) => item !== language)
    const { [language]: _dropped, ...variants } = block.variants ?? {}
    return {
      ...block,
      languages: languages.length > 1 ? languages : [],
      variants: languages.length > 1 ? variants : {},
    }
  }
  return { ...block, languages: [...current, language] }
}

/** The block after the default runtime changed: unsupported runtimes lose their extra languages. */
export function withLanguagesFor(block: MultiCodeBlock): MultiCodeBlock {
  return canHaveLanguages(block.runtime) ? block : { ...block, languages: [], variants: {} }
}
