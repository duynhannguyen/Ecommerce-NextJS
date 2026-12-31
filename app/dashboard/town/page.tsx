import type { Metadata } from "next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { townStats } from "@/lib/town/visit";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { listVisits } from "@/server/town/visits";

export const metadata: Metadata = { title: "Phố 3D" };

export const revalidate = 0;

const DAYS = 31;

const stay = (seconds: number) =>
  seconds < 60
    ? `${seconds} giây`
    : `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`;

const shownDay = (day: string) => day.split("-").reverse().join("/");

export default async function TownPage() {
  await requireAdmin();
  const now = new Date();
  const since = new Date(now.getTime() - DAYS * 24 * 60 * 60_000);
  const { days, returnRate } = townStats(await listVisits(db, since), now);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight">Phố 3D</h1>
        <p className="text-sm text-muted-foreground">
          {days.length === 0
            ? "Chưa có lượt nào vào phố."
            : `Các lượt vào phố trong ${DAYS} ngày gần nhất.`}
        </p>
      </div>
      {days.length > 0 && (
        <>
          <p>
            Khách đăng nhập quay lại trong 7 ngày:{" "}
            <b>
              {returnRate === null
                ? "chưa đủ 7 ngày để tính"
                : `${Math.round(returnRate * 100)}%`}
            </b>
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ngày</TableHead>
                <TableHead>Lượt vào</TableHead>
                <TableHead>Thời gian ở (mức giữa)</TableHead>
                <TableHead>Món thêm vào giỏ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {days.map(({ day, visits, medianSeconds, added }) => (
                <TableRow key={day}>
                  <TableCell>{shownDay(day)}</TableCell>
                  <TableCell>{visits}</TableCell>
                  <TableCell>{stay(medianSeconds)}</TableCell>
                  <TableCell>{added}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}
