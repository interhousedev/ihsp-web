"use client"

import { Suspense } from "react"
import { GroupPage } from "@/features/groups/components/group-page"
import { SpShell } from "@/features/shell/components/sp-shell"

export default function Page() {
  return (
    <SpShell>
      <Suspense>
        <GroupPage />
      </Suspense>
    </SpShell>
  )
}
