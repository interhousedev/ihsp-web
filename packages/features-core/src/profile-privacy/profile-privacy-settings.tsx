"use client"

import type { ProfilePrivacyIn } from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Button, StateView, buttonVariants, cn } from "@ihsp/ui"
import { useState } from "react"
import { toast } from "sonner"
import { PrivacyFields } from "./privacy-fields"
import { toPrivacyIn, useProfilePrivacy, useSaveProfilePrivacy } from "./use-profile-privacy"

function SettingsForm({
  initial,
  retakeHref,
  tourHref,
}: {
  initial: ProfilePrivacyIn
  retakeHref: string
  tourHref: string
}) {
  const t = useT("profilePrivacy.settings")
  const errorMessage = useErrorMessage()
  const save = useSaveProfilePrivacy()
  const [value, setValue] = useState(initial)
  const link = cn(buttonVariants({ variant: "outline" }), "min-h-11 md:min-h-8")
  return (
    <div className="flex flex-col gap-4">
      <PrivacyFields value={value} onChange={setValue} withInterests />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-11 md:min-h-8"
          disabled={save.isPending}
          onClick={() =>
            save.mutate(value, {
              onSuccess: () => toast.success(t("saved")),
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
        >
          {t("save")}
        </Button>
        <a href={retakeHref} className={link}>
          {t("retakeLink")}
        </a>
        <a href={tourHref} className={link}>
          {t("tour")}
        </a>
      </div>
      <p className="text-muted-foreground text-xs">{t("idPhotoNote")}</p>
    </div>
  )
}

/** Profile → Privacy: the same choices as the first-time dialog, plus interests, the photo retake and the welcome tour. */
export function ProfilePrivacySettings({ retakeHref, tourHref }: { retakeHref: string; tourHref: string }) {
  const query = useProfilePrivacy()
  if (query.isPending) return <StateView state="loading" />
  if (query.isError || !query.data)
    return <StateView state="error" error={query.error} onRetry={() => void query.refetch()} />
  return <SettingsForm initial={toPrivacyIn(query.data)} retakeHref={retakeHref} tourHref={tourHref} />
}
