import { NextRequest, NextResponse } from "next/server";
import { parseContactText } from "@/lib/contact-text";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (body?.image || body?.imageUrl) {
    return NextResponse.json({ success: false, error: "请粘贴姓名、电话和地址文字" }, { status: 400 });
  }
  const data = typeof body?.text === "string" ? parseContactText(body.text) : null;
  if (!data) {
    return NextResponse.json({ success: false, error: "请按姓名、电话、地址的顺序粘贴文字" }, { status: 400 });
  }
  return NextResponse.json({ success: true, data });
}
