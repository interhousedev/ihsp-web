"use client"

import type { ProfilePrivacyIn } from "@ihsp/api"
import { useErrorMessage, useT } from "@ihsp/i18n"
import { Button, ResponsiveDialog, buttonVariants, cn } from "@ihsp/ui"
import { useState } from "react"
import { toast } from "sonner"
import { PrivacyFields } from "./privacy-fields"
import { toPrivacyIn, useProfilePrivacy, useSaveProfilePrivacy } from "./use-profile-privacy"

/**
 * The mandatory first-time choice: it opens while the student's `confirmed_at` is empty and cannot be dismissed, only
 * answered. `retakeHref` is the identification photo page.
 */
export function ProfilePrivacyGate({ retakeHref }: { retakeHref: string }) {
  const query = useProfilePrivacy()
  if (!query.data || query.data.confirmed_at !== null) return null
  return <PrivacyDialog initial={toPrivacyIn(query.data)} retakeHref={retakeHref} />
}

function PrivacyDialog({ initial, retakeHref }: { initial: ProfilePrivacyIn; retakeHref: string }) {
  const t = useT("profilePrivacy.dialog")
  const errorMessage = useErrorMessage()
  const save = useSaveProfilePrivacy()
  const [value, setValue] = useState(initial)
  return (
    <ResponsiveDialog
      open
      onOpenChange={() => undefined}
      disablePointerDismissal
      showCloseButton={false}
      title={t("title")}
      description={t("intro")}
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(value, { onError: (error) => toast.error(errorMessage(error)) })
      }}
      footer={
        <Button type="submit" className="min-h-11 md:min-h-8" disabled={save.isPending}>
          {t("submit")}
        </Button>
      }
    >
      <section className="bg-muted/40 flex flex-col gap-2 rounded-card border p-3 text-sm">
        <h3 className="font-semibold">{t("photosTitle")}</h3>
        <p>{t("idPhoto")}</p>
        <p>{t("profilePhoto")}</p>
        <p className="text-muted-foreground">{t("retakeText")}</p>
        <a href={retakeHref} className={cn(buttonVariants({ variant: "outline" }), "min-h-11 w-fit md:min-h-8")}>
          {t("retake")}
        </a>
      </section>
      <PrivacyFields value={value} onChange={setValue} />
      <p className="text-muted-foreground text-sm">{t("later")}</p>
    </ResponsiveDialog>
  )
}
