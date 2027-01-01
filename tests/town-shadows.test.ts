import {
  BoxGeometry,
  DirectionalLight,
  Group,
  Mesh,
  Scene,
  Vector3,
  type BufferGeometry,
} from "three";
import { expect, test } from "vitest";
import { buildHouse } from "@/components/town/models/facades";
import { scenery } from "@/components/town/models/places";
import { shadowWatch, sunView } from "@/components/town/scene/still-shadow";
import { TOWN } from "@/lib/town/map";
import { ROOM_PLANS } from "@/lib/town/rooms";
import { shelfBox, type Rect } from "@/lib/town/shelves";

/** A scene with one box that throws a shadow. */
function makeScene() {
  const scene = new Scene();
  const group = new Group();
  const box = new Mesh(new BoxGeometry());
  box.castShadow = true;
  scene.add(group.add(box));
  const changed = shadowWatch();
  const look = () => {
    scene.updateMatrixWorld();
    return changed(scene);
  };
  return { scene, group, box, look };
}

test("bóng được vẽ lần đầu, rồi giữ nguyên khi không gì thay đổi", () => {
  const { look } = makeScene();
  expect([look(), look(), look()]).toEqual([true, false, false]);
});

test("vật không đổ bóng thì đi lại tự do, không phải vẽ lại bóng", () => {
  const { scene, look } = makeScene();
  const walker = new Mesh(new BoxGeometry());
  scene.add(walker);
  look();
  walker.position.x = 3;
  expect(look()).toBe(false);
});

test.each<[string, (s: ReturnType<typeof makeScene>) => void]>([
  ["một vật dời chỗ", ({ box }) => box.position.setX(1)],
  ["nhóm chứa vật xoay", ({ group }) => void (group.rotation.y = 1)],
  ["một vật đổi hình", ({ box }) => void (box.geometry = new BoxGeometry(2))],
  [
    "sản phẩm nhô ra khỏi kệ",
    ({ box }) => void (box.geometry.attributes.position.needsUpdate = true),
  ],
  ["một vật bị ẩn", ({ group }) => void (group.visible = false)],
  ["một vật biến mất", ({ group, box }) => void group.remove(box)],
  [
    "một vật mới xuất hiện",
    ({ group, box }) => void group.add(box.clone().translateX(2)),
  ],
  [
    "mặt trời được thay",
    ({ scene }) => {
      const sun = new DirectionalLight();
      sun.castShadow = true;
      scene.add(sun);
    },
  ],
])("bóng được vẽ lại đúng một lần khi %s", (_, change) => {
  const made = makeScene();
  made.look();
  change(made);
  expect([made.look(), made.look()]).toEqual([true, false]);
});

/** Is each point of the model in the picture that the sun takes? */
function covers(view: ReturnType<typeof sunView>, points: Vector3[]) {
  const sun = new DirectionalLight();
  sun.position.set(...view.position);
  Object.assign(sun.shadow.camera, view.camera).updateProjectionMatrix();
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const { camera } = sun.shadow;
  return points.every((point) => {
    const { x, y, z } = point.clone().project(camera);
    return Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 1;
  });
}
const pointsOf = (geometry: BufferGeometry, x = 0, z = 0) => {
  const { position } = geometry.attributes;
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position as any, i).add({ x, y: 0, z }),
  );
};
const corners = ({ minX, maxX, minZ, maxZ }: Rect, high: number) =>
  [minX, maxX].flatMap((x) =>
    [minZ, maxZ].flatMap((z) => [0, high].map((y) => new Vector3(x, y, z))),
  );

test("một bản đồ bóng phủ cả phố: cây, đèn, hàng rào và nhà", () => {
  const view = sunView("street");
  expect(covers(view, pointsOf(scenery([0, 1, 2, 3, 4, 5, 6, 7])))).toBe(true);
  const { x, z } = TOWN.house.center;
  expect(covers(view, pointsOf(buildHouse().solid, x, z))).toBe(true);
  TOWN.plots.forEach(({ box }) =>
    expect(covers(view, corners(box, 5.5))).toBe(true),
  );
  expect(covers(view, corners(TOWN.bounds, 0))).toBe(true);
});

test("trong phòng, bản đồ bóng phủ mọi kệ và nét hơn ngoài phố", () => {
  const view = sunView("room");
  Object.values(ROOM_PLANS).forEach(({ shelves }) =>
    shelves.forEach((shelf) =>
      expect(covers(view, corners(shelfBox(shelf), 2.75))).toBe(true),
    ),
  );
  const wide = ({ camera }: typeof view) => camera.right - camera.left;
  expect(wide(view)).toBeLessThan(wide(sunView("street")) / 2);
});
