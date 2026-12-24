import { beforeEach, expect, test, vi } from "vitest";
import { runTx } from "@/server/tx";

const pg = vi.hoisted(() => ({
  log: [] as string[],
  failOn: null as string | null,
  clientListeners: [] as string[],
  poolListeners: [] as string[],
}));

vi.mock("@neondatabase/serverless", () => ({
  Pool: class {
    private onConnect?: (client: unknown) => void;
    on(event: string, listener: (client: unknown) => void) {
      pg.poolListeners.push(event);
      if (event === "connect") this.onConnect = listener;
    }
    async connect() {
      const client = {
        on: (event: string) => pg.clientListeners.push(event),
        query: async (query: { text: string }) => {
          const text = query.text.trim(); // Drizzle sends "begin "
          pg.log.push(text);
          if (text === pg.failOn) throw new Error(`${text} failed`);
          return { rows: [] };
        },
        release: (destroy: boolean) => pg.log.push(`release ${destroy}`),
      };
      this.onConnect?.(client);
      return client;
    }
    async end() {
      pg.log.push("end");
    }
  },
}));

beforeEach(() => {
  pg.log = [];
  pg.failOn = null;
  pg.clientListeners = [];
  pg.poolListeners = [];
});

test("commit rồi đóng client và pool", async () => {
  expect(await runTx(async () => "done")).toBe("done");

  expect(pg.log).toEqual(["begin", "commit", "release true", "end"]);
  expect(pg.clientListeners).toEqual(["error"]);
  expect(pg.poolListeners).toContain("error");
});

test("begin lỗi thì trả lỗi gốc và vẫn đóng pool", async () => {
  pg.failOn = "begin";
  const fn = vi.fn();

  await expect(runTx(fn)).rejects.toThrow("begin failed");

  expect(fn).not.toHaveBeenCalled();
  expect(pg.log).toEqual(["begin", "release true", "end"]);
});

test("lỗi trong transaction thì rollback", async () => {
  await expect(
    runTx(async () => {
      throw new Error("boom");
    })
  ).rejects.toThrow("boom");

  expect(pg.log).toEqual(["begin", "rollback", "release true", "end"]);
});
