import type { PeerStudentProfile, ProfilePrivacy, ProfilePrivacyIn, StudentSearchHit } from "@ihsp/api"
import { HttpResponse, http } from "msw"
import { FIXTURE_NOW, ids } from "../fixtures/world"
import { apiUrl, param, query } from "./utils"

/** A student who has already chosen: the mandatory dialog stays closed in every other test. */
export const profilePrivacyConfirmed: ProfilePrivacy = {
  show_photo: false,
  show_certificates: true,
  show_courses: true,
  show_badges: true,
  discoverable: true,
  interests: "",
  confirmed_at: FIXTURE_NOW,
}

export const studentProfileFixture: PeerStudentProfile = {
  user_id: ids.student2,
  full_name: "Dilnoza Karimova",
  photo_url: null,
  group: { id: ids.student3, name: "10-A" },
  rating_place: 3,
  certificates: [{ id: ids.student4, title: "IELTS 7.5", issued_at: "2026-05-01", url: null }],
  courses_passed: [{ id: ids.student4, title: "Algorithms", completed_at: "2026-06-01" }],
  badges: [{ id: ids.student4, title: "First steps", image_url: null }],
  gpa: 4.8,
  interests: "Robotics, chess",
}

export const studentSearchFixture: StudentSearchHit[] = [
  { user_id: ids.student2, full_name: "Dilnoza Karimova", group_name: "10-A", photo_url: null },
]

let privacy: ProfilePrivacy = { ...profilePrivacyConfirmed }

export function resetProfilePrivacy(): void {
  privacy = { ...profilePrivacyConfirmed }
}

export const studentProfilesHandlers = [
  http.get(apiUrl("/v1/id/me/profile-privacy"), () => HttpResponse.json(privacy)),
  http.put(apiUrl("/v1/id/me/profile-privacy"), async ({ request }) => {
    const body = (await request.json()) as ProfilePrivacyIn
    privacy = { ...privacy, ...body, confirmed_at: FIXTURE_NOW }
    return HttpResponse.json(privacy)
  }),
  http.post(apiUrl("/v1/id/me/profile-privacy/interests/import-admission"), () =>
    HttpResponse.json({ interests: "Robotics, medicine" }),
  ),
  http.get(apiUrl("/v1/sp/students/search"), ({ request }) =>
    query(request).get("q")!.length >= 2 ? HttpResponse.json(studentSearchFixture) : HttpResponse.json([]),
  ),
  http.get(apiUrl("/v1/sp/students/:userId/profile"), ({ params }) =>
    HttpResponse.json({ ...studentProfileFixture, user_id: param(params, "userId") }),
  ),
]
