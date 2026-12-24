import { describe, expect, test } from "vitest";
import { nextActive, showSuggestions } from "@/components/catalog/suggestions";

describe("nextActive", () => {
  test.each([
    [-1, 1, 3, 0],
    [-1, -1, 3, 2],
    [0, 1, 3, 1],
    [2, 1, 3, 0],
    [0, -1, 3, 2],
    [-1, 1, 0, -1],
  ] as const)("từ %i, bước %i, %i món → %i", (index, step, count, next) => {
    expect(nextActive(index, step, count)).toBe(next);
  });
});

describe("showSuggestions", () => {
  const answer = { term: "so", items: ["a", "b"] };
  const nothing = { items: [], fresh: false, status: "" };

  test("câu trả lời của đúng từ khóa", () => {
    expect(showSuggestions(true, "so", answer)).toEqual({
      items: ["a", "b"],
      fresh: true,
      status: "Có 2 gợi ý.",
    });
  });

  test("giữ danh sách cũ khi đang chờ, nhưng không cho chọn bằng phím", () => {
    expect(showSuggestions(true, "so c", answer)).toEqual({
      items: ["a", "b"],
      fresh: false,
      status: "Có 2 gợi ý.",
    });
  });

  test("không có gợi ý", () => {
    expect(showSuggestions(true, "x", { term: "x", items: [] }).status).toBe(
      "Không có gợi ý nào.",
    );
  });

  test("lỗi chỉ hiện cho đúng từ khóa đã lỗi", () => {
    const failed = { term: "so", items: null };
    expect(showSuggestions(true, "so", failed).status).toBe(
      "Chưa tìm được. Bạn thử lại nhé.",
    );
    expect(showSuggestions(true, "so c", failed)).toEqual(nothing);
  });

  test.each([
    [false, "so", answer],
    [true, "", answer],
    [true, "so", null],
  ] as const)("đóng, ô trống hoặc chưa có trả lời", (open, term, last) => {
    expect(showSuggestions(open, term, last)).toEqual(nothing);
  });
});
