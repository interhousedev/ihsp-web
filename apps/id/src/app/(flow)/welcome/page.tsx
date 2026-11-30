"use client"

import { Suspense } from "react"
import { FlowSkeleton } from "@/features/shared/components/flow-skeleton"
import { WelcomeTour } from "@/features/welcome/components/welcome-tour"

export default function Page() {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <WelcomeTour />
    </Suspense>
  )
}
