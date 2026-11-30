"use client"

import { type CaptionTrack, uploadFile } from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Alert, AlertDescription, Button, Checkbox, Field, FieldDescription, FieldLabel, Icons, Input } from "@ihsp/ui"
import { type ChangeEvent, useId, useRef, useState } from "react"

type Lang = CaptionTrack["lang"]

/** A caption track as stored: an uploaded file (`file_id`) or, for an interactive video, a link (`url`). */
export type EditableCaptionTrack = Omit<CaptionTrack, "file_id"> & { file_id: string | null; url?: string }

const LANGS: Lang[] = ["uz", "ru", "en"]
const VTT_ACCEPT = "text/vtt,.vtt"

/**
 * WebVTT caption tracks of a video block (WCAG 1.2.2): one optional `.vtt` per language with a label shown in the
 * player's captions menu, and at most one track turned on by default.
 */
export function CaptionTracksEditor({
  tracks,
  onChange,
  allowUrl = false,
}: {
  tracks: EditableCaptionTrack[]
  onChange: (tracks: EditableCaptionTrack[]) => void
  /** Interactive video: a track may also be a link to a `.vtt` file instead of an upload. */
  allowUrl?: boolean
}) {
  const t = useT("stepEditor")
  const errorMessage = useErrorMessage()
  const [busy, setBusy] = useState<Lang | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [rejected, setRejected] = useState(false)

  async function upload(lang: Lang, file: File) {
    setBusy(lang)
    setError(null)
    setRejected(false)
    try {
      const stored = await uploadFile(file, "lms_captions")
      if (stored.status === "rejected") {
        setRejected(true)
        return
      }
      const current = tracks.find((track) => track.lang === lang)
      const next: EditableCaptionTrack = {
        lang,
        label: current?.label || t(`captions.languages.${lang}`),
        file_id: stored.id,
        default: current?.default ?? tracks.length === 0,
        ...(allowUrl ? { url: "" } : {}),
      }
      onChange(LANGS.flatMap((code) => (code === lang ? [next] : tracks.filter((track) => track.lang === code))))
    } catch (caught) {
      setError(caught)
    } finally {
      setBusy(null)
    }
  }

  /** A caption track by link (no file): an empty link removes a track that has no file. */
  function setUrl(lang: Lang, url: string) {
    const current = tracks.find((track) => track.lang === lang)
    if (!url && !current?.file_id) {
      onChange(tracks.filter((track) => track.lang !== lang))
      return
    }
    const next: EditableCaptionTrack = {
      lang,
      label: current?.label || t(`captions.languages.${lang}`),
      file_id: null,
      url,
      default: current?.default ?? tracks.length === 0,
    }
    onChange(LANGS.flatMap((code) => (code === lang ? [next] : tracks.filter((track) => track.lang === code))))
  }

  function update(lang: Lang, patch: Partial<EditableCaptionTrack>) {
    onChange(
      tracks.map((track) =>
        track.lang === lang ? { ...track, ...patch } : patch.default ? { ...track, default: false } : track,
      ),
    )
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">{t("captions.title")}</legend>
      <p className="text-muted-foreground text-sm">{t("captions.hint")}</p>
      {LANGS.map((lang) => (
        <CaptionRow
          key={lang}
          lang={lang}
          track={tracks.find((track) => track.lang === lang) ?? null}
          busy={busy !== null}
          uploading={busy === lang}
          allowUrl={allowUrl}
          onPick={(file) => void upload(lang, file)}
          onChange={(patch) => update(lang, patch)}
          onUrl={(url) => setUrl(lang, url)}
          onRemove={() => onChange(tracks.filter((track) => track.lang !== lang))}
        />
      ))}
      {error || rejected ? (
        <Alert variant="destructive">
          <AlertDescription>{rejected ? t("captions.rejected") : errorMessage(error)}</AlertDescription>
        </Alert>
      ) : null}
    </fieldset>
  )
}

function CaptionRow({
  lang,
  track,
  busy,
  uploading,
  allowUrl,
  onPick,
  onChange,
  onUrl,
  onRemove,
}: {
  lang: Lang
  track: EditableCaptionTrack | null
  busy: boolean
  uploading: boolean
  allowUrl: boolean
  onPick: (file: File) => void
  onChange: (patch: Partial<EditableCaptionTrack>) => void
  onUrl: (url: string) => void
  onRemove: () => void
}) {
  const t = useT("stepEditor")
  const labelId = useId()
  const urlId = useId()
  const input = useRef<HTMLInputElement>(null)
  const language = t(`captions.languages.${lang}`)

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (file) onPick(file)
  }

  return (
    <div className="flex flex-col gap-2 border-t pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{language}</span>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="min-h-11 md:min-h-8"
          >
            <Icons.upload aria-hidden />
            {uploading ? t("captions.uploading") : track ? t("captions.replace") : t("captions.upload")}
          </Button>
          {track ? (
            <Button type="button" variant="ghost" disabled={busy} onClick={onRemove} className="min-h-11 md:min-h-8">
              <Icons.trash aria-hidden />
              {t("captions.remove")}
            </Button>
          ) : null}
          <input
            ref={input}
            type="file"
            accept={VTT_ACCEPT}
            hidden
            tabIndex={-1}
            aria-label={t("captions.file", { language })}
            onChange={pick}
          />
        </div>
      </div>
      {track ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field className="flex-1">
            <FieldLabel htmlFor={labelId}>{t("captions.label")}</FieldLabel>
            <Input
              id={labelId}
              value={track.label}
              maxLength={60}
              onChange={(event) => onChange({ label: event.target.value })}
              className="h-11 md:h-8"
            />
          </Field>
          <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
            <Checkbox checked={track.default} onCheckedChange={(on) => onChange({ default: on === true })} />
            {t("captions.default")}
          </label>
        </div>
      ) : (
        <FieldDescription>{t("captions.none")}</FieldDescription>
      )}
      {allowUrl && !track?.file_id ? (
        <Field>
          <FieldLabel htmlFor={urlId}>{t("captions.url")}</FieldLabel>
          <Input
            id={urlId}
            type="url"
            inputMode="url"
            value={track?.url ?? ""}
            placeholder="https://"
            disabled={busy}
            onChange={(event) => onUrl(event.target.value)}
            className="h-11 md:h-8"
          />
        </Field>
      ) : null}
    </div>
  )
}
