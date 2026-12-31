/** What the visitor can use at the place where they stand. */
export type Interaction =
  | { kind: "shop"; shopKey: string; name: string }
  | { kind: "exit"; room: number }
  | { kind: "room"; room: number }
  | {
      kind: "product";
      slug: string;
      title: string;
      price: number;
      soldOut: boolean;
    }
  | { kind: "banner"; href: string; title: string }
  | { kind: "counter" }
  | { kind: "keeper" }
  | { kind: "house" };
