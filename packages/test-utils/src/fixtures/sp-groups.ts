import type { SpGroupDetail, SpGroupItem } from "@ihsp/api"
import { ids } from "./world"

/** `GET /v1/sp/groups`: two groups, the second one is where the demo student is not. */
export const spGroups: SpGroupItem[] = [
  {
    id: ids.group2TN2,
    name: "2TN2",
    grade: 11,
    curator: { user_id: ids.teacherRakhimov, full_name: "Dilnoza Rakhimova" },
    head_student: { user_id: ids.student, full_name: "Demo Student" },
    homeroom: "204",
    students_count: 4,
    students_hidden: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000a2",
    name: "10TN1",
    grade: 10,
    curator: null,
    head_student: null,
    homeroom: null,
    students_count: 18,
    students_hidden: true,
  },
]

/** `GET /v1/sp/groups/{id}` for the demo student's own group. */
export const spGroupDetail: SpGroupDetail = {
  ...spGroups[0],
  students: [
    { user_id: ids.student, full_name: "Demo Student", photo_url: null },
    { user_id: ids.student2, full_name: "Aziza Karimova", photo_url: null },
  ],
}
