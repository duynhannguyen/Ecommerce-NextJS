/** The time must be read at the request, not when the route was built. */
export const dynamic = "force-dynamic";

/** The clock of the server. The browser measures how far its own clock is off. */
export async function GET() {
  return Response.json(
    { now: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
