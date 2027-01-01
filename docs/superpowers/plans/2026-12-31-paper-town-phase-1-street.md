# Phố Gấp Trang, giai đoạn 1: Phố mua sắm. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách mở `/town`, điều khiển một con vật bằng giấy gấp đi quanh phố, vào tiệm, thêm mọi sản phẩm đang bán vào giỏ và ra trang thanh toán.

**Architecture:** Luật chơi là hàm thuần trong `lib/town/`, test bằng Vitest. Cảnh 3D trong `components/town/scene/` chỉ vẽ kết quả của các hàm đó. Bảng, nút và chữ là HTML phía trên khung 3D, dùng lại component của shop. `/town` là trang tĩnh, phần 3D tải bằng import động.

**Tech Stack:** Next.js 14, React 18, `three`, `@react-three/fiber` 8, `@react-three/drei` 9, zustand 4 (đã có), Drizzle, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-31-paper-town-3d-design.md` (mục 3.1 đến 3.4, 4 và 5). **Mẫu 3D đã duyệt:** `docs/superpowers/specs/2026-12-31-paper-town-bookshop-mockup.html`. Mở mẫu trong trình duyệt trước khi bắt đầu; nó quyết định màu, tỉ lệ và độ chi tiết.

**Làm trên nhánh:** `feat/paper-town`, tách từ `main`. Phần "đơn 0 ₫" và "bảng sản phẩm thẳng hàng" đang chưa commit trên `main`: phải commit riêng trước khi tách nhánh.

## Global Constraints

- React 18, nên `@react-three/fiber` là bản 8 và `@react-three/drei` là bản 9. Không thêm thư viện vật lý. Ghi đúng số phiên bản trong `package.json`, không dùng `latest`.
- `three` và mọi thứ import nó chỉ nằm trong `components/town/`. `lib/town/` không import `three`, `react` hay DOM.
- Màu lấy từ `lib/town/colors.ts`. Giá trị giống token trong `app/globals.css`: xanh `#2453E6`, vàng `#FFD640`, mực `#17255A`, hồng `#FFC4D3`, bạc hà `#BDEED4`, trời `#C5E2FF`, bơ `#FFE9A3`.
- `/town`: JavaScript riêng tối đa 350 KB gzip. Trang chủ và trang sản phẩm không tải `three`.
- Tối đa 150 lệnh vẽ và 150.000 tam giác mỗi khung hình. 60 hình/giây trên máy tính thường, từ 30 trên điện thoại tầm trung.
- Mọi chữ khách thấy là tiếng Việt, xưng "bạn". Vùng bấm tối thiểu 44×44 px. Focus luôn thấy rõ. Dùng được từ 320 px, dọc và ngang.
- `prefers-reduced-motion: reduce`: camera không lướt, vật trang trí đứng yên.
- Giá luôn do server tính. Phố không có đường mua hàng thứ hai: dùng `useCartStore`, `BuyBox` và `/checkout`.
- Không chạy migration trên database nào khi chủ shop chưa đồng ý. Test dùng PGlite.
- Chạy skill `modern-web-guidance` trước khi viết HTML, CSS hoặc JavaScript phía client.
- Chạy cả bộ test bằng `npx vitest run --maxWorkers=4 --hookTimeout=90000`. Lệnh `npm test` mặc định quá giờ khi máy bận.

**Quyết định khi viết plan:** phố đi trước flash sale. Kệ hàng lấy giá từ `listProducts`, nên khi flash sale đổi hàm đó thì kệ đổi theo. Phần flash sale sẽ tạo migration sau `0020`.

## Review Focus

1. Bộ gõ tiếng Việt (Telex) hoặc Caps Lock đang bật: W, A, S, D vẫn đi đúng. (Task 2)
2. Đang giữ phím thì đổi cửa sổ, hoặc mở bảng sản phẩm: nhân vật dừng, không tự chạy mãi. (Task 2, 5)
3. Quay lại tab sau vài phút: khung hình đầu rất dài, nhân vật không xuyên tường. (Task 2)
4. Sản phẩm mà phân loại đầu không có ảnh, tiệm không có hàng, sản phẩm không có danh mục: vẫn hiện và mua được, không lỗi trang. (Task 1)
5. Tìm ra sản phẩm mới mà trang tĩnh chưa có: mở trang sản phẩm thường, không đứng im. (Task 8)

## File Structure

| File | Trách nhiệm |
|---|---|
| `lib/town/shops.ts` | Danh mục và sản phẩm thành các tiệm |
| `lib/town/shelves.ts` | Xếp sản phẩm lên kệ, tìm chỗ của một sản phẩm |
| `lib/town/map.ts` | Tọa độ của phố |
| `lib/town/movement.ts` | Va chạm, phím bấm, hướng đi |
| `lib/town/interactions.ts` | Vật gần nhất và lời nhắc |
| `lib/town/character.ts`, `colors.ts` | Bốn con vật, mức đầy của giỏ, bảng màu |
| `lib/town/visit.ts` | Đếm thời gian xem ở trình duyệt, quy tắc của một lượt |
| `components/town/town-loader.tsx` | Kiểm tra WebGL, tải phần 3D, lời báo khi lỗi |
| `components/town/town-game.tsx` | Ghép khung 3D và lớp HTML |
| `components/town/store.ts` | Cảnh đang ở, vật đang gần, bảng đang mở |
| `components/town/ui/*` | HUD, cần điều khiển, chọn nhân vật, bảng sản phẩm, tìm kiếm |
| `components/town/scene/*` | Phố, tiệm, người chơi, camera, ánh sáng |
| `components/town/models/*` | Khối giấy và từng mẫu 3D |
| `server/town/visits.ts` | Ghi lượt và tính thống kê |
| `app/town/page.tsx`, `app/api/town/visit/route.ts`, `app/dashboard/town/page.tsx` | Trang, đường ghi lượt, trang quản lý |

---

### Task 1: Tiệm và kệ hàng

**Files:**
- Create: `lib/town/shops.ts`, `lib/town/shelves.ts`
- Test: `tests/town-shops.test.ts`

**Interfaces:**
- Consumes: `ProductCard`, `CategoryRef`, `CategoryColor` từ `@/server/catalog/types`; `pictureOf` từ `@/lib/home`; `pictureShape` từ `@/lib/tile-color`.
- Produces:

```ts
// shops.ts
export const PLOT_COUNT = 8;
export type Facade = "sach" | "so-tay" | "but-viet" | "dung-cu-hoc-tap" | "hoa-cu" | "qua-tang" | "plain" | "general";
export type TownShop = {
  key: string;            // slug của danh mục, hoặc "general"
  name: string;           // tên danh mục, hoặc "Tiệm tạp hóa"
  color: CategoryColor;   // "general" dùng "butter"
  facade: Facade;
  href: string;           // `/categories/${slug}`, "general" dùng "/"
  plot: number;           // 0..7
  products: ProductCard[];
};
export function assignShops(categories: CategoryRef[], products: ProductCard[]): TownShop[];

// shelves.ts
export const ROOM_SIZE = 60;
export type Vec2 = { x: number; z: number };
export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Slot = {
  product: ProductCard;
  position: [number, number, number];
  rotationY: number;
  stand: Vec2;            // chỗ nhân vật đứng để xem món này
};
export type Room = {
  index: number;
  slots: Slot[];
  bounds: Rect;
  boxes: Rect[];          // kệ và quầy của chủ tiệm
  keeper: Vec2;
  exit: Vec2;             // cửa ra: về phố, hoặc về phòng trước
  next: Vec2 | null;      // cửa sang phòng sau
};
export function layoutRooms(products: ProductCard[]): Room[];
export type ProductPlace = { shopKey: string; room: number; slot: Slot };
export function findProduct(shops: TownShop[], slug: string): ProductPlace | null;
```

Kích thước phòng: rộng 14, sâu 12, tâm ở gốc. Sáu kệ, mỗi kệ rộng 4,4 và sâu 0,5: hai kệ tường sau (tâm x ±3, z −5,6), hai kệ mỗi bên (tâm x ±6,7, z −2 và 2,8). Mỗi kệ 10 món: tầng dưới ở −1,8 + 0,8i, tầng trên ở −1,4 + 0,8i (i từ 0 đến 4), nên không có hai món cùng hoành độ. `stand` cách mặt kệ 0,9. Chủ tiệm ở (3; 3), cửa ra ở (0; 5,6), cửa phòng sau ở (0; −5,6).

- [ ] **Step 1: Viết test**

`product(id, slug | null)` là hàm tạo `ProductCard` trong file test.

```ts
test("mỗi danh mục có hàng là một tiệm, đúng thứ tự và mặt tiền", () => {
  const shops = assignShops([cat("sach"), cat("but-viet"), cat("qua-tang")],
    [product(1, "sach"), product(2, "but-viet"), product(3, "qua-tang")]);
  expect(shops.map((s) => [s.key, s.facade, s.plot])).toEqual([
    ["sach", "sach", 0], ["but-viet", "but-viet", 1], ["qua-tang", "plain", 2],
  ]);
});
test("danh mục không có hàng thì không mở tiệm", () => {
  expect(assignShops([cat("sach")], [])).toEqual([]);
});
test("hàng không có danh mục vào Tiệm tạp hóa ở chỗ cuối", () => {
  expect(assignShops([], [product(1, null)])).toMatchObject([
    { key: "general", name: "Tiệm tạp hóa", facade: "general", plot: 7 },
  ]);
});
test("9 danh mục: 7 tiệm riêng, 2 danh mục cuối vào Tiệm tạp hóa, không mất món nào", () => {
  const slugs = Array.from({ length: 9 }, (_, i) => `c${i}`);
  const shops = assignShops(slugs.map(cat), slugs.map((s, i) => product(i + 1, s)));
  expect(shops).toHaveLength(8);
  expect(shops[7].products.map((p) => p.id)).toEqual([8, 9]);
});
test("61 món thành hai phòng, chỉ phòng đầu có cửa sang phòng sau", () => {
  const rooms = layoutRooms(many(61));
  expect(rooms.map((r) => r.slots.length)).toEqual([60, 1]);
  expect(rooms[0].next).not.toBeNull();
  expect(rooms[1].next).toBeNull();
});
test("chỗ đứng của mọi món đều khác nhau, trong phòng và không nằm trong kệ", () => {
  const [room] = layoutRooms(many(60));
  const stands = room.slots.map((s) => `${s.stand.x.toFixed(2)},${s.stand.z.toFixed(2)}`);
  expect(new Set(stands).size).toBe(60);
  for (const { stand } of room.slots) {
    expect(inside(room.bounds, stand)).toBe(true);
    expect(room.boxes.some((box) => inside(box, stand))).toBe(false);
  }
});
test("tìm món ở phòng thứ hai; món không có thì null", () => {
  const shops = assignShops([cat("sach")], many(61, "sach"));
  expect(findProduct(shops, "p61")).toMatchObject({ shopKey: "sach", room: 1 });
  expect(findProduct(shops, "khong-co")).toBeNull();
});
```

- [ ] **Step 2:** Run `npx vitest run tests/town-shops.test.ts`. Expected: FAIL, không tìm thấy `@/lib/town/shops`.
- [ ] **Step 3:** Viết `assignShops`, `layoutRooms`, `findProduct` theo chữ ký và kích thước trên. Bảy danh mục đầu dùng chỗ 0 đến 6. **[Chủ shop, 2026-12-31]** Danh mục chưa có hàng cũng có tiệm; khi quá bảy danh mục thì tiệm chưa có hàng nhường chỗ. Hàng còn lại vào chỗ 7.
- [ ] **Step 4:** Chạy lại lệnh ở Step 2. Expected: PASS.
- [ ] **Step 5:** Commit `feat(town): lay out shops and shelves from the catalog`.

---

### Task 2: Bản đồ, va chạm và phím bấm

**Files:**
- Create: `lib/town/map.ts`, `lib/town/movement.ts`
- Test: `tests/town-movement.test.ts`

**Interfaces:**
- Consumes: `Vec2`, `Rect`, `Slot` (Task 1).
- Produces:

```ts
// map.ts
export type Plot = { center: Vec2; rotationY: number; door: Vec2; box: Rect };
export const TOWN: {
  bounds: Rect; spawn: Vec2; plots: Plot[];      // plots.length === PLOT_COUNT
  house: Plot; counter: { center: Vec2; stand: Vec2; box: Rect };
  bannerBoard: { center: Vec2; stand: Vec2; box: Rect };
  newShelf: { box: Rect; stands: Vec2[] };       // 8 chỗ cho "Mới lên kệ"
  boxes: Rect[];                                 // mọi vật chắn của phố
};

// movement.ts
export const RADIUS = 0.35;
export const SPEED = 4.5;
export type World = { bounds: Rect; boxes: Rect[] };
export function move(from: Vec2, delta: Vec2, world: World): Vec2;
export function keyVector(codes: ReadonlySet<string>): Vec2;
export function worldDirection(input: Vec2, cameraYaw: number): Vec2;
```

Vị trí: quảng trường ở gốc. Chỗ 0 đến 7 lần lượt có tâm (−11; −6), (11; −6), (−11; 3), (11; 3), (−11; 12), (11; 12), (−11; −15), (11; −15), quay mặt vào giữa. Nhà ở (0; −16) quay về phía nam. Quầy ở (0; 9). Bảng banner ở (−4; −5). Kệ mới ở (4; −5). Khách bắt đầu ở (0; 3). Biên x từ −17 đến 17, z từ −21 đến 18.

- [ ] **Step 1: Viết test**

```ts
const world = { bounds: rect(-10, 10, -10, 10), boxes: [rect(1, 2, -5, 5)] };
test("tường chặn, và nhân vật trượt dọc theo tường", () => {
  const end = move({ x: 0, z: 0 }, { x: 3, z: 1 }, world);
  expect(end.x).toBeCloseTo(1 - RADIUS, 2);
  expect(end.z).toBeCloseTo(1, 2);
});
test("một bước rất dài không xuyên tường", () => {
  expect(move({ x: 0, z: 0 }, { x: 500, z: 0 }, world).x).toBeLessThan(1);
});
test("không ra khỏi biên", () => {
  expect(move({ x: -9, z: 0 }, { x: -50, z: 0 }, world).x).toBeCloseTo(-10 + RADIUS, 2);
});
test("đi chéo không nhanh hơn đi thẳng", () => {
  const v = keyVector(new Set(["KeyW", "KeyD"]));
  expect(Math.hypot(v.x, v.z)).toBeCloseTo(1);
});
test("phím theo vị trí trên bàn phím, nên Telex và Caps Lock không ảnh hưởng", () => {
  expect(keyVector(new Set(["KeyW"]))).toEqual(keyVector(new Set(["ArrowUp"])));
  expect(keyVector(new Set(["ư"]))).toEqual({ x: 0, z: 0 });
});
test("hai phím ngược nhau thì đứng yên", () => {
  expect(keyVector(new Set(["KeyA", "KeyD"]))).toEqual({ x: 0, z: 0 });
});
test("đi tới theo hướng camera", () => {
  const d = worldDirection({ x: 0, z: -1 }, Math.PI / 2);
  expect(d.x).toBeCloseTo(-1); expect(d.z).toBeCloseTo(0);
});
test("từ chỗ bắt đầu đi bộ tới được mọi cửa, quầy, bảng và kệ của phố", () => {
  const targets = [...TOWN.plots.map((p) => p.door), TOWN.house.door,
    TOWN.counter.stand, TOWN.bannerBoard.stand, ...TOWN.newShelf.stands];
  expect(unreachable(TOWN, TOWN.spawn, targets)).toEqual([]);
});
test("trong một phòng đầy hàng cũng tới được mọi món và mọi cửa", () => {
  const [room] = layoutRooms(many(61));
  expect(unreachable(room, room.exit,
    [...room.slots.map((s) => s.stand), room.next!])).toEqual([]);
});
```

`unreachable(world, from, targets)` trong file test: loang trên lưới 0,25 bằng `move`, trả về các đích xa hơn 0,3 so với mọi ô đã tới.

- [ ] **Step 2:** Run `npx vitest run tests/town-movement.test.ts`. Expected: FAIL, không tìm thấy module.
- [ ] **Step 3:** Viết hai file. `move` chia `delta` thành các bước không dài hơn `RADIUS / 2`, mỗi bước xử lý x rồi z, và giới hạn tổng ở 2 đơn vị. `cameraYaw = 0` nghĩa là camera nhìn về −z.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Nếu test đi bộ báo đích không tới được, sửa tọa độ trong `map.ts`, không nới test.
- [ ] **Step 5:** Commit `feat(town): map, collisions and keyboard input`.

---

### Task 3: Trang `/town` và lối vào khi không có 3D

**Files:**
- Create: `app/town/page.tsx`, `components/town/town-loader.tsx`, `components/town/town-game.tsx`, `components/town/store.ts`
- Modify: `package.json`, `server/catalog/revalidate.ts`, `server/catalog/queries.ts` (`listSitemapPages`), `tests/db-cache.test.ts`, các test đang so đúng danh sách `revalidatePath` hoặc sitemap
- Test: `tests/town-page.test.ts`

**Interfaces:**
- Consumes: `assignShops`, `listProducts`, `listCategories`, `readBanners`.
- Produces:

```ts
// town-loader.tsx
export type TownData = { shops: TownShop[]; newest: ProductCard[]; banners: BannerView[] };
export default function TownLoader(props: TownData): JSX.Element;
export function hasWebGL(): boolean;
// town-game.tsx: export default function TownGame(props: TownData & { onLost(): void })
// store.ts
export type Scene = { kind: "street" } | { kind: "shop"; shopKey: string; room: number };
export type Panel = { kind: "product"; slug: string } | { kind: "search" } | { kind: "character" } | null;
export const useTown: UseBoundStore<StoreApi<{
  scene: Scene; at: Vec2; facing: number; panel: Panel; near: Interaction | null;
  go(scene: Scene, at: Vec2, facing?: number): void;   // đóng bảng, xóa near
  open(panel: Panel): void; setNear(near: Interaction | null): void;
}>>;
```

Kiểu `Interaction` do Task 6 định nghĩa. Ở task này khai báo `near: null` và Task 6 mở rộng.

- [ ] **Step 1:** Cài `npm install three @react-three/fiber@8.18.0 @react-three/drei@9.122.0` và `npm install -D @types/three`, cùng số phiên bản phụ của `three`. Chọn `three` là bản mới nhất mà `npm ls three` không báo xung đột.
- [ ] **Step 2: Viết test** (jsdom, giả `./town-game`)

```ts
test("HTML của server có tiêu đề và link tới từng danh mục, không cần JavaScript", ...);
  // expect(html).toContain("Phố Gấp Trang"); toContain('href="/categories/sach"')
test("không có WebGL: báo rõ và có link về shop, không tải phần 3D", ...);
  // "Máy của bạn chưa mở được phố 3D." và link "Về shop thường" tới "/"
test("mất WebGL giữa chừng (onLost) thì hiện cùng lời báo", ...);
test("lỗi trong phần 3D hiện lời báo, không làm hỏng trang", ...);
test("khi mở phố, header và footer có inert; khi rời đi thì hết inert", ...);
test("lưu sản phẩm hoặc banner thì làm mới cả /town", ...);
  // revalidateCatalog() và revalidateBanners() gọi revalidatePath("/town")
test("sitemap có /town", ...);
```

- [ ] **Step 3:** Run `npx vitest run tests/town-page.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Viết trang: `revalidate = 60`, tiêu đề "Phố Gấp Trang", mô tả "Dạo phố 3D bằng giấy gấp, vào tiệm chọn sách, sổ tay và bút.", canonical `/town`. Đọc bằng `pageDb`. `newest` là 8 sản phẩm đầu.
- [ ] **Step 5:** Viết `TownLoader`: HTML dự phòng (h1, một câu giới thiệu, link các tiệm) là phần render ở server. Khi có WebGL thì phủ lớp `fixed inset-0 z-[45]` và import động `town-game` với `ssr: false`. Đặt `inert` cho header và footer trong lúc lớp này hiện. Ngăn kéo giỏ hàng nằm trong portal ở `z-50`, nên vẫn mở được.
- [ ] **Step 6:** `TownGame` tạm thời vẽ một mặt đất màu bạc hà và nút "Về shop thường".
- [ ] **Step 7:** Thêm `/town` vào `revalidateCatalog`, `revalidateBanners`, `listSitemapPages`, và `app/town/page.tsx` vào danh sách `pageDb` của `tests/db-cache.test.ts`. Cập nhật các test so đúng danh sách.
- [ ] **Step 8:** Run `npx vitest run tests/town-page.test.ts tests/db-cache.test.ts tests/seo.test.ts tests/category.test.ts tests/product-form.test.ts tests/banner.test.ts tests/ui-language.test.ts` và `npx tsc --noEmit`. Expected: PASS, không lỗi kiểu.
- [ ] **Step 9:** Commit `feat(town): add the town page with a plain fallback`.

---

### Task 4: Khối giấy và các tòa nhà

**Files:**
- Create: `lib/town/colors.ts`, `components/town/models/paper-model.ts`, `components/town/models/facades.ts`, `components/town/models/props.ts`, `components/town/models/sign.ts`
- Test: `tests/town-models.test.ts`

**Interfaces:**
- Consumes: `Facade` (Task 1).
- Produces:

```ts
// paper-model.ts: gom nhiều khối màu thành một geometry, màu nằm ở đỉnh
export class PaperModel {
  box(size: Vec3, color: string, at: Vec3, turn?: Vec3): this;
  shape(geometry: BufferGeometry, color: string, matrix?: Matrix4): this;
  triangles(points: Vec3[], color: string): this;    // nhìn thấy từ cả hai mặt
  build(): BufferGeometry;                           // position, normal, color; không index
}
export const PAPER_MATERIAL: MeshLambertMaterial;    // vertexColors, flatShading, dùng chung
// facades.ts: gốc ở giữa đáy nhà, mặt tiền hướng +z
export type FacadeModel = { solid: BufferGeometry; glow: BufferGeometry; signAt: Vec3; signSize: [number, number] };
export function buildFacade(facade: Facade, color: string): FacadeModel;   // có nhớ kết quả
export function buildHouse(): FacadeModel;
// props.ts
export const PROPS: Record<"tree" | "pencil" | "crate" | "bench" | "lamp" | "counter" | "bannerBoard" | "shelf" | "crane", () => BufferGeometry>;
// sign.ts: chữ bằng phông --font-display
export function signTexture(text: string, colors: { paper: string; ink: string }): CanvasTexture;
```

`glow` là cửa sổ và đèn, vẽ bằng vật liệu sáng khi trời tối.

- [ ] **Step 1: Viết test**

```ts
test("gom các khối thành một geometry có màu ở đỉnh", () => {
  const g = new PaperModel().box([1, 1, 1], "#ff0000", [0, 0, 0]).box([1, 1, 1], "#0000ff", [2, 0, 0]).build();
  expect(g.index).toBeNull();
  expect(g.attributes.position.count).toBe(72);
  expect(g.attributes.color.count).toBe(72);
});
test.each(["sach", "so-tay", "but-viet", "dung-cu-hoc-tap", "plain", "general"] as const)(
  "mặt tiền %s vừa mảnh đất và dưới 4.000 tam giác", (facade) => {
    const { solid, glow } = buildFacade(facade, TOWN_COLORS.sky);
    solid.computeBoundingBox();
    const { min, max } = solid.boundingBox!;
    expect(max.x - min.x).toBeLessThanOrEqual(8.4);
    expect(max.z - min.z).toBeLessThanOrEqual(7.4);
    expect((solid.attributes.position.count + glow.attributes.position.count) / 3).toBeLessThan(4000);
  });
test("màu của phố giống token của web", ...);  // đọc các ghi chú #RRGGBB trong app/globals.css
```

- [ ] **Step 2:** Run `npx vitest run tests/town-models.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết `PaperModel`, rồi chuyển tiệm Sách từ mẫu sang `buildFacade("sach")` với đúng kích thước và màu của mẫu. Phần hàng bày trong cửa sổ giữ nguyên.
- [ ] **Step 4:** Viết các mặt tiền còn lại, cùng kích thước tường và mái che với tiệm Sách. Mỗi tiệm có một ý nhận ra ngay: Sổ tay có mái là quyển sổ lò xo và ô kẻ; Bút viết có hai cột là bút chì và mái là nắp bút; Dụng cụ học tập có mái là ê ke và cột là thước kẻ; `plain` có mái giấy gấp đôi màu danh mục; `general` là một sạp có bạt sọc. Nhà của bạn có gác mái với cửa sổ lớn.
- [ ] **Step 5:** Chạy lại Step 2. Expected: PASS.
- [ ] **Step 6:** Đặt tạm 6 mặt tiền và nhà thành một hàng trong `TownGame`, mở trong trình duyệt, so tiệm Sách với mẫu ở cùng góc nhìn. Chụp ảnh cho chủ shop xem. **Dừng ở đây chờ chủ shop duyệt hình các tiệm.**
- [ ] **Step 7:** Commit `feat(town): paper models for the shops`.

---

### Task 5: Nhân vật, camera và điều khiển

**Files:**
- Create: `lib/town/character.ts`, `components/town/models/animals.ts`, `components/town/scene/player.tsx`, `components/town/scene/follow-camera.tsx`, `components/town/scene/use-controls.ts`, `components/town/ui/joystick.tsx`, `components/town/ui/character-picker.tsx`
- Test: `tests/town-controls.test.ts`

**Interfaces:**
- Consumes: `move`, `keyVector`, `worldDirection`, `SPEED`, `World`; `useTown`; `cartCount` từ `@/lib/client-store`.
- Produces:

```ts
// character.ts
export const CHARACTERS = ["fox", "cat", "rabbit", "bear"] as const;   // Cáo, Mèo, Thỏ, Gấu
export type Character = (typeof CHARACTERS)[number];
export const parseCharacter: (value: unknown) => Character;            // giá trị lạ: "fox"
export const basketLevel: (count: number) => 0 | 1 | 2 | 3;            // 0; 1-2; 3-5; từ 6
// use-controls.ts
export type Controls = { direction(): Vec2; yaw: number; stick: Vec2; target: Vec2 | null; interact: number };
export function useControls(enabled: boolean): MutableRefObject<Controls>;
// player.tsx
export default function Player(props: { world: World; character: Character; controls: MutableRefObject<Controls>; position: MutableRefObject<Vec2> }): JSX.Element;
```

`interact` tăng 1 mỗi lần khách bấm E, Enter hoặc nút tròn. `enabled` là `false` khi có bảng, ngăn kéo giỏ hoặc menu đang mở.

- [ ] **Step 1: Viết test** (jsdom, gọi `useControls` trong một component nhỏ)

```ts
test("giữ W rồi cửa sổ mất focus thì dừng", ...);        // sau "blur": direction() là {x:0,z:0}
test("đang giữ W mà mở bảng (enabled=false) thì dừng, đóng bảng cũng không tự đi tiếp", ...);
test("gõ W trong ô nhập không làm nhân vật đi", ...);
test("Ctrl+W, Alt+A không phải lệnh đi", ...);
test("Q và R xoay góc nhìn, dùng được bằng bàn phím", ...);
test("cần điều khiển: thả tay hoặc pointercancel thì về giữa", ...);
test("giá trị nhân vật lạ thành cáo; giỏ 0, 2, 5, 6 món cho mức 0, 1, 2, 3", ...);
test("chọn nhân vật là một nhóm radio có tên tiếng Việt, lưu vào town-character", ...);
```

- [ ] **Step 2:** Run `npx vitest run tests/town-controls.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết phần điều khiển. Chuột: bấm mặt đất đặt `target`, kéo quá 6 px thì xoay `yaw`. Đi tới `target` theo đường thẳng, và bỏ `target` khi tới nơi hoặc sau 0,5 giây không tiến thêm. Chạm: nửa trái là cần điều khiển, nửa phải kéo để xoay.
- [ ] **Step 4:** Viết `Player`: đi với `SPEED`, thời gian mỗi khung hình giới hạn 0,1 giây, xoay mặt theo hướng đi, chân và tai nhún nhẹ. Giỏ trên tay có 4 mức theo `basketLevel`.
- [ ] **Step 5:** Viết `FollowCamera`: cao 6, lùi 9, nhìn vào nhân vật, lướt theo với hệ số `1 - exp(-6 * dt)`. Giảm chuyển động thì bám ngay.
- [ ] **Step 6:** Viết bốn con vật bằng `PaperModel`, mỗi con dưới 1.200 tam giác, cao khoảng 1,3.
- [ ] **Step 7:** Chạy lại Step 2. Expected: PASS. Mở trình duyệt: đi bằng phím, bằng chuột, và bằng cần điều khiển ở cỡ 390×844.
- [ ] **Step 8:** Commit `feat(town): playable characters`.

---

### Task 6: Con phố

**Files:**
- Create: `lib/town/interactions.ts`, `components/town/scene/street.tsx`, `components/town/scene/lights.tsx`, `components/town/scene/use-near.ts`, `components/town/scene/use-picture.ts`, `components/town/ui/hud.tsx`, `components/town/ui/intro.tsx`
- Modify: `components/town/store.ts`, `components/town/town-game.tsx`
- Test: `tests/town-interactions.test.ts`

**Interfaces:**
- Consumes: `TOWN`, `buildFacade`, `buildHouse`, `PROPS`, `signTexture`, `Player`, `ThemeToggle`.
- Produces:

```ts
// interactions.ts
export type Interaction =
  | { kind: "shop"; shopKey: string; name: string } | { kind: "exit"; room: number } | { kind: "room"; room: number }
  | { kind: "product"; slug: string; title: string; price: number; soldOut: boolean }
  | { kind: "banner"; href: string; title: string } | { kind: "counter" } | { kind: "keeper" } | { kind: "house" };
export type Spot = { at: Vec2; interaction: Interaction };
export const REACH = 1.4;
export function nearest(position: Vec2, spots: Spot[]): Interaction | null;
export function prompt(interaction: Interaction): string;
export function streetSpots(shops: TownShop[], newest: ProductCard[], banner: BannerView | null): Spot[];
// use-picture.ts
export const pictureUrl: (url: string) => string;            // /_next/image?url=...&w=256&q=75
export function usePicture(url: string | undefined): { texture: Texture | null; failed: boolean };
```

- [ ] **Step 1: Viết test**

```ts
test("lấy vật gần nhất trong tầm 1,4; ngoài tầm thì không có", ...);
test("hai vật cách đều thì luôn chọn vật đứng trước, không nhấp nháy", ...);
test.each([
  [{ kind: "shop", shopKey: "sach", name: "Sách" }, "Vào tiệm Sách"],
  [{ kind: "product", slug: "a", title: "Hai Số Phận", price: 179000, soldOut: false }, "Hai Số Phận, 179.000 ₫"],
  [{ kind: "product", slug: "a", title: "Hai Số Phận", price: 179000, soldOut: true }, "Hai Số Phận, hết hàng"],
  [{ kind: "exit", room: 0 }, "Ra phố"], [{ kind: "exit", room: 1 }, "Về phòng trước"],
  [{ kind: "room", room: 1 }, "Sang phòng sau"], [{ kind: "counter" }, "Xem giỏ hàng"],
  [{ kind: "keeper" }, "Hỏi chủ tiệm"], [{ kind: "house" }, "Nhà của bạn, sắp mở"],
])("lời nhắc của %o", (interaction, text) => expect(prompt(interaction)).toBe(text));
test("chỉ có chỗ cho tiệm đang mở và tối đa 8 món mới", ...);
test("ảnh dùng /_next/image cỡ 256 của chính web", ...);
```

So sánh giá bằng `formatPrice`, vì `Intl` dùng dấu cách đặc biệt.

- [ ] **Step 2:** Run `npx vitest run tests/town-interactions.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết `interactions.ts` và `use-picture.ts`. Ảnh lỗi thì trả `failed: true`, không ném lỗi. Giải phóng texture khi rời cảnh.
- [ ] **Step 4:** Viết `Street`: mỗi tiệm một `solid`, một `glow`, một biển chữ; cây, bút chì và đá lát dùng instancing; chỗ trống trồng cây. Tòa nhà nằm giữa camera và nhân vật thì mờ còn 0,3. Bảng banner hiện banner đang chạy đầu tiên, không có thì hiện "Phố Gấp Trang".
- [ ] **Step 5:** Viết `Lights` theo `resolvedTheme`: sáng là ban ngày, tối là ban đêm, dùng các mức sáng của mẫu. Chỉ một đèn có bóng đổ.
- [ ] **Step 6:** Viết `Hud`: "Về shop thường", "Xem dạng danh sách" (tới `href` của tiệm đang ở, ngoài phố thì `/`), giỏ kèm số món, đổi nhân vật, `ThemeToggle`, lời nhắc có `aria-live="polite"` và nút tròn "Chọn" trên điện thoại. `Intro` hiện một lần (nhớ bằng `town-intro`), 3 bước: đi, xoay, tương tác, với chữ khác nhau cho máy tính và điện thoại.
- [ ] **Step 7:** Nối tương tác: `counter` gọi `setCartOpen(true)`; `banner` mở `href`; `house` hiện thông báo "Góc học tập sắp mở."; `shop` gọi `go(...)`. Khi ngăn kéo hoặc bảng đóng, focus về khung 3D.
- [ ] **Step 8:** Chạy lại Step 2 và `tests/ui-language.test.ts`. Expected: PASS. Mở trình duyệt, đi tới cả 4 tiệm, ban ngày và ban đêm.
- [ ] **Step 9:** Commit `feat(town): the street`.

---

### Task 7: Bên trong tiệm

**Files:**
- Create: `components/town/scene/shop-room.tsx`, `components/town/scene/product-item.tsx`, `lib/town/stock.ts`, `components/town/use-room-stock.ts`
- Test: `tests/town-stock.test.ts`

**Interfaces:**
- Consumes: `Room`, `Slot`, `layoutRooms`, `usePicture`, `pictureShape`, `GET /api/stock?variants=`.
- Produces:

```ts
// lib/town/stock.ts
export function stockBatches(ids: number[], size?: number): number[][];   // mặc định 50
export function isSoldOut(product: ProductCard, live: Record<string, number | null>): boolean;
export function roomSpots(room: Room, live: Record<string, number | null>): Spot[];
// use-room-stock.ts
export function useRoomStock(products: ProductCard[]): Record<string, number | null>;
```

- [ ] **Step 1: Viết test**

```ts
test("120 phân loại thành 3 lượt hỏi, không trùng id", ...);     // 50, 50, 20
test("hết hàng chỉ khi mọi phân loại đều hết; tồn null là còn hàng", ...);
test("số mới thắng số của trang; thiếu số mới thì dùng số của trang", ...);
test("một lượt hỏi lỗi vẫn giữ kết quả của lượt khác", ...);
test("phòng có chỗ cho từng món, chủ tiệm, cửa ra, và cửa sau nếu có", ...);
```

- [ ] **Step 2:** Run `npx vitest run tests/town-stock.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết `stock.ts` và `useRoomStock`. Các lượt hỏi chạy lần lượt, vì mỗi lượt có thể nhả đơn quá hạn.
- [ ] **Step 4:** Viết `ShopRoom`: tiệm chưa có hàng hiện biển "Sắp có hàng" trước kệ trống; không trần, không tường trước, tường mang màu danh mục, chủ tiệm là một con vật khác con của khách. Kệ là một geometry.
- [ ] **Step 5:** Viết `ProductItem`: `sach` và `so-tay` là khối hộp dán ảnh (tỉ lệ từ `pictureShape`, cắt ảnh cho đầy), món khác là thẻ giấy trắng có chân, ảnh nằm trọn trong thẻ. Khối hộp dùng instancing, chỉ mặt ảnh vẽ riêng. Ảnh lấy bằng `pictureOf`. Ảnh lỗi thì hiện màu danh mục và tên món. Món đang gần nhô ra 0,15. Món hết hàng có nhãn "Hết hàng".
- [ ] **Step 6:** Vào tiệm thì `go({ kind: "shop", ... }, exit)`; ra phố thì đứng trước cửa tiệm đó, mặt quay ra.
- [ ] **Step 7:** Chạy lại Step 2. Expected: PASS. Mở trình duyệt, vào tiệm Sách (40 món), xem mọi ảnh hiện đúng, và tab Network chỉ có ảnh của tiệm đang vào.
- [ ] **Step 8:** Commit `feat(town): walk into the shops`.

---

### Task 8: Mua hàng và tìm hàng

**Files:**
- Create: `components/town/ui/product-panel.tsx`, `components/town/ui/search-panel.tsx`, `components/checkout/back-to-town.tsx`
- Modify: `components/product/buy-box.tsx` (thêm `sticky?: boolean`, mặc định `true`), `components/product/variant-picker.tsx` (thêm `onSelect?(id: number): void`), `components/catalog/search-box.tsx` (thêm `onPick?(slug: string): void`), `app/checkout/complete/page.tsx`
- Test: `tests/town-panels.test.ts`

**Interfaces:**
- Consumes: `findProduct`, `useTown`, `BuyBox`, `VariantPicker`, `SearchBox`, `Dialog`.
- Produces: `ProductPanel({ product }: { product: ProductCard })`, `SearchPanel({ shops }: { shops: TownShop[] })`, `BackToTown()`.

- [ ] **Step 1: Viết test** (jsdom)

```ts
test("bảng có tên, giá, phân loại, nút Thêm vào giỏ và link Xem chi tiết", ...);
  // link: /product/{slug}?variant={id đang chọn}
test("đổi phân loại trong bảng không đổi địa chỉ trang", ...);
test("mở bảng thì chọn sẵn phân loại đầu tiên còn hàng", ...);
test("thêm vào giỏ dùng giỏ của shop, và phố vẫn mở", ...);
test("hết hàng thì nút là Hết hàng và bị khóa", ...);
test("Esc đóng bảng và focus về khung 3D", ...);
test("chọn món trong kết quả tìm thì tới đúng tiệm, phòng và chỗ đứng", ...);
test("món chưa có trong phố thì mở trang /product/{slug}", ...);
test("Enter trong ô tìm của phố chọn kết quả đầu, không rời phố", ...);
test("trang cảm ơn chỉ có link Về phố khi tab này đã vào phố", ...);
test("trang sản phẩm và ô tìm trên header vẫn chạy như cũ", ...);
```

- [ ] **Step 2:** Run `npx vitest run tests/town-panels.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Thêm ba prop. Không truyền thì cách chạy cũ không đổi.
- [ ] **Step 4:** Viết `ProductPanel` bằng `Dialog`, trên điện thoại chiếm phần dưới màn hình. Dùng `BuyBox` với `sticky={false}` và `coupons={[]}`.
- [ ] **Step 5:** Viết `SearchPanel`. Chủ tiệm và nút tìm trên HUD cùng mở bảng này.
- [ ] **Step 6:** `TownGame` ghi `sessionStorage["from-town"] = "1"` khi mở. `BackToTown` đọc giá trị đó và hiện link "Về phố" trong trang cảm ơn. Bọc `try/catch`.
- [ ] **Step 7:** Run `npx vitest run tests/town-panels.test.ts tests/product-and-cart-ui.test.ts tests/keyboard-and-motion.test.ts tests/ui-language.test.ts`. Expected: PASS.
- [ ] **Step 8:** Commit `feat(town): buy and search inside the town`.

---

### Task 9: Đo lượt vào phố

**Files:**
- Create: `lib/town/visit.ts`, `server/town/visits.ts`, `app/api/town/visit/route.ts`, `components/town/use-visit.ts`, `app/dashboard/town/page.tsx`, `server/migrations/0020_town_visit.sql` (bằng `npm run db:generate -- --name town_visit`)
- Modify: `server/schema.ts`, `lib/dashboard-links.ts`, `components/navigation/dashboard-nav.tsx`, `tests/dashboard-links.test.ts`
- Test: `tests/town-visit.test.ts`

**Interfaces:**
- Produces:

```ts
// schema.ts: bảng "townVisit"
//   id uuid PK; userId text NULL → user.id ON DELETE set null;
//   startedAt timestamptz NOT NULL default now(); seconds integer NOT NULL default 0;
//   added integer NOT NULL default 0; index trên startedAt
// lib/town/visit.ts
export const VisitSchema: z.ZodType<{ id: string; seconds: number; added: number }>;  // uuid; 0..14400; 0..999
export function createVisitClock(): { show(now: number): void; hide(now: number): void; seconds(now: number): number };
export type VisitRow = { userId: string | null; startedAt: Date; seconds: number; added: number };
export type TownDay = { day: string; visits: number; medianSeconds: number; added: number };
export function townStats(rows: VisitRow[], now: Date): { days: TownDay[]; returnRate: number | null };
// server/town/visits.ts
export function saveVisit(db: Db, input: { id: string; seconds: number; added: number; userId: string | null }, now: Date): Promise<void>;
export function listVisits(db: Db, since: Date): Promise<VisitRow[]>;
```

`returnRate`: trong các khách đăng nhập có lượt đầu của kỳ cách đây từ 7 ngày, tỉ lệ có thêm một lượt vào một ngày khác trong 7 ngày sau lượt đầu. Không có ai đủ điều kiện thì `null`. Ngày tính theo giờ Việt Nam bằng `lib/vn-time.ts`. `days` có ngày mới nhất trước.

- [ ] **Step 1: Viết test** (PGlite cho phần database)

```ts
test("đồng hồ chỉ đếm lúc tab hiện, và dừng ở 4 giờ", ...);
test("gửi nhiều lần cùng một lượt chỉ có một dòng, số giây không giảm", ...);
test("số giây không thể nhiều hơn thời gian từ lúc bắt đầu cộng 60 giây", ...);
test("lượt của khách đã đăng nhập không bị khách khác ghi đè", ...);
test("dữ liệu sai thì 400; database lỗi thì 503 và không lộ chi tiết", ...);
test("thống kê: trung vị chẵn lẻ, ngày theo giờ Việt Nam, tỉ lệ quay lại", ...);
  // 23:30 UTC ngày 1 thuộc ngày 2 ở Việt Nam
test("chưa có lượt nào: returnRate null và trang ghi Chưa có lượt nào", ...);
test("chỉ admin mở được /dashboard/town", ...);
```

- [ ] **Step 2:** Run `npx vitest run tests/town-visit.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Viết schema và tạo migration. File chỉ được có lệnh tạo bảng, khóa ngoại và index. **Không chạy `db:migrate`.**
- [ ] **Step 4:** Viết hàm, đường ghi lượt và hook. Hook gửi khi vào phố, mỗi 60 giây, và bằng `navigator.sendBeacon` khi tab ẩn. `added` đếm số món tăng trong giỏ khi đang ở phố. Gửi lỗi thì bỏ qua, không báo khách. Không lưu IP hay tên trình duyệt.
- [ ] **Step 5:** Viết trang quản lý: bảng 31 ngày gần nhất và tỉ lệ quay lại. Thêm mục "Phố 3D" sau "Thống kê" trong menu admin.
- [ ] **Step 6:** Run `npx vitest run tests/town-visit.test.ts tests/dashboard-links.test.ts tests/ui-language.test.ts`. Expected: PASS.
- [ ] **Step 7:** Commit `feat(town): count visits`.

---

### Task 10: Lối vào từ trang chủ, hiệu năng và kiểm tra cuối

**Files:**
- Create: `components/home/town-card.tsx`, `public/town-card.webp`, `scripts/check-town-size.mjs`, `components/town/scene/quality.tsx`, `docs/release-town-phase-1.md`
- Modify: `app/page.tsx`, `package.json` (`postbuild`), `README.md`
- Test: `tests/home.test.ts`

- [ ] **Step 1: Viết test** cho trang chủ: `TownCard` nằm sau `Hero`, link tới `/town`, chữ "Dạo phố 3D", và trang chủ vẫn đủ các phần cũ.
- [ ] **Step 2:** Run `npx vitest run tests/home.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Chụp cảnh phố ban ngày làm `public/town-card.webp`, 1280×480, dưới 80 KB. Viết `TownCard` bằng `next/image`, tải lười.
- [ ] **Step 4:** Viết `Quality` bằng `PerformanceMonitor` của drei: tốc độ giảm thì tắt bóng đổ và đặt độ nét về 1. Bắt đầu với độ nét tối đa 2, trên điện thoại 1,5.
- [ ] **Step 5:** Viết `check-town-size.mjs`, chạy trong `postbuild` sau script đang có. Đọc `.next/react-loadable-manifest.json`, lấy các file của mục có `town-game`, cộng cỡ gzip, thoát 1 nếu quá 350 KB hoặc không tìm thấy mục đó. Đọc `.next/app-build-manifest.json`, thoát 1 nếu file của `/page` hoặc `/product/[slug]/page` chứa chuỗi `WebGLRenderer`. In số KB.
- [ ] **Step 6:** Run `npm run build`. Cần `NEXT_PUBLIC_SITE_URL=http://localhost:3000` trong cửa sổ lệnh. Expected: qua, có dòng cỡ của phố.
- [ ] **Step 7:** Đo trong trình duyệt bằng `gl.info.render` ở quảng trường và trong tiệm Sách: tối đa 150 lệnh vẽ, 150.000 tam giác. Quá thì gộp geometry, không bỏ sản phẩm.
- [ ] **Step 8:** Đi hết một lượt trên bản build và ghi kết quả từng dòng vào `docs/release-town-phase-1.md`: máy tính bằng phím; chỉ chuột; 390×844; 844×390; 320 px; sáng và tối; giảm chuyển động; tắt WebGL; mất mạng khi đang trong tiệm; thêm hàng, mở giỏ, tới trang thanh toán. Không đặt đơn thật.
- [ ] **Step 9:** So Lighthouse mobile của trang chủ và một trang sản phẩm với bản `main`. Điểm Performance không được giảm quá 2.
- [ ] **Step 10:** Viết bước phát hành: chạy migration `0020` trên nhánh Neon thử, rồi trên database thật khi chủ shop đồng ý, rồi mới deploy. Chưa có bảng thì phố vẫn chạy, chỉ lượt vào không được ghi. Thêm mục về phố trong `README.md`.
- [ ] **Step 11:** Run `npx vitest run --maxWorkers=4 --hookTimeout=90000`, `npx tsc --noEmit`, `npm run lint`. Expected: tất cả qua.
- [ ] **Step 12:** Commit `feat(town): open the town from the home page`.
