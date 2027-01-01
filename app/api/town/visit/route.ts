import { type NextRequest } from "next/server";
import { VisitSchema } from "@/lib/town/visit";
import { db } from "@/server";
import { auth } from "@/server/auth";
import { errorKind } from "@/server/orders/log-failure";
import { tooManyReports } from "@/server/town/visit-limit";
import { saveVisit } from "@/server/town/visits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The town reports how long a visitor stays. Guests too. */
export async function POST(req: NextRequest) {
  const now = new Date();
  // Vercel writes this header itself. The first address is the visitor.
  const address = req.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (tooManyReports(address ?? "", now)) {
    return new Response(null, { status: 429 });
  }
  const body = VisitSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });
  try {
    const session = await auth();
    const userId = session?.user?.id ?? null;
    await saveVisit(db, { ...body.data, userId }, now);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Could not save a town visit", errorKind(error));
    return new Response(null, { status: 503 });
  }
}
