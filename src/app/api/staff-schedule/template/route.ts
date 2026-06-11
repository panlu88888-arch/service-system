import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';

// 下载导入模板
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || '2025';
    const month = searchParams.get('month') || '1';

    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
    const staffNames = ['程媛媛', '康静', '李义欣'];

    // 创建Excel工作簿
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('排班模板');

    // 设置列宽
    worksheet.columns = [
      { header: '客服姓名', key: 'staff', width: 12 },
      ...Array.from({ length: daysInMonth }, (_, i) => ({
        header: `${i + 1}日`,
        key: `day${i + 1}`,
        width: 8
      }))
    ];

    // 设置表头样式
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).alignment = { horizontal: 'center' };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // 添加示例数据
    for (const staffName of staffNames) {
      const row = worksheet.addRow({ staff: staffName });
      row.alignment = { horizontal: 'center' };
    }

    // 添加备注说明
    const noteRow = worksheet.addRow([]);
    noteRow.getCell(1).value = '说明：请填写班次类型：早班、中班、晚班、休息、年假、请假';
    noteRow.getCell(1).font = { italic: true, color: { argb: 'FF666666' } };

    // 生成文件
    const buffer = await workbook.xlsx.writeBuffer();

    const encodedFilename = encodeURIComponent('排班导入模板.xlsx');

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodedFilename}`
      }
    });
  } catch (error) {
    console.error('下载模板失败:', error);
    return NextResponse.json({ error: '下载模板失败' }, { status: 500 });
  }
}