import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { supabase } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "未上传文件" }, { status: 400 });
    }

    // 读取文件内容
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name.toLowerCase();

    if (!/\.(csv|xlsx|xls)$/.test(fileName)) {
      return NextResponse.json({ error: "不支持的文件格式" }, { status: 400 });
    }

    const workbook = fileName.endsWith(".csv")
      ? XLSX.read(buffer.toString("utf-8").replace(/^\uFEFF/, ""), { type: "string", raw: true })
      : XLSX.read(buffer, { type: "buffer", raw: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = sheet ? XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1, raw: false, defval: "", blankrows: true,
    }) : [];
    const headers = (rows[0] ?? []).map(value => String(value).trim().replace(/^\uFEFF/, ""));
    const codeIndex = headers.findIndex(header => header === "ERP编码" || header === "物料编码");
    const nameIndex = headers.findIndex(header => header === "名称" || header === "物料");
    const shortIndex = headers.findIndex(header => header === "简称");
    const typeIndex = headers.findIndex(header => header === "类型");
    if ([codeIndex, nameIndex].some(index => index < 0)) {
      return NextResponse.json({ error: "请使用 ERP 编码模板或物料明细，包含编码和名称表头" }, { status: 400 });
    }

    const records: Array<{ erp_code: string; name: string; short_name: string; product_type: string }> = [];
    const invalidRows: number[] = [];
    for (let index = 1; index < rows.length; index++) {
      const row = rows[index];
      if (!row.some(value => String(value).trim())) continue;
      const erp_code = String(row[codeIndex] ?? "").trim();
      const name = String(row[nameIndex] ?? "").trim();
      const importedShortName = String(row[shortIndex] ?? "").trim();
      const short_name = importedShortName === erp_code ? "" : importedShortName;
      const product_type = String(row[typeIndex] ?? "").trim();
      if (!erp_code || !name || !["", "主品", "副品"].includes(product_type)) {
        invalidRows.push(index + 1);
        continue;
      }
      records.push({ erp_code, name, short_name, product_type });
    }
    if (invalidRows.length) {
      return NextResponse.json({ error: `第 ${invalidRows.slice(0, 20).join("、")} 行的编码、名称或类型无效，共 ${invalidRows.length} 行，请修正后重新导入` }, { status: 400 });
    }

    if (records.length === 0) {
      return NextResponse.json({ error: "未找到有效数据" }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: "数据库未配置" }, { status: 500 });
    }

    // 物料明细没有简称时，保留数据库已有的实际简称。
    const missingCodes = [...new Set(records.filter(record => !record.short_name || !record.product_type).map(record => record.erp_code))];
    const existingNames = new Map<string, string>();
    const existingTypes = new Map<string, string>();
    for (let offset = 0; offset < missingCodes.length; offset += 100) {
      const { data, error } = await supabase.from("erp_codes")
        .select("erp_code,short_name,product_type")
        .in("erp_code", missingCodes.slice(offset, offset + 100));
      if (error) {
        return NextResponse.json({ error: "读取已有简称失败，请重试导入" }, { status: 500 });
      }
      for (const item of data ?? []) {
        if (["主品", "副品"].includes(item.product_type)) existingTypes.set(item.erp_code, item.product_type);
        if (typeof item.short_name === "string" && item.short_name.trim() && item.short_name.trim() !== item.erp_code) {
          existingNames.set(item.erp_code, item.short_name);
        }
      }
    }
    for (const record of records) {
      if (!record.short_name) record.short_name = existingNames.get(record.erp_code) ?? "";
      if (!record.product_type) record.product_type = existingTypes.get(record.erp_code) ?? "";
    }
    const pendingShortNames = records.filter(record => !record.short_name).length;

    // 批量插入或更新
    const { data, error } = await supabase
      .from("erp_codes")
      .upsert(
        records.map((r) => ({
          erp_code: r.erp_code,
          name: r.name,
          short_name: r.short_name,
          product_type: r.product_type,
        })),
        { onConflict: "erp_code" }
      )
      .select();

    if (error) {
      console.error("Import error:", error);
      return NextResponse.json({ error: "导入失败: " + error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      count: data?.length || 0,
      pendingShortNames,
    });
  } catch (error: any) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "导入失败: " + error.message }, { status: 500 });
  }
}



