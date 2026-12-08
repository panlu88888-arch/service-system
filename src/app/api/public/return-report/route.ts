import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { GET as getAnalytics } from "../../return/analytics/route";
import { GET as getReturnRate } from "../../return/return-rate/route";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function getDateRange(params: URLSearchParams) {
  const startDate = params.get("startDate");
  const endDate = params.get("endDate");
  const year = params.get("year");
  const month = params.get("month");
  if (startDate !== null || endDate !== null) {
    if (year !== null || month !== null || !startDate || !endDate ||
        !isDate(startDate) || !isDate(endDate) || startDate > endDate) return null;
    return { startDate, endDate };
  }
  if (year !== null || month !== null) {
    if (!year || !month || !/^[1-9]\d{3}$/.test(year) || !/^(?:0?[1-9]|1[0-2])$/.test(month)) return null;
    const yearMonth = `${year}-${month.padStart(2, "0")}`;
    const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
    return { startDate: `${yearMonth}-01`, endDate: `${yearMonth}-${lastDay}` };
  }
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
}

export async function GET(request: NextRequest) {
  const expected = process.env.RETURN_REPORT_TOKEN_SHA256;
  if (!expected || !/^[a-f0-9]{64}$/i.test(expected)) {
    return NextResponse.json({ success: false, error: "Report integration unavailable" }, { status: 503, headers });
  }
  const token = /^Bearer ([a-f0-9]{64})$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token || !timingSafeEqual(createHash("sha256").update(token).digest(), Buffer.from(expected, "hex"))) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, {
      status: 401,
      headers: { ...headers, "WWW-Authenticate": "Bearer" },
    });
  }

  const dateRange = getDateRange(request.nextUrl.searchParams);
  if (!dateRange) {
    return NextResponse.json({ success: false, error: "Use startDate and endDate (YYYY-MM-DD), or year and month" }, { status: 400, headers });
  }

  const query = new URLSearchParams({ ...dateRange, scope: "report" }).toString();
  const origin = request.nextUrl.origin;
  try {
    const [reasonsResponse, ratesResponse] = await Promise.all([
      getAnalytics(new NextRequest(`${origin}/api/return/analytics?${query}`)),
      getReturnRate(new NextRequest(`${origin}/api/return/return-rate?${query}`)),
    ]);
    if (!reasonsResponse.ok || !ratesResponse.ok) throw new Error("Return report query failed");
    const [reasons, rates] = await Promise.all([reasonsResponse.json(), ratesResponse.json()]);
    return NextResponse.json({
      success: true,
      data: { dateRange, reasons: reasons.data, platforms: rates.data, totals: rates.totals },
    }, { headers });
  } catch (error) {
    console.error("[External Return Report]", error);
    return NextResponse.json({ success: false, error: "Unable to load report" }, { status: 503, headers });
  }
}
