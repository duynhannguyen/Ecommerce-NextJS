"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GIFT_CRANES } from "@/lib/town/cranes";
import { useTown } from "../store";
import TownDialog from "./town-dialog";

export function SignInButton({ to }: { to: "/town" | "/town?to=home" }) {
  return (
    <Button asChild className="w-full">
      <Link href={`/auth/login?callbackUrl=${encodeURIComponent(to)}`}>
        Đăng nhập
      </Link>
    </Button>
  );
}

/** Why the study room needs an account. */
export default function SignInPanel() {
  const open = useTown((state) => state.open);
  return (
    <TownDialog
      title="Góc học tập của bạn"
      description={`Đăng nhập để có phòng riêng và ${GIFT_CRANES} hạc làm quà chào mừng.`}
      onClose={() => open(null)}
    >
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Đổi hạc giấy lấy cây, thảm, tranh, mèo và màu tường.</li>
        <li>Sách và đồ bạn đã mua tự có trên kệ.</li>
        <li>Hạc bạn nhặt hôm nay được giữ lại.</li>
      </ul>
      <SignInButton to="/town?to=home" />
    </TownDialog>
  );
}
