import { NextRequest, NextResponse } from "next/server";
import { clearTokenCookie } from "../login/route";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ success: true });

  // Clear cookie
  const cookie = clearTokenCookie();
  response.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof response.cookies.set>[2]);

  return response;
}

export async function GET(request: NextRequest) {
  const { getCurrentUser } = await import("../login/route");
  const user = await getCurrentUser(request);

  if (!user) {
    return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    authenticated: true,
    user,
  });
}
