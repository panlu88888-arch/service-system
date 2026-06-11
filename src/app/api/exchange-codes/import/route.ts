import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 批量导入兑换码
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: '请上传文件' }, { status: 400 });
    }

    // 读取文件内容
    const buffer = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as string[][];

    if (data.length < 2) {
      return NextResponse.json({ error: '文件内容为空' }, { status: 400 });
    }

    // 获取表头（类型名称）
    const headers = data[0] as string[];
    const codeTypes = headers.filter((h, index) => index < headers.length - 1); // 排除最后一列（虚拟号）

    // 准备插入数据
    // 用户要求：尤克里里、吉他、亲子课三列不带虚拟号，虚拟号单独一页
    const insertData: Array<{
      code_type: string;
      code: string;
      virtual_number: string | null;
    }> = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i] as string[];
      const virtualNumber = row[headers.length - 1] ? String(row[headers.length - 1]) : null;

      // 尤克里里、吉他、亲子课三列不带虚拟号
      for (let j = 0; j < codeTypes.length; j++) {
        const code = row[j];
        if (code && typeof code === 'string' && code.trim()) {
          insertData.push({
            code_type: codeTypes[j],
            code: code.trim(),
            virtual_number: null, // 不带虚拟号
          });
        }
      }

      // 虚拟号单独存储（类型为"虚拟号"，code为虚拟号值）
      if (virtualNumber) {
        insertData.push({
          code_type: '虚拟号',
          code: virtualNumber, // 虚拟号作为code存储
          virtual_number: virtualNumber,
        });
      }
    }

    if (insertData.length === 0) {
      return NextResponse.json({ error: '没有有效的兑换码数据' }, { status: 400 });
    }

    // 批量插入（忽略重复）
    const { data: insertedData, error } = await supabase
      .from('exchange_codes')
      .upsert(insertData, { onConflict: 'code', ignoreDuplicates: true })
      .select();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      imported: insertedData?.length || 0,
      total: insertData.length,
    });
  } catch (error) {
    console.error('批量导入兑换码失败:', error);
    return NextResponse.json({ error: '批量导入兑换码失败' }, { status: 500 });
  }
}