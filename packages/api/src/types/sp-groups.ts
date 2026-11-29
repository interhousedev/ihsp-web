// The lyceum groups directory (sp): every group with its curator, head student, homeroom and student count.

export type SpGroupPerson = { user_id: string; full_name: string }

/** One row of GET /v1/sp/groups. */
export type SpGroupItem = {
  id: string
  name: string
  grade: number | null
  curator: SpGroupPerson | null
  head_student: SpGroupPerson | null
  homeroom: string | null
  students_count: number
  students_hidden: boolean
}

export type SpGroupStudent = { user_id: string; full_name: string; photo_url: string | null }

/** GET /v1/sp/groups/{id}; `students` is null when the curator hid the list from this viewer. */
export type SpGroupDetail = SpGroupItem & { students: SpGroupStudent[] | null }
