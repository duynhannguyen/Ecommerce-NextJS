"use client";

import { Button } from "@/components/ui/button";
import CharacterPicker from "./character-picker";
import TownDialog from "./town-dialog";

const FINGER = "hidden [@media(pointer:coarse)]:inline";
const MOUSE = "[@media(pointer:coarse)]:hidden";

/** The first visit: who you are, and how to walk. */
export default function Intro({ onClose }: { onClose(): void }) {
  return (
    <TownDialog
      title="Chào bạn tới Phố Gấp Trang"
      description="Chọn nhân vật rồi đi dạo. Bạn đổi lại lúc nào cũng được."
      onClose={onClose}
    >
      <CharacterPicker />
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>
          <b>Đi:</b>{" "}
          <span className={MOUSE}>
            phím mũi tên hoặc W, A, S, D, hoặc bấm vào chỗ muốn tới.
          </span>
          <span className={FINGER}>
            kéo nút tròn ở góc trái, hoặc chạm vào chỗ muốn tới.
          </span>
        </li>
        <li>
          <b>Xoay góc nhìn:</b>{" "}
          <span className={MOUSE}>kéo chuột, hoặc phím Q và R.</span>
          <span className={FINGER}>kéo trên màn hình.</span>
        </li>
        <li>
          <b>Vào tiệm, xem hàng:</b> lại gần rồi bấm nút hiện ra
          <span className={MOUSE}>, hoặc phím E</span>.
        </li>
        <li>
          <b>Nhặt hạc giấy:</b> mỗi ngày có 5 con trong phố. Đổi hạc lấy đồ
          trang trí cho góc học tập của bạn.
        </li>
      </ol>
      <Button type="button" className="w-full" onClick={onClose}>
        Bắt đầu dạo phố
      </Button>
    </TownDialog>
  );
}
