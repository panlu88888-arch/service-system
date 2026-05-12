import { NextResponse } from "next/server";
import { backupHistoryStore } from "@/storage/database/memory-store";

// 获取备份历史记录
export async function GET() {
  try {
    // 使用内存存储
    const records = backupHistoryStore.getAll();
    
    // 按创建时间降序排序
    const sortedRecords = records.sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
      const timeA = new Date(a.created_at as string || 0).getTime();
      const timeB = new Date(b.created_at as string || 0).getTime();
      return timeB - timeA;
    }).slice(0, 50);

    // 格式化数据
    const history = sortedRecords.map((record: Record<string, unknown>) => ({
      id: record.id as string,
      fileName: record.file_name as string,
      filePath: record.file_path as string,
      downloadUrl: record.download_url as string,
      fileSize: record.file_size as number,
      backupType: record.backup_type as string,
      createdAt: record.created_at as string,
    }));

    return NextResponse.json({ success: true, data: history });
  } catch (error) {
    console.error("获取备份历史失败:", error);
    return NextResponse.json(
      { success: false, error: "获取备份历史失败" },
      { status: 500 }
    );
  }
}

// 删除备份记录
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "缺少备份ID" },
        { status: 400 }
      );
    }

    // 使用内存存储删除
    const deleted = backupHistoryStore.delete(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "备份记录不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: "删除成功" });
  } catch (error) {
    console.error("删除备份记录失败:", error);
    return NextResponse.json(
      { success: false, error: "删除备份记录失败" },
      { status: 500 }
    );
  }
}
