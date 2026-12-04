import { NextRequest, NextResponse } from "next/server";
import { AI_IMAGE_MAX_BYTES, AI_IMAGE_TYPES } from "@/lib/ai-image";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || !AI_IMAGE_TYPES.has(file.type) || file.size === 0) {
      return NextResponse.json({ success: false, error: "请上传 JPG、PNG、WEBP 或 GIF 图片" }, { status: 400 });
    }
    if (file.size > AI_IMAGE_MAX_BYTES) {
      return NextResponse.json({ success: false, error: "图片不能超过 10 MB" }, { status: 413 });
    }

    const encoded = Buffer.from(await file.arrayBuffer()).toString("base64");
    return NextResponse.json({ success: true, url: `data:${file.type};base64,${encoded}`, isDataUrl: true }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ success: false, error: "无法读取上传的图片" }, { status: 400 });
  }
}
