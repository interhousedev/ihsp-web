"use client"

import type { ProfilePrivacyIn } from "@ihsp/api"
import { isApiError } from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Button, Label, Switch, Textarea } from "@ihsp/ui"
import { useId } from "react"
import { toast } from "sonner"
import { useImportInterests } from "./use-profile-privacy"

export const INTERESTS_MAX = 1000

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const labelId = useId()
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="min-w-0">
        <span id={labelId} className="block text-sm font-medium">
          {label}
        </span>
        {hint ? <span className="text-muted-foreground block text-xs">{hint}</span> : null}
      </span>
      <Switch aria-labelledby={labelId} checked={checked} onCheckedChange={onChange} />
    </label>
  )
}

/** The visibility choices; used by the mandatory dialog and by the Privacy settings. */
export function PrivacyFields({
  value,
  onChange,
  withInterests = false,
}: {
  value: ProfilePrivacyIn
  onChange: (value: ProfilePrivacyIn) => void
  withInterests?: boolean
}) {
  const t = useT("profilePrivacy.fields")
  const errorMessage = useErrorMessage()
  const importer = useImportInterests()
  const interestsId = useId()
  const set = <K extends keyof ProfilePrivacyIn>(key: K, next: ProfilePrivacyIn[K]) =>
    onChange({ ...value, [key]: next })
  const importInterests = () =>
    importer.mutate(undefined, {
      onSuccess: ({ interests }) => {
        set("interests", interests.slice(0, INTERESTS_MAX))
        toast.success(t("importDone"))
      },
      onError: (error) =>
        toast.error(isApiError(error) && error.status === 404 ? t("importNone") : errorMessage(error)),
    })
  return (
    <div className="flex flex-col gap-1">
      <Toggle
        label={t("showPhoto")}
        hint={t("showPhotoHint")}
        checked={value.show_photo}
        onChange={(v) => set("show_photo", v)}
      />
      <Toggle
        label={t("showCertificates")}
        checked={value.show_certificates}
        onChange={(v) => set("show_certificates", v)}
      />
      <Toggle label={t("showCourses")} checked={value.show_courses} onChange={(v) => set("show_courses", v)} />
      <Toggle label={t("showBadges")} checked={value.show_badges} onChange={(v) => set("show_badges", v)} />
      <Toggle label={t("discoverable")} checked={value.discoverable} onChange={(v) => set("discoverable", v)} />
      {withInterests ? (
        <div className="mt-2 flex flex-col gap-2">
          <Label htmlFor={interestsId}>{t("interests")}</Label>
          <Textarea
            id={interestsId}
            value={value.interests}
            maxLength={INTERESTS_MAX}
            onChange={(event) => set("interests", event.target.value)}
          />
          <p className="text-muted-foreground text-xs">{t("interestsHint")}</p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-fit md:min-h-8"
            disabled={importer.isPending}
            onClick={importInterests}
          >
            {t("import")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
