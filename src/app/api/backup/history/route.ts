import { NextResponse } from "next/server";
import { migratedBackupDownloadUrl, migratedBackupIndex } from '@/lib/migrated-backups';
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 获取备份历史记录
export async function GET() {
  try {
    const supabase = getSupabaseClient();

    // 如果数据库不可用，返回空数组
    if (!supabase) {
      return NextResponse.json({ success: true, data: [] });
    }

    const query = () => supabase.from("backup_history").select("*")
      .order("created_at", { ascending: false }).order("id", { ascending: false });
    const pageSize = 250;
    const records = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await query().range(offset, offset + pageSize - 1);
      if (error) throw new Error("Unable to load backup history");
      records.push(...(data ?? []));
      if (!data || data.length < pageSize) break;
    }

    const migratedFiles = await migratedBackupIndex();

    // 格式化数据
    const history = records.map((record) => ({
      id: record.id,
      fileName: record.file_name,
      filePath: record.file_path,
      downloadUrl: migratedFiles?.has(record.file_path)
        ? migratedBackupDownloadUrl(record.id)
        : migratedFiles ? null : record.download_url,
      fileSize: record.file_size,
      backupType: record.backup_type,
      createdAt: record.created_at,
    }));

    return NextResponse.json({ success: true, data: history });
  } catch (error) {
    console.error("获取备份历史失败:", error);
    // 网络错误时返回空数组
    return NextResponse.json({ success: true, data: [] });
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

    const supabase = getSupabaseClient();

    // 获取备份记录
    const { data: backup, error: fetchError } = await supabase
      .from("backup_history")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !backup) {
      return NextResponse.json(
        { success: false, error: "备份记录不存在" },
        { status: 404 }
      );
    }

    // 删除文件（如果需要的话，可以调用 S3 删除 API）
    // 目前只删除数据库记录

    // 删除数据库记录
    const { error: deleteError } = await supabase
      .from("backup_history")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("删除备份记录失败:", deleteError);
      return NextResponse.json(
        { success: false, error: "删除备份记录失败" },
        { status: 500 }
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
