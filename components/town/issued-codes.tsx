"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format-date";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { MILESTONE_NAMES } from "@/lib/town/rewards";
import { toggleActiveCode } from "@/server/actions/toggle-active-code";
import type { IssuedCode } from "@/server/town/rewards";

/** The codes that customers have, with a way to stop one. */
export default function IssuedCodes({ codes }: { codes: IssuedCode[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (codes.length === 0) return null;

  async function toggle({ id, isActive }: IssuedCode) {
    if (busy) return;
    setBusy(id);
    try {
      const answer = await toggleActiveCode({ id, status: isActive });
      if (answer?.data?.success) toast.success(answer.data.success);
      else {
        toast.error(
          answer?.data?.error ?? answer?.serverError ?? GENERIC_ERROR,
        );
      }
    } catch {
      toast.error(GENERIC_ERROR);
    }
    setBusy(null);
  }

  return (
    <section aria-labelledby="issued-title" className="space-y-2">
      <h3 id="issued-title" className="font-semibold">
        Mã đã phát gần đây
      </h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mã</TableHead>
            <TableHead>Khách</TableHead>
            <TableHead>Mốc</TableHead>
            <TableHead>Ngày phát</TableHead>
            <TableHead>Tình trạng</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {codes.map((code) => (
            <TableRow key={code.id}>
              <TableCell className="whitespace-nowrap font-mono">
                {code.code}
              </TableCell>
              <TableCell className="break-all">{code.email}</TableCell>
              <TableCell>{MILESTONE_NAMES[code.milestone]}</TableCell>
              <TableCell>{formatDateTime(code.createdAt)}</TableCell>
              <TableCell>
                {code.used ? (
                  "Đã dùng"
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`${code.isActive ? "Tắt" : "Bật"} mã ${code.code}`}
                    aria-disabled={busy !== null}
                    onClick={() => toggle(code)}
                  >
                    {code.isActive ? "Tắt mã" : "Bật lại"}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
