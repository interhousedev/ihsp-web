"use client"

import { getConfig } from "@ihsp/config"
import { FlowCard } from "../../shared/components/flow-card"
import { LoginNameCard } from "./login-name-card"
import { LinkButton, useTr } from "@ihsp/features-core/id-account"

/** The account exists (outside Telegram: inside the Telegram web UI the registration goes on to the mini app login). */
export function RegisterDone({ login }: { login: string }) {
  const t = useTr()

  return (
    <FlowCard title={t("register.done.title")} description={t("register.done.description", { login })}>
      <LoginNameCard login={login} />
      <LinkButton href="/welcome/">{t("register.done.tour")}</LinkButton>
      <LinkButton href={getConfig().SP_URL} variant="outline" external>
        {t("register.done.open")}
      </LinkButton>
    </FlowCard>
  )
}
