import { describe, expect, it } from "vitest";
import {
  createEveryPageGroups,
  parsePageRangeGroups,
  parsePageRanges,
} from "./ranges";

describe("parsePageRanges", () => {
  it("parses single pages and ascending ranges as zero-based indices", () => {
    expect(parsePageRanges("1-3,5", 5)).toEqual([0, 1, 2, 4]);
  });

  it("accepts spaces and descending ranges", () => {
    expect(parsePageRanges(" 3 - 1, 5 ", 5)).toEqual([2, 1, 0, 4]);
  });

  it("keeps comma-separated ranges grouped as separate split outputs", () => {
    expect(parsePageRangeGroups("1-3, 5", 5)).toEqual([[0, 1, 2], [4]]);
    expect(parsePageRangeGroups("3-1,5", 5)).toEqual([[2, 1, 0], [4]]);
  });

  it("creates one zero-based group per page for every-page mode", () => {
    expect(createEveryPageGroups(3)).toEqual([[0], [1], [2]]);
  });

  it("rejects empty input and empty range segments", () => {
    expect(() => parsePageRanges("", 3)).toThrow(RangeError);
    expect(() => parsePageRanges("1,,2", 3)).toThrow(RangeError);
    expect(() => parsePageRanges("  ", 3)).toThrow(RangeError);
  });

  it("rejects zero, out-of-range, and malformed page numbers", () => {
    expect(() => parsePageRanges("0", 3)).toThrow(RangeError);
    expect(() => parsePageRanges("4", 3)).toThrow(RangeError);
    expect(() => parsePageRanges("1.5", 3)).toThrow(RangeError);
    expect(() => parsePageRanges("1-9007199254740992", 3)).toThrow(
      RangeError,
    );
  });

  it("requires a positive safe page count", () => {
    expect(() => parsePageRanges("1", 0)).toThrow(RangeError);
    expect(() => parsePageRanges("1", Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
    expect(() => createEveryPageGroups(0)).toThrow(RangeError);
  });
});
