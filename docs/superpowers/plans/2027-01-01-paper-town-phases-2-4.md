# Paper Town Phases 2, 3 and 4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Native execution, chosen by the owner on 2027-01-01 ("làm 2 3 4").

**Goal:** Visitors collect paper cranes, help a neighbour, decorate a study room of their own, show it to friends, and earn discount codes.

**Architecture:** The rules are pure functions in `lib/town/`. The server repeats every check in `server/town/`, and changes cranes, decorations and codes only inside `runTx`. The browser keeps one small store (`components/town/me.ts`) with the answer of the server. Models are built in code, as in phase 1.

**Tech Stack:** as phase 1. No new package.

**Spec:** `../specs/2026-12-31-paper-town-3d-design.md`, sections 3.5, 3.6, 3.7 and 4.

## Global Constraints

- All text for customers is Vietnamese and says "bạn".
- Raw colors only in `lib/town/colors.ts`. three.js only behind `next/dynamic`: `/town` and `/rooms/*`.
- JavaScript of `/town`: at most 350 KB gzip.
- Actions: `const x = userAction...; export { x };`.
- Migrations only add. `0021_town_room` and `0022_town_reward`. The database changes **before** the deploy: `loadCoupon` reads the new columns.
- No order is placed on a real payment account while testing.

## Decisions

| Topic | Decision |
|---|---|
| Day | Vietnam day, `"2027-01-02"`. Same 5 spots for everyone, from a seeded choice |
| Quest item | The in-stock product with the lowest hash of day and id. New products rarely change it. The server also accepts items close to the winner, because the page can be a minute old |
| Quest flow | Talk to the neighbour, find the product, press "Đây rồi". The button only shows after the talk |
| Guests | The browser keeps the day. `enterTown` sends it after a sign-in on the same day |
| Room | 8 x 8 cells of 1 unit, 10 places on the walls. Desk, chair, lamp and bookshelf are fixed. Cells at the door stay free |
| Editing | Every change is valid at once: a thing moves only to a free place. Saved with "Xong" |
| Bought things | 24 books and notebooks on the shelf, 6 other things on the desk. The customer can hide each one |
| Shared room | `/rooms/{code}`, `noindex`, read for each request. The server sends no ids, prices, dates or email |
| Rewards | Milestones `first-trip` and `collection`, both off. Rows are in the migration so that a claim can lock them |
| Owned code | `ownerId` deletes with the user. Never "set null": that would make the code public |

## Review Focus

1. Two claims at the same time (double click, two tabs): cranes count once, cranes never go below 0, one code for each milestone.
2. The page stays open over midnight: old spots give a clear message and the new day loads.
3. The saved room has a thing that is not owned, overlaps, or does not exist any more: it is dropped, the rest stays.
4. The network fails while a crane is picked up or the room is saved: nothing is shown as saved.
5. The code of another customer: the same message as a code that does not exist, at the quote and at the order.

---

### Task 1: Rules without a screen

**Files:** Create `lib/town/day.ts`, `lib/town/cranes.ts`, `lib/town/quest.ts`, `lib/town/decorations.ts`, `lib/town/home.ts`. Tests `tests/town-cranes.test.ts`, `tests/town-home.test.ts`.

**Interfaces, produces:**
- `vnDay(date: Date): string`, `seeded(text: string): () => number`, `hash(text: string): number`
- `CRANE_SPOTS: Vec2[]` (40), `dailyCranes(day: string): number[]` (5), `CRANES_A_DAY = 5`, `QUEST_CRANES = 3`, `GIFT_CRANES = 10`
- `questItem(products, day): ProductCard | null`, `questAccepts(products, day, slug): boolean`
- `DECORATIONS: Decoration[]`, `COLLECTIONS`, `decoration(id)`, `fullCollection(owned): boolean`
- `Layout`, `EMPTY_LAYOUT`, `cleanLayout(raw, owned)`, `putAway`, `place`, `moveBy`, `turn`, `firstPlace`, `HOME` (bounds, boxes, door, stands), `homeBoxes(layout)`

- [ ] Tests: 40 different spots that a visitor can reach from the spawn and that are not in reach of a door; 5 different spots for each of 400 days, the same for the same day; each collection has 7 things and costs 100; prices 5 to 30; a thing never overlaps, leaves the room or covers the door; `cleanLayout` drops bad things only.
- [ ] Run, see them fail, implement, run, commit.

### Task 2: Accounts, cranes, quest, decorations on the server

**Files:** `server/schema.ts`, `server/migrations/0021_town_room.sql`, create `server/town/profile.ts`, `server/actions/town.ts`, `types/town-schema.ts`. Test `tests/town-profile.test.ts`.

**Interfaces, produces:**
- `TownMe` (in `lib/town/me.ts`): `{ day, cranes, spots, questDone, owned, layout, look, bought, share, rewards, isNew }`
- `enterTown(input)`, `collectCrane({ day, spot })`, `finishQuest({ day, slug })`, `buyDecoration({ id })`, `saveRoom({ layout })`, `saveLook({ look })`. Each returns `{ me }` or `{ error }`.

- [ ] Tests on PGlite: gift once; the same crane twice counts once; a spot of another day is refused; the quest pays once and only for the right item; not enough cranes; two purchases at once never go below 0; the guest day is checked again; the room keeps only owned things.
- [ ] Run, see them fail, implement, run, commit.

### Task 3: Cranes and the neighbour in the street

**Files:** create `components/town/me.ts`, `scene/cranes.tsx`, `scene/neighbour.tsx`, `ui/today-panel.tsx`, `ui/quest-panel.tsx`. Change `interactions.ts`, `map.ts`, `use-act.ts`, `street.tsx`, `world.tsx`, `hud.tsx`, `product-panel.tsx`, `town-game.tsx`. Test `tests/town-me.test.ts`.

- [ ] Tests: a guest keeps the day in the browser and gets a hint once; a failed save leaves the crane; "Đây rồi" shows only for the item after the talk; the HUD shows the number.
- [ ] Run, see them fail, implement, run, commit.

### Task 4: The study room

**Files:** create `models/decorations.ts`, `models/home.ts`, `scene/home-room.tsx`, `ui/home-bar.tsx`, `ui/decorate.tsx`, `ui/decoration-shop.tsx`, `ui/thumbnails.ts`. Change `store.ts` (scene `home`), `use-act.ts`, `world.tsx`, `follow-camera.tsx`, `user-button.tsx`. Tests in `tests/town-models.test.ts`, `tests/town-room-ui.test.ts`.

- [ ] Tests: each decoration has a model on the ground under 1.500 triangles; keys, buttons and clicks move, turn and put away; a failed save keeps the edit open; a guest sees the way to sign in.
- [ ] Run, see them fail, implement, run, commit.

### Task 5: Bought things and the shared room

**Files:** create `server/town/bought.ts`, `server/town/share.ts`, `app/rooms/[code]/page.tsx`, `components/town/room-loader.tsx`, `components/town/room-game.tsx`, `ui/bought-panel.tsx`, `ui/share-panel.tsx`. Change `scripts/check-town-size.mjs`. Test `tests/town-share.test.ts`.

- [ ] Tests: only paid orders, newest first, one of each product; a cancelled order disappears; the shared answer has no email, price, id or date, and has bought things and the name only when they are switched on; off makes the link dead and on makes a new one.
- [ ] Run, see them fail, implement, run, commit.

### Task 6: Reward codes

**Files:** `server/schema.ts`, `server/migrations/0022_town_reward.sql`, create `lib/town/rewards.ts`, `server/town/rewards.ts`, `server/actions/save-reward-setting.ts`, `components/town/ui/reward-panel.tsx`, `components/coupon/reward-settings.tsx`. Change `load-quote.ts`, `quote.ts`, `catalog/queries.ts`, `app/dashboard/coupon/page.tsx`, `app/dashboard/town/page.tsx`, `app/checkout/page.tsx`, `checkout-form.tsx`, `order-summary.tsx`. Test `tests/town-rewards.test.ts`.

- [ ] Tests: off gives nothing; the condition; verified email or an outside account; one code for each customer and milestone, also with two requests; the month limit; the code of another customer; the smallest order; the code comes back after a cancelled order; not on product pages and not in the coupon list; only an admin changes the settings.
- [ ] Run, see them fail, implement, run, commit.

### Task 7: Check it as a visitor

- [ ] Migrations on the test database, a test account, then in the browser: desktop, 390 x 844, keyboard only, light and dark, reduced motion, a failed network.
- [ ] `npm run build` with the size check, the whole suite, types and lint.
- [ ] A review by a fresh reader, one fix pass, release guide, push.
