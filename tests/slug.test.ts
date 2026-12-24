import { expect, test } from "vitest";
import { slugify, uniqueSlug } from "@/lib/slug";

test.each([
  ["Tuổi Trẻ Đáng Giá Bao Nhiêu", "tuoi-tre-dang-gia-bao-nhieu"],
  ["Tuổi Trẻ Đáng Giá".normalize("NFD"), "tuoi-tre-dang-gia"],
  [
    "\tBạn Đắt Giá Bao Nhiêu? ( Tái bản 2021 )",
    "ban-dat-gia-bao-nhieu-tai-ban-2021",
  ],
  ["???", "san-pham"],
  ["", "san-pham"],
])("slugify(%j)", (input, slug) => {
  expect(slugify(input)).toBe(slug);
});

test("tối đa 80 ký tự, cắt ở ranh giới từ", () => {
  // 13 words of 5 letters: 77 characters fit, the 14th word does not.
  const words = Array(20).fill("abcde");
  expect(slugify(words.join(" "))).toBe(words.slice(0, 13).join("-"));
  // A word that ends exactly at 80 stays.
  const exact = `${"a".repeat(74)} bbbbb cc`;
  expect(slugify(exact)).toBe(`${"a".repeat(74)}-bbbbb`);
  expect(slugify("a".repeat(100))).toBe("a".repeat(80));
});

test("uniqueSlug thêm số khi trùng", () => {
  expect(uniqueSlug("so-tay", new Set())).toBe("so-tay");
  expect(uniqueSlug("so-tay", new Set(["so-tay", "so-tay-2"]))).toBe(
    "so-tay-3",
  );
});
