import type { SpGroupItem } from "@ihsp/api"

/** Keeps the groups whose name contains the typed text, ignoring case and surrounding spaces. */
export function filterGroups(groups: SpGroupItem[], text: string): SpGroupItem[] {
  const needle = text.trim().toLowerCase()
  if (needle === "") return groups
  return groups.filter((group) => group.name.toLowerCase().includes(needle))
}

export const groupHref = (id: string) => `/groups/view/?id=${encodeURIComponent(id)}`
export const studentHref = (userId: string) => `/students/view/?id=${encodeURIComponent(userId)}`
