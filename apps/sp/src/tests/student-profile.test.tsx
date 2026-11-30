import { describe, expect, test } from "bun:test"
import { mergeMessages } from "@ihsp/i18n"
import { apiUrl, profilePrivacyConfirmed, server, studentProfileFixture } from "@ihsp/test-utils"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { ProfilePrivacyGate } from "@ihsp/features-core"
import { StudentProfileView } from "../features/students/components/student-profile-page"
import { StudentSearch } from "../features/students/components/student-search"
import en from "../../messages/en.json"
import spEn from "../../messages/en/student-profile.json"
import { configureTests, renderSp } from "./helpers"

configureTests()
const messages = mergeMessages(en, spEn)

describe("privacy dialog", () => {
  test("shows while confirmed_at is null", async () => {
    server.use(
      http.get(apiUrl("/v1/id/me/profile-privacy"), () =>
        HttpResponse.json({ ...profilePrivacyConfirmed, confirmed_at: null }),
      ),
    )
    renderSp(<ProfilePrivacyGate retakeHref="/profile/face/" />, { messages })
    expect(await screen.findByText("Who can see your profile?")).toBeTruthy()
    expect(screen.getByText("Retake my identification photo")).toBeTruthy()
  })
  test("is closed once confirmed", async () => {
    renderSp(<ProfilePrivacyGate retakeHref="/profile/face/" />, { messages })
    await new Promise((r) => setTimeout(r, 200))
    expect(screen.queryByText("Who can see your profile?")).toBeNull()
  })
})

describe("student profile", () => {
  test("hidden (null) sections are not rendered", () => {
    renderSp(
      <StudentProfileView
        profile={{
          ...studentProfileFixture,
          certificates: null,
          courses_passed: null,
          badges: null,
          gpa: null,
          interests: null,
        }}
      />,
      { messages },
    )
    expect(screen.getByText("Top 3")).toBeTruthy()
    for (const name of ["Certificates", "Courses passed", "Badges", "Interests"])
      expect(screen.queryByText(name)).toBeNull()
  })
})

describe("student search", () => {
  test("needs 2 characters", async () => {
    let calls = 0
    server.use(http.get(apiUrl("/v1/sp/students/search"), () => (calls++, HttpResponse.json([]))))
    renderSp(<StudentSearch />, { messages })
    const box = screen.getByRole("searchbox")
    fireEvent.change(box, { target: { value: "D" } })
    await new Promise((r) => setTimeout(r, 450))
    expect(calls).toBe(0)
    fireEvent.change(box, { target: { value: "Di" } })
    await waitFor(() => expect(calls).toBe(1))
  })
})
