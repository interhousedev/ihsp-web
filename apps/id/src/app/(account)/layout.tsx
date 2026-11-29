"use client"

import { RequireAuth } from "@ihsp/auth"
import { ProfilePrivacyGate } from "@ihsp/features-core"
import { getConfig } from "@ihsp/config"
import type { ReactNode } from "react"
import { AccountShell } from "@/features/account/components/account-shell"

/** The security area: it needs a login as OAuth client `id` and uses the sidebar shell. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AccountShell>{children}</AccountShell>
      <ProfilePrivacyGate retakeHref={`${getConfig().SP_URL}/profile/face/`} />
    </RequireAuth>
  )
}
