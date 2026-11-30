"use client"

import { STUDENT_SEARCH_MIN_CHARS, searchStudentsQuery } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Input, StateView, UserAvatar, useDebounce } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useState } from "react"
import { studentProfileHref } from "../student-href"

/** Find a student by name: the search starts after two characters and a short pause. */
export function StudentSearch() {
  const t = useT("studentProfile.search")
  const [text, setText] = useState("")
  const q = useDebounce(text.trim(), 300)
  const active = q.length >= STUDENT_SEARCH_MIN_CHARS
  const query = useQuery({ ...searchStudentsQuery(q), enabled: active })
  return (
    <section aria-label={t("title")} className="flex flex-col gap-2">
      <Input
        type="search"
        value={text}
        placeholder={t("placeholder")}
        aria-label={t("title")}
        onChange={(event) => setText(event.target.value)}
      />
      {text.trim().length > 0 && !active ? <p className="text-muted-foreground text-xs">{t("minChars")}</p> : null}
      {active && query.isError ? (
        <StateView state="error" error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {active && query.data ? (
        query.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("none")}</p>
        ) : (
          <ul className="bg-card divide-y overflow-hidden rounded-card border">
            {query.data.map((hit) => (
              <li key={hit.user_id}>
                <Link
                  href={studentProfileHref(hit.user_id)}
                  className="hover:bg-muted/50 flex min-h-11 items-center gap-3 px-3 py-2"
                >
                  <UserAvatar
                    name={hit.full_name}
                    imageUrl={hit.photo_url}
                    placeholder="person"
                    className="size-9 text-xs"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{hit.full_name}</span>
                    {hit.group_name ? (
                      <span className="text-muted-foreground block text-xs">{hit.group_name}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  )
}
