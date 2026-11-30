/** Runtimes: the list shows status and the active version; saving sends PUT. */
import { describe, expect, test } from "bun:test"
import { apiUrl, server } from "@ihsp/test-utils"
import { fireEvent, screen } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import { RuntimesPage } from "../features/lms-runtimes/components/runtimes-page"
import { configureTests, renderAdmin, waitUntil } from "./helpers"

configureTests()

const item = {
  id: "11111111-1111-4111-8111-111111111111",
  runtime: "pyodide",
  version: "0.27.0",
  kind: "archive",
  source_url: "https://example.org/pyodide.tar.bz2",
  entry: "pyodide.js",
  status: "ready",
  bytes_done: 10,
  bytes_total: 10,
  size: 2_097_152,
  file_count: 3,
  sha256: "abcdef0123456789",
  error: null,
  active: true,
}

describe("Runtimes page", () => {
  test("lists versions and saves a new source with PUT", async () => {
    let body: unknown
    server.use(
      http.get(apiUrl("/v1/admin/lms/runtimes"), () =>
        HttpResponse.json({
          items: [item],
          runtimes: ["pyodide"],
          suggestions: [
            {
              runtime: "pyodide",
              version: "0.28.0",
              source_url: "https://example.org/p28.tar.bz2",
              entry: "pyodide.js",
              note: "n",
            },
          ],
        }),
      ),
      http.put(apiUrl("/v1/admin/lms/runtimes"), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...item, status: "pending" })
      }),
    )
    renderAdmin(<RuntimesPage />, { route: "/lms-runtimes/" })
    expect(await screen.findByText("pyodide 0.27.0")).toBeInTheDocument()
    expect(screen.getByText("Active")).toBeInTheDocument()
    expect(screen.getByText(/abcdef01/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Use pyodide 0.28.0" }))
    fireEvent.click(screen.getByRole("button", { name: "Download and save" }))
    await waitUntil(() => body !== undefined, "no save")
    expect(body).toEqual({
      runtime: "pyodide",
      version: "0.28.0",
      source_url: "https://example.org/p28.tar.bz2",
      entry: "pyodide.js",
    })
  })
})
