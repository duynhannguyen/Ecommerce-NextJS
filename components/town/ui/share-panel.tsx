"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Share } from "@/lib/town/me";
import { shareRoom } from "@/server/actions/town";
import { send, useMe } from "../me";
import { useTown } from "../store";
import TownDialog from "./town-dialog";

const PRIVATE: Share = { code: null, showName: false, showBought: false };

function Choice({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-tile bg-secondary p-3 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 accent-current"
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
      />
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {hint}
      </span>
    </label>
  );
}

/** The room is private until its owner makes a link. */
export default function SharePanel() {
  const open = useTown((state) => state.open);
  const share = useMe((state) => state.me?.share ?? PRIVATE);
  const busy = useMe((state) => state.busy);
  /** Choices for a room that has no link yet. */
  const [wanted, setWanted] = useState(share);
  const url = share.code && `${window.location.origin}/rooms/${share.code}`;
  const { showName, showBought } = share.code ? share : wanted;
  const save = (on: boolean, change: Partial<Share> = {}) =>
    send(() => shareRoom({ on, showName, showBought, ...change }));
  // With a link, a choice counts at once: closing the dialog must not leave
  // something public that looks private.
  const choose = (change: Partial<Share>) => {
    setWanted({ showName, showBought, ...change, code: null });
    if (share.code) void save(true, change);
  };

  return (
    <TownDialog
      title="Chia sẻ phòng"
      description={
        url
          ? "Ai có link này đều xem được phòng của bạn."
          : "Phòng của bạn đang riêng tư. Tạo link để bạn bè ghé xem."
      }
      onClose={() => open(null)}
    >
      <Choice
        label="Hiện tên của bạn"
        hint="Khi tắt, người xem không biết phòng của ai."
        checked={showName}
        onChange={(on) => choose({ showName: on })}
      />
      <Choice
        label="Hiện sách và đồ tôi đã mua"
        hint="Khi tắt, kệ và bàn trống với người xem. Giá và ngày mua không bao giờ hiện."
        checked={showBought}
        onChange={(on) => choose({ showBought: on })}
      />
      {url ? (
        <>
          <div className="flex gap-2">
            <Input
              readOnly
              value={url}
              aria-label="Link phòng của bạn"
              onFocus={(event) => event.target.select()}
            />
            <Button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast.success("Đã chép link.");
                } catch {
                  toast.error("Chưa chép được. Bạn chọn link rồi chép nhé.");
                }
              }}
            >
              Chép link
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              aria-disabled={busy}
              onClick={() => save(false)}
            >
              Tắt chia sẻ
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Tắt chia sẻ thì link này hết tác dụng. Lần sau bạn có link mới.
          </p>
        </>
      ) : (
        <Button
          type="button"
          className="w-full"
          aria-disabled={busy}
          onClick={() => save(true)}
        >
          Tạo link
        </Button>
      )}
    </TownDialog>
  );
}
