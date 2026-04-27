import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join } from "path";

export async function GET() {
  try {
    const filePath = join(process.cwd(), "public", "售后订单批量上传模板.xls");
    const fileBuffer = await readFile(filePath);

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": "application/vnd.ms-excel",
        "Content-Disposition": "attachment; filename=售后订单批量上传模板.xls",
      },
    });
  } catch (error) {
    console.error("Template file error:", error);
    return NextResponse.json({ error: "模板文件不存在" }, { status: 404 });
  }
}
