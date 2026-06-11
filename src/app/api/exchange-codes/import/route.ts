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

    // 准备插入数据
    const insertData: Array<{
      code_type: string;
      code: string;
      virtual_number: string | null;
    }> = [];

    // 支持两种格式：
    // 1. 原始格式：一个Sheet包含多列（尤克里里、吉他、亲子课、虚拟号）
    // 2. 新格式：多个Sheet，每个Sheet一个类型

    const validTypes = ['尤克里里', '吉他', '尤克里里亲子课', '虚拟号'];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as string[][];

      if (data.length < 2) {
        continue; // 跳过空Sheet
      }

      const headers = data[0] as string[];

      // 检查是否是新格式（Sheet名称是类型名）
      if (validTypes.includes(sheetName)) {
        // 新格式：Sheet名是类型，第一列是兑换码/虚拟号
        for (let i = 1; i < data.length; i++) {
          const row = data[i] as string[];
          const code = row[0];

          // 支持数字和字符串格式
          const codeStr = code?.toString?.() || '';
          if (codeStr.trim()) {
            insertData.push({
              code_type: sheetName,
              code: codeStr.trim(),
              virtual_number: sheetName === '虚拟号' ? codeStr.trim() : null,
            });
          }
        }
      } else {
        // 原始格式：第一行是类型名，每列是一种类型
        const codeTypes = headers.filter((h) => validTypes.includes(h));

        for (let i = 1; i < data.length; i++) {
          const row = data[i] as string[];

          for (let j = 0; j < headers.length; j++) {
            const header = headers[j];
            const code = row[j];

            if (code && typeof code === 'string' && code.trim()) {
              if (header === '虚拟号') {
                insertData.push({
                  code_type: '虚拟号',
                  code: code.trim(),
                  virtual_number: code.trim(),
                });
              } else if (validTypes.includes(header)) {
                insertData.push({
                  code_type: header,
                  code: code.trim(),
                  virtual_number: null,
                });
              }
            }
          }
        }
      }
    }

    if (insertData.length === 0) {
      return NextResponse.json({ 
        error: '没有有效的兑换码数据，请确保文件中填写了兑换码/虚拟号数据',
        hint: '模板文件需要填写实际数据后才能导入，请先下载模板、填写数据后再上传'
      }, { status: 400 });
    }

    // 批量插入（忽略重复）
    const { data: insertedData, error } = await supabase
      .from('exchange_codes')
      .upsert(insertData, { onConflict: 'code', ignoreDuplicates: true })
      .select();

    if (error) {
      console.error('导入错误:', error);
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