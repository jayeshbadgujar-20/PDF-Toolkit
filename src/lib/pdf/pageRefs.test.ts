import { describe, expect, it } from "vitest";
import {
  createPageRefs,
  movePage,
  movePageBy,
  removePage,
  rotatePage,
} from "./pageRefs";

describe("page reference operations", () => {
  it("creates stable zero-based page references", () => {
    expect(createPageRefs("source", 2)).toEqual([
      { id: "source:0", fileId: "source", pageIndex: 0, rotation: 0 },
      { id: "source:1", fileId: "source", pageIndex: 1, rotation: 0 },
    ]);
    expect(() => createPageRefs("", 1)).toThrow(/ID is required/);
    expect(() => createPageRefs("source", 0)).toThrow(RangeError);
    expect(() => createPageRefs("source", -1)).toThrow(RangeError);
    expect(() => createPageRefs("source", 1.5)).toThrow(RangeError);
    expect(() =>
      createPageRefs("source", Number.MAX_SAFE_INTEGER + 1),
    ).toThrow(RangeError);
  });

  it("moves pages without mutating the original order", () => {
    const pages = createPageRefs("source", 3);
    const moved = movePage(pages, "source:0", "source:2");

    expect(moved.map((page) => page.id)).toEqual([
      "source:1",
      "source:2",
      "source:0",
    ]);
    expect(pages.map((page) => page.id)).toEqual([
      "source:0",
      "source:1",
      "source:2",
    ]);
    expect(movePageBy(pages, "source:0", 1).map((page) => page.id)).toEqual([
      "source:1",
      "source:0",
      "source:2",
    ]);
    expect(movePageBy(pages, "source:0", -1)).toBe(pages);
    expect(movePage(pages, "missing", "source:0")).toBe(pages);
  });

  it("rotates pages by quarter turns and wraps at 360 degrees", () => {
    const pages = createPageRefs("source", 1);
    const rotated = rotatePage(pages, "source:0");
    const wrapped = rotatePage(
      [{ ...pages[0], rotation: 270 }],
      "source:0",
    );

    expect(rotated[0]?.rotation).toBe(90);
    expect(wrapped[0]?.rotation).toBe(0);
    expect(pages[0]?.rotation).toBe(0);
    expect(rotatePage(pages, "missing")).toBe(pages);
  });

  it("removes pages and allows a final page to be restored by undo", () => {
    const pages = createPageRefs("source", 1);
    expect(removePage(pages, "source:0")).toEqual([]);
    expect(removePage(pages, "missing")).toBe(pages);
  });
});
