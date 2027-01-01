import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createVisitClock, townStats, VisitSchema } from "@/lib/town/visit";
import { townVisits } from "@/server/schema";
import { REPORTS_A_MINUTE } from "@/server/town/visit-limit";
import { listVisits, saveVisit } from "@/server/town/visits";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: null as any }));
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
const auth = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth", () => ({ auth }));

const ID = "6f9619ff-8b86-4d01-b42d-00cf4fc964ff";
const START = new Date("2027-01-02T10:00:00Z");
const later = (seconds: number) => new Date(START.getTime() + seconds * 1000);

test("đồng hồ chỉ đếm lúc tab hiện, và dừng ở 4 giờ", () => {
  const clock = createVisitClock();
  clock.show(0);
  clock.hide(30_000);
  expect(clock.seconds(90_000)).toBe(30);
  clock.show(100_000);
  clock.show(105_000);
  expect(clock.seconds(110_000)).toBe(40);
  expect(clock.seconds(100_000 + 9 * 3600_000)).toBe(14_400);
});

test("dữ liệu của trình duyệt có giới hạn", () => {
  const ok = { id: ID, seconds: 14_400, added: 999 };
  expect(VisitSchema.safeParse(ok).success).toBe(true);
  for (const bad of [
    { ...ok, id: "1" },
    { ...ok, seconds: 14_401 },
    { ...ok, seconds: -1 },
    { ...ok, seconds: 1.5 },
    { ...ok, added: 1000 },
    null,
  ]) {
    expect(VisitSchema.safeParse(bad).success).toBe(false);
  }
});

describe("thống kê", () => {
  const visit = (at: string, seconds = 0, userId: string | null = null) => ({
    userId,
    startedAt: new Date(at),
    seconds,
    added: 1,
  });
  const now = new Date("2027-01-20T05:00:00Z");

  test("trung vị chẵn lẻ, và ngày theo giờ Việt Nam", () => {
    const { days } = townStats(
      [
        visit("2027-01-01T23:30:00Z", 10),
        visit("2027-01-02T03:00:00Z", 40),
        visit("2027-01-02T04:00:00Z", 100),
        visit("2027-01-03T03:00:00Z", 10),
        visit("2027-01-03T04:00:00Z", 20),
      ],
      now,
    );
    expect(days).toEqual([
      { day: "2027-01-03", visits: 2, medianSeconds: 15, added: 2 },
      { day: "2027-01-02", visits: 3, medianSeconds: 40, added: 3 },
    ]);
  });

  test("tỉ lệ quay lại: chỉ tính khách đã đủ 7 ngày, ngày khác, trong 7 ngày", () => {
    const { returnRate } = townStats(
      [
        // Comes back two days later.
        visit("2027-01-02T03:00:00Z", 0, "a"),
        visit("2027-01-04T03:00:00Z", 0, "a"),
        // Twice on one day only.
        visit("2027-01-02T03:00:00Z", 0, "b"),
        visit("2027-01-02T09:00:00Z", 0, "b"),
        // Comes back too late.
        visit("2027-01-02T03:00:00Z", 0, "c"),
        visit("2027-01-12T03:00:00Z", 0, "c"),
        // Came too short a time ago to know.
        visit("2027-01-19T03:00:00Z", 0, "d"),
        // Not signed in.
        visit("2027-01-02T03:00:00Z"),
      ],
      now,
    );
    expect(returnRate).toBeCloseTo(1 / 3);
  });

  test("chưa có lượt nào", () => {
    expect(townStats([], now)).toEqual({ days: [], returnRate: null });
  });
});

describe("database", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  beforeEach(async () => {
    t = await createTestDb();
    holder.db = t.db;
    await seedShop(t.db);
    auth.mockResolvedValue(null);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    await t.close();
  });
  const rows = () => t.db.select().from(townVisits);
  const save = (
    seconds: number,
    at: Date,
    userId: string | null = null,
    added = 0,
  ) => saveVisit(t.db, { id: ID, seconds, added, userId }, at);

  test("gửi nhiều lần cùng một lượt chỉ có một dòng, số không giảm", async () => {
    await save(0, START);
    await save(60, later(60), null, 2);
    await save(30, later(61), null, 1);
    expect(await rows()).toMatchObject([{ id: ID, seconds: 60, added: 2 }]);
  });

  test("số giây không nhiều hơn thời gian đã trôi qua cộng 60 giây", async () => {
    await save(9000, START);
    expect((await rows())[0].seconds).toBe(60);
    await save(9000, later(100));
    expect((await rows())[0].seconds).toBe(160);
  });

  test("đăng nhập giữa chừng thì lượt có chủ; khách khác không ghi đè", async () => {
    await save(0, START);
    await save(10, later(10), "u1");
    await save(50, later(50), "u2");
    await save(50, later(50), null);
    expect(await rows()).toMatchObject([{ userId: "u1", seconds: 10 }]);
  });

  test("đọc các lượt từ một mốc", async () => {
    await save(5, START, "u1", 3);
    expect(await listVisits(t.db, later(1))).toEqual([]);
    expect(await listVisits(t.db, START)).toEqual([
      { userId: "u1", startedAt: START, seconds: 5, added: 3 },
    ]);
  });

  const post = async (body: string, from = "1.1.1.1") => {
    const { POST } = await import("@/app/api/town/visit/route");
    return POST(
      new Request("http://localhost/api/town/visit", {
        method: "POST",
        body,
        headers: { "x-forwarded-for": from },
      }) as any,
    );
  };
  test("đường ghi lượt: đúng thì 204, sai thì 400", async () => {
    auth.mockResolvedValue({ user: { id: "u1" } });
    const good = await post(JSON.stringify({ id: ID, seconds: 5, added: 1 }));
    expect(good.status).toBe(204);
    expect(await rows()).toMatchObject([{ userId: "u1", seconds: 5, added: 1 }]);
    expect((await post("{")).status).toBe(400);
    expect((await post('{"id":"1"}')).status).toBe(400);
  });

  test("một địa chỉ gửi quá nhiều thì 429, nơi khác vẫn ghi được, phút sau lại được", async () => {
    auth.mockResolvedValue(null);
    vi.useFakeTimers({ now: later(7200), toFake: ["Date"] });
    const body = JSON.stringify({ id: ID, seconds: 5, added: 1 });
    for (let i = 0; i < REPORTS_A_MINUTE; i++) {
      // Also the bad ones count.
      expect((await post("{", "2.2.2.2")).status).toBe(400);
    }
    expect((await post(body, "2.2.2.2, 9.9.9.9")).status).toBe(429);
    expect(await rows()).toEqual([]);
    expect((await post(body, "3.3.3.3")).status).toBe(204);
    vi.setSystemTime(later(7260));
    expect((await post(body, "2.2.2.2")).status).toBe(204);
  });

  test("chỉ admin mở được trang quản lý; chưa có lượt thì trang nói rõ", async () => {
    const { default: TownPage } = await import("@/app/dashboard/town/page");
    auth.mockResolvedValue({ user: { id: "u1", role: "user" } });
    await expect(TownPage()).rejects.toThrow("NEXT_REDIRECT");
    auth.mockResolvedValue({ user: { id: "ad", role: "admin" } });
    const empty = renderToStaticMarkup(await TownPage());
    expect(empty).toContain("Chưa có lượt nào vào phố.");
    expect(empty).toMatch(/href="\/town"[^>]*>(<svg.*?<\/svg>)?\s*Vào phố/);
    await save(75, START);
    await save(75, later(75));
    vi.useFakeTimers({ now: later(3600), toFake: ["Date"] });
    expect(renderToStaticMarkup(await TownPage())).toContain("1 phút 15 giây");
  });

  test("database lỗi thì 503 và không lộ chi tiết", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    holder.db = {
      insert: () => {
        throw new Error("postgresql://user:secret@host");
      },
    };
    const answer = await post(JSON.stringify({ id: ID, seconds: 5, added: 1 }));
    expect(answer.status).toBe(503);
    expect(await answer.text()).not.toContain("secret");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });
});
