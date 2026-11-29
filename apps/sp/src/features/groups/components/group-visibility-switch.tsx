"use client"

import { putSpGroupVisibility, spGroupsKey } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Switch } from "@ihsp/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useId } from "react"

/** The curator's switch "Hide the student list from other groups" (`PUT /v1/sp/groups/{id}/visibility`). */
export function GroupVisibilitySwitch({ groupId, hidden }: { groupId: string; hidden: boolean }) {
  const t = useT("groupsDirectory")
  const client = useQueryClient()
  const labelId = useId()
  const save = useMutation({
    mutationFn: (value: boolean) => putSpGroupVisibility(groupId, value),
    onSuccess: () => client.invalidateQueries({ queryKey: spGroupsKey() }),
  })
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="min-w-0">
        <span id={labelId} className="block text-sm font-medium">
          {t("hideStudents")}
        </span>
        <span className="text-muted-foreground block text-xs">{t("hideStudentsHint")}</span>
      </span>
      <Switch
        aria-labelledby={labelId}
        checked={save.isPending ? (save.variables ?? hidden) : hidden}
        disabled={save.isPending}
        onCheckedChange={(value) => save.mutate(value)}
      />
    </label>
  )
}
