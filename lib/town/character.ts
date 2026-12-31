export const CHARACTERS = ["person", "fox", "cat", "rabbit", "bear"] as const;
export type Character = (typeof CHARACTERS)[number];
export const CHARACTER_NAMES: Record<Character, string> = {
  person: "Người",
  fox: "Cáo",
  cat: "Mèo",
  rabbit: "Thỏ",
  bear: "Gấu",
};

/** The coat of the person and the scarf of the animals. */
export const OUTFITS = ["blue", "rose", "leaf", "sun"] as const;
export type Outfit = (typeof OUTFITS)[number];
export const OUTFIT_NAMES: Record<Outfit, string> = {
  blue: "Xanh dương",
  rose: "Hồng",
  leaf: "Xanh lá",
  sun: "Vàng",
};

export type Look = { character: Character; outfit: Outfit };

/** The saved text. Anything unknown gives the first choice. */
export function parseLook(value: unknown): Look {
  const [character, outfit] = String(value ?? "").split(":");
  return {
    character: CHARACTERS.find((name) => name === character) ?? CHARACTERS[0],
    outfit: OUTFITS.find((name) => name === outfit) ?? OUTFITS[0],
  };
}

export const lookText = ({ character, outfit }: Look) =>
  `${character}:${outfit}`;

/** How full the basket on the arm looks. */
export function basketLevel(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  return count <= 5 ? 2 : 3;
}
