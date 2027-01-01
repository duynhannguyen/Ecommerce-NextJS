/** Relative imports only: drizzle-kit reads this file through the schema. */
export const MILESTONES = ["first-trip", "collection"] as const;
export type Milestone = (typeof MILESTONES)[number];

export const MILESTONE_NAMES: Record<Milestone, string> = {
  "first-trip": "Chuyến dạo phố đầu tiên",
  collection: "Đủ một bộ sưu tập",
};
export const MILESTONE_TASKS_LABEL: Record<Milestone, string> = {
  "first-trip": "Nhặt một con hạc và giúp Thỏ Bông một lần.",
  collection: "Có đủ 7 món của cùng một bộ đồ trang trí.",
};

export type RewardSetting = {
  milestone: Milestone;
  active: boolean;
  amount: number;
  minOrder: number;
  days: number;
  monthlyLimit: number;
};

/** A code that a customer earned. */
export type RewardCode = {
  code: string;
  amount: number;
  minOrder: number;
  /** ISO, for the browser. */
  expiresAt: string;
};

export type Reward = {
  milestone: Milestone;
  /** What a new code gives now. */
  amount: number;
  minOrder: number;
  days: number;
  /**
   * open: not reached. ready: a code waits. got: `code` can be used.
   * used: the code was used, ended or was taken back.
   */
  state: "open" | "ready" | "got" | "used";
  code: RewardCode | null;
};
