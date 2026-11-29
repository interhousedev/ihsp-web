"use client"

import { searchStudentsQuery, STUDENT_SEARCH_MIN_CHARS } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Input, UserAvatar } from "@ihsp/ui"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useEffect, useState } from "react"
import { studentHref } from "../utils/group-filter"

/** Student search by name at the top of the groups page; each hit links to the student's profile. */
export function StudentSearch() {
  const t = useT("groupsDirectory")
  const [text, setText] = useState("")
  const [debounced, setDebounced] = useState("")
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(text.trim()), 250)
    return () => clearTimeout(handle)
  }, [text])
  const enabled = debounced.length >= STUDENT_SEARCH_MIN_CHARS
  const query = useQuery({ ...searchStudentsQuery(debounced), enabled })
  const hits = enabled ? (query.data ?? []) : []

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="search"
        value={text}
        aria-label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        className="min-h-11 md:min-h-9"
        onChange={(event) => setText(event.target.value)}
      />
      {!enabled ? (
        <p className="text-muted-foreground text-xs">{t("searchHint")}</p>
      ) : query.isSuccess && hits.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("searchEmpty")}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {hits.map((hit) => (
            <li key={hit.user_id}>
              <Link
                href={studentHref(hit.user_id)}
                className="bg-card flex min-h-14 items-center gap-3 rounded-card border p-3"
              >
                <UserAvatar
                  name={hit.full_name}
                  imageUrl={hit.photo_url}
                  placeholder="person"
                  className="size-10 text-sm"
                />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{hit.full_name}</span>
                  {hit.group_name ? (
                    <span className="text-muted-foreground block text-xs">{hit.group_name}</span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
