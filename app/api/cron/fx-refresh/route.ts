import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Retired legacy FX refresh endpoint.
 * Provider-based synchronization remains handled separately
 * by the authenticated FX synchronization endpoint.
 *
 * This route must never perform financial database operations.
 */

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Legacy FX refresh endpoint has been retired.",
      code: "FX_REFRESH_RETIRED",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
