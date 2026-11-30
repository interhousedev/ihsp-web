import { describe, expect, it } from "bun:test"
import { edgeFade } from "../features/skin/lesson/edge-fade"

describe("edgeFade", () => {
  it("shows nothing without overflow", () => {
    expect(edgeFade(0, 300, 300)).toEqual({ start: false, end: false })
    expect(edgeFade(0, 300, 300.5)).toEqual({ start: false, end: false })
  })
  it("shows only the right fade at the start", () => {
    expect(edgeFade(0, 300, 900)).toEqual({ start: false, end: true })
  })
  it("shows both fades in the middle", () => {
    expect(edgeFade(250, 300, 900)).toEqual({ start: true, end: true })
  })
  it("shows only the left fade at the very end", () => {
    expect(edgeFade(600, 300, 900)).toEqual({ start: true, end: false })
    expect(edgeFade(599.6, 300, 900)).toEqual({ start: true, end: false })
  })
})
