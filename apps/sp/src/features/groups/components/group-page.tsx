"use client"

import { getSpGroupQuery, isApiError, type SpGroupDetail } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { BackLink, QueryState } from "@ihsp/features-core"
import { useT } from "@ihsp/i18n"
import { PageContainer, StateView, UserAvatar } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { parseAsString, useQueryState } from "nuqs"
import { studentHref } from "../utils/group-filter"
import { GroupVisibilitySwitch } from "./group-visibility-switch"

/** `/groups/view/?id=`: curator, head student, homeroom and the student list (null when the curator hid it). */
export function GroupPage() {
  const t = useT("groupsDirectory")
  const [id] = useQueryState("id", parseAsString)
  const query = useQuery({ ...getSpGroupQuery(id ?? ""), enabled: id !== null })
  const notFound = id === null || (query.isError && isApiError(query.error) && query.error.status === 404)
  return (
    <PageContainer title={query.data?.name ?? t("title")}>
      <BackLink href="/groups/" label={t("back")} />
      {notFound ? (
        <StateView state="empty" emptyText={t("notSelected")} />
      ) : (
        <QueryState query={query} rows={4}>
          {(group) => <GroupBody group={group} />}
        </QueryState>
      )}
    </PageContainer>
  )
}

function GroupBody({ group }: { group: SpGroupDetail }) {
  const t = useT("groupsDirectory")
  const { session } = useSession()
  const dash = t("notSet")
  const isCurator = group.curator !== null && group.curator.user_id === session?.user.id
  const facts: [string, string][] = [
    [t("curator"), group.curator?.full_name ?? dash],
    [t("headStudent"), group.head_student?.full_name ?? dash],
    [t("homeroom"), group.homeroom ?? dash],
    [t("studentsCount"), String(group.students_count)],
  ]
  return (
    <div className="flex flex-col gap-4 pb-20">
      <dl className="bg-card grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-card border p-4 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {isCurator ? (
        <div className="bg-card rounded-card border px-4 py-1">
          <GroupVisibilitySwitch groupId={group.id} hidden={group.students_hidden} />
        </div>
      ) : null}
      <section aria-labelledby="group-students" className="flex flex-col gap-2">
        <h2 id="group-students" className="text-base font-semibold">
          {t("students")}
        </h2>
        {group.students === null ? (
          <p className="text-muted-foreground text-sm">{t("hiddenByCurator")}</p>
        ) : (
          <ul aria-label={t("students")} className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
            {group.students.map((student) => (
              <li key={student.user_id}>
                <Link
                  href={studentHref(student.user_id)}
                  className="bg-card flex min-h-14 items-center gap-3 rounded-card border p-3"
                >
                  <UserAvatar
                    name={student.full_name}
                    imageUrl={student.photo_url}
                    placeholder="person"
                    className="size-10 text-sm"
                  />
                  <span className="min-w-0 flex-1 break-words">{student.full_name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
