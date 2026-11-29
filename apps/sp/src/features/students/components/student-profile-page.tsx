"use client"

import { getStudentProfileQuery, type PeerStudentProfile } from "@ihsp/api"
import { BackLink, QueryState } from "@ihsp/features-core"
import { useFormatters, useT } from "@ihsp/i18n"
import { Badge, PageContainer, StateView, UserAvatar } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import { parseAsString, useQueryState } from "nuqs"
import type { ReactNode } from "react"
import { StudentSearch } from "./student-search"

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-card flex flex-col gap-2 rounded-card border p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** The card of one student. A list that came back `null` was hidden by its owner and is left out completely. */
export function StudentProfileView({ profile }: { profile: PeerStudentProfile }) {
  const t = useT("studentProfile")
  const format = useFormatters()
  return (
    <div className="flex max-w-3xl flex-col gap-4 pb-20">
      <div className="flex items-center gap-4">
        <UserAvatar
          name={profile.full_name}
          imageUrl={profile.photo_url}
          placeholder="person"
          className="size-20 text-xl"
        />
        <div className="min-w-0">
          <h2 className="text-xl font-semibold break-words">{profile.full_name}</h2>
          {profile.group ? <p className="text-muted-foreground text-sm">{profile.group.name}</p> : null}
          <div className="mt-1 flex flex-wrap gap-2">
            {profile.rating_place !== null ? <Badge>{t("top", { place: profile.rating_place })}</Badge> : null}
            {profile.gpa !== null ? <Badge variant="secondary">{t("gpa", { gpa: profile.gpa })}</Badge> : null}
          </div>
        </div>
      </div>
      {profile.interests ? (
        <Section title={t("interests")}>
          <p className="text-sm whitespace-pre-wrap break-words">{profile.interests}</p>
        </Section>
      ) : null}
      {profile.certificates ? (
        <Section title={t("certificates")}>
          {profile.certificates.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noCertificates")}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {profile.certificates.map((item) => (
                <li key={item.id} className="flex flex-wrap justify-between gap-2">
                  {item.url ? (
                    <a href={item.url} className="text-primary underline" target="_blank" rel="noreferrer">
                      {item.title}
                    </a>
                  ) : (
                    <span>{item.title}</span>
                  )}
                  <span className="text-muted-foreground">{format.date(item.issued_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}
      {profile.courses_passed ? (
        <Section title={t("courses")}>
          {profile.courses_passed.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noCourses")}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {profile.courses_passed.map((item) => (
                <li key={item.id} className="flex flex-wrap justify-between gap-2">
                  <span>{item.title}</span>
                  <span className="text-muted-foreground">{format.date(item.completed_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}
      {profile.badges ? (
        <Section title={t("badges")}>
          {profile.badges.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noBadges")}</p>
          ) : (
            <ul className="flex flex-wrap gap-3">
              {profile.badges.map((item) => (
                <li key={item.id} className="flex w-20 flex-col items-center gap-1 text-center text-xs">
                  {item.image_url ? <img src={item.image_url} alt="" className="size-12 object-contain" /> : null}
                  <span className="break-words">{item.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}
    </div>
  )
}

/** A student's profile: `?id=<user id>`. */
export function StudentProfilePage() {
  const t = useT("studentProfile")
  const [id] = useQueryState("id", parseAsString)
  const query = useQuery({ ...getStudentProfileQuery(id ?? ""), enabled: !!id })
  return (
    <PageContainer title={query.data?.full_name ?? t("title")}>
      <BackLink href="/rating/" label={t("back")} />
      <div className="max-w-3xl">
        <StudentSearch />
      </div>
      {id ? (
        <QueryState query={query} rows={5}>
          {(profile) => <StudentProfileView profile={profile} />}
        </QueryState>
      ) : (
        <StateView state="empty" emptyText={t("notFound")} />
      )}
    </PageContainer>
  )
}
