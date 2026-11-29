/** Group page: the homeroom field and the "hide the student list" switch are saved with the group. */
import { describe, expect, test } from "bun:test"
import { apiUrl, ids, server } from "@ihsp/test-utils"
import { screen } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { GroupDetailPage } from "../features/groups/components/group-detail-page"
import { configureTests, renderAdmin, setValue, waitUntil } from "./helpers"

configureTests()

const ROUTE = `/groups/view/?id=${ids.group2TN2}`

function capturePatch(): { body: () => unknown } {
  let body: unknown
  server.use(
    http.patch(apiUrl(`/v1/admin/groups/${ids.group2TN2}`), async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ id: ids.group2TN2 })
    }),
  )
  return { body: () => body }
}

describe("group page: homeroom and hidden list", () => {
  test("the homeroom is saved", async () => {
    const sent = capturePatch()
    const { user } = renderAdmin(<GroupDetailPage />, { route: ROUTE })
    await screen.findByRole("heading", { name: "2TN2" })

    setValue(screen.getByLabelText("Homeroom"), "204")
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitUntil(() => sent.body() !== undefined, "no request")
    expect(sent.body()).toEqual({ homeroom: "204" })
  })

  test("the hide switch is saved", async () => {
    const sent = capturePatch()
    const { user } = renderAdmin(<GroupDetailPage />, { route: ROUTE })
    await screen.findByRole("heading", { name: "2TN2" })

    await user.click(screen.getByRole("switch", { name: "Hide the student list from other groups" }))
    await user.click(screen.getByRole("button", { name: "Save" }))

    await waitUntil(() => sent.body() !== undefined, "no request")
    expect(sent.body()).toEqual({ students_hidden: true })
  })
})
