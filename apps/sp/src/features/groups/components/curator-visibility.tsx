"use client"

import { getSpGroupQuery } from "@ihsp/api"
import { useSession } from "@ihsp/auth"
import { useQuery } from "@tanstack/react-query"
import { GroupVisibilitySwitch } from "./group-visibility-switch"

/** The hide switch for the group's curator, shown on "My group"; renders nothing for anybody else. */
export function CuratorVisibility({ groupId }: { groupId: string }) {
  const { session } = useSession()
  const query = useQuery(getSpGroupQuery(groupId))
  const group = query.data
  if (!group?.curator || group.curator.user_id !== session?.user.id) return null
  return (
    <div className="bg-card rounded-card border px-4 py-1">
      <GroupVisibilitySwitch groupId={group.id} hidden={group.students_hidden} />
    </div>
  )
}
