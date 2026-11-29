"use client"

import { login } from "@ihsp/auth"
import { useT } from "@ihsp/i18n"
import { Button, Icons } from "@ihsp/ui"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { chooseGuest, useGuestChosen } from "../../shared/hooks/use-guest"

/** For a guest: starts the PKCE login and comes back to the same page. */
export function SignInButton({ className = "min-h-11" }: { className?: string }) {
  const t = useT("guest")
  const [busy, setBusy] = useState(false)
  return (
    <Button
      className={className}
      disabled={busy}
      onClick={() => {
        setBusy(true)
        login(undefined, { manual: true }).catch(() => setBusy(false))
      }}
    >
      <Icons.login aria-hidden />
      {t("signIn")}
    </Button>
  )
}

/**
 * "Continue as a guest" next to a sign-in button: remembers the choice on this device and opens `href` (when given).
 * After the choice the button gives way to the note that progress stays in this browser.
 */
export function ContinueAsGuestButton({
  href,
  className = "min-h-11",
  compact = false,
}: {
  href?: string | null
  className?: string
  compact?: boolean
}) {
  const t = useT("guest")
  const router = useRouter()
  const chosen = useGuestChosen()
  if (compact) {
    if (chosen) return null
    return (
      <Button
        variant="outline"
        className={`hidden sm:inline-flex ${className}`}
        title={t("deviceNotice")}
        onClick={chooseGuest}
      >
        {t("continueAsGuest")}
      </Button>
    )
  }
  if (chosen && !href) return <p className="text-muted-foreground text-xs">{t("deviceNotice")}</p>
  return (
    <div className="flex flex-col gap-1.5">
      <Button
        variant="outline"
        className={className}
        onClick={() => {
          chooseGuest()
          if (href) router.push(href)
        }}
      >
        {t("continueAsGuest")}
      </Button>
      <p className="text-muted-foreground text-xs">{t("deviceNotice")}</p>
    </div>
  )
}

/** The pair, laid out to stack on a phone. */
export function GuestChoice({ href, className }: { href?: string | null; className?: string }) {
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      <SignInButton className={className} />
      <ContinueAsGuestButton href={href} className={className} />
    </div>
  )
}
