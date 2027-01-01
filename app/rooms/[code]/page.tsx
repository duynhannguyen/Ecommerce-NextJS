import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RoomLoader from "@/components/town/room-loader";
import { db } from "@/server";
import { readSharedRoom } from "@/server/town/share";

/** For each request: a link that its owner turned off must stop at once. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Góc học tập",
  description: "Một góc học tập trong Phố Gấp Trang.",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: { code: string } }) {
  const room = await readSharedRoom(db, params.code);
  if (!room) notFound();
  return <RoomLoader room={room} />;
}
