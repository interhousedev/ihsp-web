import { describe, expect, it } from "bun:test"
import { apiUrl, renderWithProviders, server } from "@ihsp/test-utils"
import { HttpResponse, http } from "msw"
import { screen, waitFor } from "@testing-library/react"
import { RichHtml } from "@ihsp/features-core/rich-text"
import { RichTextEditor } from "../features/step-editor/components/rich-text-editor"

describe("RichTextEditor", () => {
  it("emits HTML when the author formats text", async () => {
    const emitted: string[] = []
    renderWithProviders(<RichTextEditor value="<p>hello</p>" onChange={(html) => emitted.push(html)} label="Block 1" />)

    const field = await screen.findByRole("textbox", { name: "Block 1" })
    await waitFor(() => expect(field.textContent).toBe("hello"))
    field.focus()
    screen.getByRole("button", { name: "richTextEditor.h2" }).click()
    await waitFor(() => expect(emitted.at(-1)).toStartWith("<h2>hello</h2>"))
  })

  it("shows a stored image through a signed URL but keeps /files/<id> in the HTML", async () => {
    const fileId = "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b"
    const signed = "https://s3.test/signed/picture.png?sig=1"
    let disposition = null as string | null
    server.use(
      http.get(apiUrl("/v1/files/:fileId/url"), ({ request }) => {
        disposition = new URL(request.url).searchParams.get("disposition")
        return HttpResponse.json({ url: signed, expires_at: "2026-11-29T00:01:00Z" })
      }),
    )
    const emitted: string[] = []
    renderWithProviders(
      <RichTextEditor
        value={`<p>hello</p><img src="/files/${fileId}" alt="Cell">`}
        onChange={(html) => emitted.push(html)}
        label="Block 1"
      />,
    )

    const field = await screen.findByRole("textbox", { name: "Block 1" })
    const img = await waitFor(() => {
      const found = field.querySelector("img")
      expect(found?.getAttribute("src")).toBe(signed)
      return found
    })
    expect(img?.getAttribute("alt")).toBe("Cell")
    expect(disposition).toBe("inline")

    field.focus()
    screen.getByRole("button", { name: "richTextEditor.h2" }).click()
    await waitFor(() => expect(emitted.at(-1)).toStartWith("<h2>hello</h2>"))
    expect(emitted.at(-1)).toContain(`src="/files/${fileId}"`)
    expect(emitted.at(-1)).not.toContain(signed)
  })
})

describe("RichHtml", () => {
  it("renders links that open in a new tab", async () => {
    renderWithProviders(<RichHtml html={'<p>See <a href="https://example.com">docs</a></p>'} />)

    const link = await screen.findByRole("link", { name: "docs" })
    await waitFor(() => expect(link.getAttribute("target")).toBe("_blank"))
    expect(link.getAttribute("rel")).toContain("noopener")
  })
})
