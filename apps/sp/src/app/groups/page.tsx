"use client"

import { Suspense } from "react"
import { GroupsPage } from "@/features/groups/components/groups-page"
import { SpShell } from "@/features/shell/components/sp-shell"

export default function Page() {
  return (
    <SpShell>
      <Suspense>
        <GroupsPage />
      </Suspense>
    </SpShell>
  )
}
