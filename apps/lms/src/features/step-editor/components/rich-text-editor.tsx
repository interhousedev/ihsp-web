"use client"

import { getFileUrl, type FileItem } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import {
  Button,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBold,
  IconCode,
  IconH2,
  IconH3,
  IconH4,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
  IconQuote,
  IconSeparatorHorizontal,
  IconSourceCode,
  IconStrikethrough,
  IconTable,
  IconUnderline,
  IconWorld,
  Input,
  cn,
} from "@ihsp/ui"
import { Image } from "@tiptap/extension-image"
import { Link } from "@tiptap/extension-link"
import { Placeholder } from "@tiptap/extension-placeholder"
import { Table } from "@tiptap/extension-table"
import { TableCell } from "@tiptap/extension-table-cell"
import { TableHeader } from "@tiptap/extension-table-header"
import { TableRow } from "@tiptap/extension-table-row"
import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import { StarterKit } from "@tiptap/starter-kit"
import { useEffect, useRef, useState } from "react"
import { RICH_HTML_CLASSES } from "@ihsp/features-core/rich-text"
import { EditorToolbar } from "./editor-toolbar"
import { ImageUploadButton } from "./image-upload-button"
import { ToolbarButton } from "./toolbar-button"
import { useApprovedOrigins } from "../../player/hooks/use-frame-gate"
import { isScratchEditorUrl, turbowarpPlayerUrl } from "../../player/utils/embed-providers"
import { EmbedFrame, embedSrcFrom } from "../utils/embed-frame"

/** Links may point to the web (http, https) or to an e-mail address; nothing else (no javascript:, data:). */
export function isAllowedLink(url: string): boolean {
  return /^(https?:\/\/[^\s]+|mailto:[^\s]+)$/i.test(url.trim())
}

const FILE_SRC = /^\/files\/([0-9a-f-]{36})$/i

/**
 * Shows a stored `/files/<id>` image through a short-lived signed URL. Only the view
 * changes: the node keeps `src="/files/<id>"`, so `getHTML()` saves the stable reference.
 */
export const SignedImage = Image.extend({
  addNodeView() {
    return ({ node, HTMLAttributes }) => {
      const img = document.createElement("img")
      let current = ""
      const show = (attrs: Record<string, unknown>) => {
        for (const [key, raw] of Object.entries(attrs)) {
          if (key === "src" || raw == null) continue
          img.setAttribute(key, String(raw))
        }
        const src = typeof attrs.src === "string" ? attrs.src : ""
        if (src === current) return
        current = src
        const match = FILE_SRC.exec(src)
        if (!match) {
          img.setAttribute("src", src)
          return
        }
        img.removeAttribute("src")
        getFileUrl(match[1], { disposition: "inline" })
          .then(({ url }) => {
            if (current === src) img.setAttribute("src", url)
          })
          .catch(() => undefined)
      }
      show({ ...HTMLAttributes, src: node.attrs.src })
      return {
        dom: img,
        update: (updated) => {
          if (updated.type !== node.type) return false
          show(updated.attrs)
          return true
        },
      }
    }
  },
})

/** A WYSIWYG field for a text block: the author edits formatted text and `onChange` receives HTML. */
export function RichTextEditor({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: string
  onChange: (html: string) => void
  label: string
  disabled?: boolean
}) {
  const t = useT("richTextEditor")
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState("")
  const [linkError, setLinkError] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [embedOpen, setEmbedOpen] = useState(false)
  const [embedInput, setEmbedInput] = useState("")
  const approved = useApprovedOrigins()
  // The last HTML the editor emitted; any other value came from outside and is loaded.
  const lastEmitted = useRef(value)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, heading: { levels: [2, 3, 4] } }),
      Link.configure({ openOnClick: false, autolink: false, isAllowedUri: (url) => isAllowedLink(url) }),
      SignedImage,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      EmbedFrame,
      Placeholder.configure({ placeholder: t("placeholder") }),
    ],
    content: value,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label },
    },
    onUpdate: ({ editor: current }) => {
      // An emptied editor stores "" (not "<p></p>"), like a block nobody typed into.
      const html = current.isEmpty ? "" : current.getHTML()
      lastEmitted.current = html
      onChange(html)
    },
  })

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.setEditable(!disabled, false)
  }, [editor, disabled])

  useEffect(() => {
    if (!editor || editor.isDestroyed || value === lastEmitted.current) return
    lastEmitted.current = value
    editor.commands.setContent(value, { emitUpdate: false })
  }, [editor, value])

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      h2: current?.isActive("heading", { level: 2 }) ?? false,
      h3: current?.isActive("heading", { level: 3 }) ?? false,
      h4: current?.isActive("heading", { level: 4 }) ?? false,
      bold: current?.isActive("bold") ?? false,
      italic: current?.isActive("italic") ?? false,
      underline: current?.isActive("underline") ?? false,
      strike: current?.isActive("strike") ?? false,
      code: current?.isActive("code") ?? false,
      codeBlock: current?.isActive("codeBlock") ?? false,
      quote: current?.isActive("blockquote") ?? false,
      bulletList: current?.isActive("bulletList") ?? false,
      orderedList: current?.isActive("orderedList") ?? false,
      link: current?.isActive("link") ?? false,
      canUndo: current?.can().undo() ?? false,
      canRedo: current?.can().redo() ?? false,
    }),
  })

  const chain = () => editor?.chain().focus()
  const off = disabled || !editor

  function openLink() {
    if (!editor) return
    setLinkUrl((editor.getAttributes("link").href as string | undefined) ?? "https://")
    setLinkError(false)
    setLinkOpen(true)
  }

  function applyLink() {
    const url = linkUrl.trim()
    if (url === "") chain()?.extendMarkRange("link").unsetLink().run()
    else if (isAllowedLink(url)) chain()?.extendMarkRange("link").setLink({ href: url }).run()
    else {
      setLinkError(true)
      return
    }
    setLinkOpen(false)
  }

  const embedSrc = embedSrcFrom(embedInput)
  const embedOrigin = embedSrc ? new URL(embedSrc).origin : null
  const embedScratchEditor = embedSrc !== null && isScratchEditorUrl(embedSrc)
  const embedPlayer = embedScratchEditor ? turbowarpPlayerUrl(embedSrc) : null
  const embedNotApproved = embedOrigin !== null && !embedScratchEditor && !approved.has(embedOrigin)

  function applyEmbed() {
    if (!embedSrc) return
    chain()
      ?.insertContent({ type: EmbedFrame.name, attrs: { src: embedSrc } })
      .run()
    setEmbedOpen(false)
    setEmbedInput("")
  }

  return (
    <div className="flex flex-col gap-2">
      <EditorToolbar label={t("toolbar")} onEscape={() => editor?.commands.focus()} className="flex-wrap gap-0.5">
        <ToolbarButton
          label={t("h2")}
          icon={IconH2}
          pressed={state?.h2}
          disabled={off}
          onPress={() => chain()?.toggleHeading({ level: 2 }).run()}
        />
        <ToolbarButton
          label={t("h3")}
          icon={IconH3}
          pressed={state?.h3}
          disabled={off}
          onPress={() => chain()?.toggleHeading({ level: 3 }).run()}
        />
        <ToolbarButton
          label={t("h4")}
          icon={IconH4}
          pressed={state?.h4}
          disabled={off}
          onPress={() => chain()?.toggleHeading({ level: 4 }).run()}
        />
        <ToolbarButton
          label={t("bold")}
          icon={IconBold}
          pressed={state?.bold}
          disabled={off}
          onPress={() => chain()?.toggleBold().run()}
        />
        <ToolbarButton
          label={t("italic")}
          icon={IconItalic}
          pressed={state?.italic}
          disabled={off}
          onPress={() => chain()?.toggleItalic().run()}
        />
        <ToolbarButton
          label={t("underline")}
          icon={IconUnderline}
          pressed={state?.underline}
          disabled={off}
          onPress={() => chain()?.toggleUnderline().run()}
        />
        <ToolbarButton
          label={t("strike")}
          icon={IconStrikethrough}
          pressed={state?.strike}
          disabled={off}
          onPress={() => chain()?.toggleStrike().run()}
        />
        <ToolbarButton
          label={t("code")}
          icon={IconCode}
          pressed={state?.code}
          disabled={off}
          onPress={() => chain()?.toggleCode().run()}
        />
        <ToolbarButton
          label={t("codeBlock")}
          icon={IconSourceCode}
          pressed={state?.codeBlock}
          disabled={off}
          onPress={() => chain()?.toggleCodeBlock().run()}
        />
        <ToolbarButton
          label={t("quote")}
          icon={IconQuote}
          pressed={state?.quote}
          disabled={off}
          onPress={() => chain()?.toggleBlockquote().run()}
        />
        <ToolbarButton
          label={t("bulletList")}
          icon={IconList}
          pressed={state?.bulletList}
          disabled={off}
          onPress={() => chain()?.toggleBulletList().run()}
        />
        <ToolbarButton
          label={t("orderedList")}
          icon={IconListNumbers}
          pressed={state?.orderedList}
          disabled={off}
          onPress={() => chain()?.toggleOrderedList().run()}
        />
        <ToolbarButton label={t("link")} icon={IconLink} pressed={state?.link} disabled={off} onPress={openLink} />
        <ImageUploadButton
          onUploaded={(file) => {
            setUploadError(null)
            // The sanitizer keeps images served from our own `/files/` path.
            chain()
              ?.setImage({ src: `/files/${encodeURIComponent(file.id)}`, alt: file.name })
              .run()
          }}
          onError={setUploadError}
        />
        <ToolbarButton
          label={t("table")}
          icon={IconTable}
          disabled={off}
          onPress={() => chain()?.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        />
        <ToolbarButton
          label={t("rule")}
          icon={IconSeparatorHorizontal}
          disabled={off}
          onPress={() => chain()?.setHorizontalRule().run()}
        />
        <ToolbarButton
          label={t("embed")}
          icon={IconWorld}
          pressed={embedOpen}
          disabled={off}
          onPress={() => {
            setLinkOpen(false)
            setEmbedOpen((open) => !open)
          }}
        />
        <ToolbarButton
          label={t("undo")}
          icon={IconArrowBackUp}
          disabled={off || !state?.canUndo}
          onPress={() => chain()?.undo().run()}
        />
        <ToolbarButton
          label={t("redo")}
          icon={IconArrowForwardUp}
          disabled={off || !state?.canRedo}
          onPress={() => chain()?.redo().run()}
        />
      </EditorToolbar>
      {linkOpen ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={linkUrl}
            aria-label={t("linkUrl")}
            aria-invalid={linkError}
            inputMode="url"
            className="min-h-11 min-w-0 flex-1 md:min-h-8"
            onChange={(event) => {
              setLinkUrl(event.target.value)
              setLinkError(false)
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return
              event.preventDefault()
              applyLink()
            }}
          />
          <Button type="button" size="sm" className="min-h-11 md:min-h-8" onClick={applyLink}>
            {t("linkApply")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11 md:min-h-8"
            onClick={() => setLinkOpen(false)}
          >
            {t("linkCancel")}
          </Button>
          {linkError ? (
            <p role="alert" className="text-destructive w-full text-xs">
              {t("linkInvalid")}
            </p>
          ) : null}
        </div>
      ) : null}
      {embedOpen ? (
        <div className="flex flex-col gap-2 rounded-md border p-2" data-embed-panel>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={embedInput}
              aria-label={t("embedUrl")}
              placeholder={t("embedUrl")}
              aria-invalid={embedInput.trim() !== "" && !embedSrc}
              className="min-h-11 min-w-0 flex-1 md:min-h-8"
              onChange={(event) => setEmbedInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                applyEmbed()
              }}
            />
            <Button type="button" size="sm" className="min-h-11 md:min-h-8" disabled={!embedSrc} onClick={applyEmbed}>
              {t("embedApply")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11 md:min-h-8"
              onClick={() => setEmbedOpen(false)}
            >
              {t("embedCancel")}
            </Button>
          </div>
          {embedInput.trim() !== "" && !embedSrc ? (
            <p role="alert" className="text-destructive text-xs">
              {t("embedInvalid")}
            </p>
          ) : null}
          {embedNotApproved ? (
            <p role="status" className="text-muted-foreground text-xs" data-embed-not-approved>
              {t("embedNotApproved", { origin: embedOrigin ?? "" })}
            </p>
          ) : null}
          {embedScratchEditor && embedSrc ? (
            <div className="flex flex-wrap items-center gap-2">
              <p role="status" className="text-muted-foreground text-xs">
                {t("embedScratchEditor")}
              </p>
              {embedPlayer ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11 md:min-h-8"
                  onClick={() => setEmbedInput(embedPlayer)}
                >
                  {t("embedUseTurbowarp")}
                </Button>
              ) : null}
            </div>
          ) : null}
          {embedSrc && !embedScratchEditor ? (
            <div className="aspect-video w-full overflow-hidden rounded-md border" data-embed-panel-preview>
              <iframe
                key={embedSrc}
                src={embedSrc}
                title={embedSrc}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                className="block size-full border-0"
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {uploadError ? (
        <p role="alert" className="text-destructive text-xs">
          {uploadError}
        </p>
      ) : null}
      <div
        className={cn(
          "border-input rounded-md border p-3",
          disabled && "opacity-60",
          RICH_HTML_CLASSES,
          "[&_.ProseMirror]:min-h-48 [&_.ProseMirror]:outline-none",
          "[&_.ProseMirror_.selectedCell]:bg-primary/10",
          "[&_.ProseMirror_p.is-editor-empty:first-child::before]:text-muted-foreground",
          "[&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",
          "[&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none",
          "[&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0",
        )}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
