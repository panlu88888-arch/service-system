import { NextRequest, NextResponse } from "next/server";

// 将 ArrayBuffer 转换为 Base64 的辅助函数（兼容 Edge Runtime）
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// 生产环境使用 Base64 Data URL 避免文件系统写入问题
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    // 将文件转换为 Base64 Data URL
    const bytes = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(bytes);
    const mimeType = file.type || "image/png";
    const dataUrl = `data:${mimeType};base64,${base64}`;

    // 直接返回 Base64 数据 URL
    return NextResponse.json({ success: true, url: dataUrl, isDataUrl: true });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ success: false, error: "Upload failed" }, { status: 500 });
  }
}
