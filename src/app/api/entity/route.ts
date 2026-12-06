import { NextRequest, NextResponse } from "next/server";
import { fetchEntityDetailAndTransactions } from "@/lib/coingecko";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id || !/^[a-z0-9\-]+$/i.test(id)) {
      return NextResponse.json({ error: "Invalid entity id" }, { status: 400 });
    }
    const detail = await fetchEntityDetailAndTransactions(id);
    return NextResponse.json(detail);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch company filing history";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
