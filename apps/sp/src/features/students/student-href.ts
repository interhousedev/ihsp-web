/** The profile page of a student (`?id=` because the app is a static export). */
export function studentProfileHref(userId: string): string {
  return `/students/view/?id=${encodeURIComponent(userId)}`
}
