"use client"

import { StudentProfilePage } from "@/features/students/components/student-profile-page"
import { SpShell } from "@/features/shell/components/sp-shell"

export default function Page() {
  return (
    <SpShell>
      <StudentProfilePage />
    </SpShell>
  )
}
