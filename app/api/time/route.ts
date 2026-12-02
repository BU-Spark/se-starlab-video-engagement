/**
 * The server's clock in ms, for the tablet timing test (/tablet/check/timing) to measure how far the
 * tablet's clock is off. Never cached: every request must read the clock again.
 */

export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ now: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}
