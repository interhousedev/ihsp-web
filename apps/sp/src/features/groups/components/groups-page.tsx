"use client"

import { getSpGroupsQuery, type SpGroupItem } from "@ihsp/api"
import { QueryState } from "@ihsp/features-core"
import { useT } from "@ihsp/i18n"
import {
  Input,
  PageContainer,
  StateView,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useState } from "react"
import { filterGroups, groupHref } from "../utils/group-filter"
import { StudentSearch } from "./student-search"

/** `/groups/`: every lyceum group with curator, head student, homeroom and size; a name filter and a student search. */
export function GroupsPage() {
  const t = useT("groupsDirectory")
  const query = useQuery(getSpGroupsQuery())
  const [filter, setFilter] = useState("")

  return (
    <PageContainer title={t("title")}>
      <div className="flex flex-col gap-4 pb-20">
        <StudentSearch />
        <Input
          type="search"
          value={filter}
          aria-label={t("filterLabel")}
          placeholder={t("filterPlaceholder")}
          className="min-h-11 md:min-h-9 md:max-w-sm"
          onChange={(event) => setFilter(event.target.value)}
        />
        <QueryState query={query} rows={5}>
          {(groups) => {
            const shown = filterGroups(groups, filter)
            if (groups.length === 0) return <StateView state="empty" emptyText={t("empty")} />
            if (shown.length === 0) return <StateView state="empty" emptyText={t("noMatch")} />
            return <GroupsList groups={shown} />
          }}
        </QueryState>
      </div>
    </PageContainer>
  )
}

function GroupsList({ groups }: { groups: SpGroupItem[] }) {
  const t = useT("groupsDirectory")
  const dash = t("notSet")
  return (
    <>
      <ul aria-label={t("title")} className="flex flex-col gap-2 md:hidden">
        {groups.map((group) => (
          <li key={group.id} className="bg-card rounded-card border p-4">
            <Link href={groupHref(group.id)} className="text-base font-semibold">
              {group.name}
            </Link>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted-foreground">{t("curator")}</dt>
              <dd className="break-words">{group.curator?.full_name ?? dash}</dd>
              <dt className="text-muted-foreground">{t("headStudent")}</dt>
              <dd className="break-words">{group.head_student?.full_name ?? dash}</dd>
              <dt className="text-muted-foreground">{t("homeroom")}</dt>
              <dd>{group.homeroom ?? dash}</dd>
              <dt className="text-muted-foreground">{t("studentsCount")}</dt>
              <dd className="tabular-nums">{group.students_count}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("curator")}</TableHead>
              <TableHead>{t("headStudent")}</TableHead>
              <TableHead>{t("homeroom")}</TableHead>
              <TableHead className="text-right">{t("studentsCount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.id}>
                <TableCell className="font-medium">
                  <Link href={groupHref(group.id)}>{group.name}</Link>
                </TableCell>
                <TableCell>{group.curator?.full_name ?? dash}</TableCell>
                <TableCell>{group.head_student?.full_name ?? dash}</TableCell>
                <TableCell>{group.homeroom ?? dash}</TableCell>
                <TableCell className="text-right tabular-nums">{group.students_count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
