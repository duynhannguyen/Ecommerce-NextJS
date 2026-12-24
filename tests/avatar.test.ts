import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findUnshowableImage } from "@/lib/upload-check";

const read = (path: string) => readFileSync(path, "utf8");

describe("upload check", () => {
  it("finds an SVG, because next/image cannot show it", () => {
    expect(findUnshowableImage([{ name: "a.png" }, { name: "Mat.SVG" }])).toBe(
      "Mat.SVG",
    );
  });

  it("finds an SVG that has no .svg name", () => {
    expect(
      findUnshowableImage([{ name: "a", type: "image/svg+xml" }]),
    ).toBe("a");
  });

  it("takes the usual photo files", () => {
    expect(
      findUnshowableImage([
        { name: "a.png", type: "image/png" },
        { name: "b.jpg", type: "image/jpeg" },
        { name: "c.webp" },
      ]),
    ).toBeUndefined();
  });

  it("guards every upload route", () => {
    const core = read("app/api/uploadthing/core.ts");
    expect(core.match(/\.middleware\(/g)).toHaveLength(4);
    expect(core.match(/\.middleware\((adminOnly|signedIn)\)/g)).toHaveLength(4);
    expect(core.match(/rejectUnshowable\(files\)/g)).toHaveLength(2);
  });
});

describe("account pictures", () => {
  it.each([
    "components/navigation/user-button.tsx",
    "app/dashboard/settings/settings-card.tsx",
    "app/dashboard/analytics/sales.tsx",
  ])("%s falls back to a letter when a picture fails", (path) => {
    expect(read(path)).toContain("<UserAvatar");
  });
});
