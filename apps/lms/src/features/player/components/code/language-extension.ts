import { cpp } from "@codemirror/lang-cpp"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { python } from "@codemirror/lang-python"
import { sql } from "@codemirror/lang-sql"
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language"
import { haskell } from "@codemirror/legacy-modes/mode/haskell"
import { r } from "@codemirror/legacy-modes/mode/r"
import type { Extension } from "@codemirror/state"
import { EditorView } from "@codemirror/view"
import type { CodeRuntime } from "@ihsp/api"
import { tags } from "@lezer/highlight"

const support: Record<CodeRuntime, () => Extension> = {
  python: () => python(),
  javascript: () => javascript(),
  sql: () => sql(),
  c: () => cpp(),
  cpp: () => cpp(),
  r: () => StreamLanguage.define(r),
  haskell: () => StreamLanguage.define(haskell),
  web: () => html(),
  // Config files (JSON, YAML, …): JavaScript highlighting reads JSON well and does no harm to the rest.
  validate: () => javascript(),
}

/** Token colours as CSS variables, so one highlight style serves the light and the dark theme. */
const palette = EditorView.theme({
  "&": {
    "--cm-keyword": "#7c3aed",
    "--cm-string": "#15803d",
    "--cm-number": "#b45309",
    "--cm-comment": "#6b7280",
    "--cm-function": "#1d4ed8",
    "--cm-type": "#0e7490",
    "--cm-tag": "#be123c",
    "--cm-attribute": "#a16207",
  },
  ".dark &": {
    "--cm-keyword": "#c4b5fd",
    "--cm-string": "#86efac",
    "--cm-number": "#fcd34d",
    "--cm-comment": "#9ca3af",
    "--cm-function": "#93c5fd",
    "--cm-type": "#67e8f9",
    "--cm-tag": "#fda4af",
    "--cm-attribute": "#fde68a",
  },
})

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.modifier], color: "var(--cm-keyword)" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: "var(--cm-string)" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: "var(--cm-number)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--cm-comment)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "var(--cm-function)" },
  { tag: [tags.typeName, tags.className, tags.namespace], color: "var(--cm-type)" },
  { tag: [tags.tagName, tags.angleBracket], color: "var(--cm-tag)" },
  { tag: [tags.attributeName, tags.propertyName], color: "var(--cm-attribute)" },
  { tag: tags.meta, color: "var(--cm-comment)" },
  { tag: tags.invalid, color: "var(--destructive)" },
])

/** Syntax highlighting of a runtime's language with a highlight style readable in the light and the dark theme. */
export function languageExtension(runtime: CodeRuntime): Extension {
  return [support[runtime](), palette, syntaxHighlighting(highlight)]
}
