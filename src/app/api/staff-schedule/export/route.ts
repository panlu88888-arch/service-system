import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';
import ExcelJS from 'exceljs';

// 导出排班表为Excel
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    if (!year || !month) {
      return NextResponse.json({ error: '缺少年月参数' }, { status: 400 });
    }

    // 获取排班数据
    const { data: scheduleData } = await supabase
      .from('staff_schedule')
      .select('*')
      .eq('year', parseInt(year))
      .eq('month', parseInt(month))
      .order('day', { ascending: true });

    // 获取加班记录
    const startDate = `${year}-${month}-01`;
    const endDate = `${year}-${month}-${new Date(parseInt(year), parseInt(month), 0).getDate()}`;
    const { data: overtimeData } = await supabase
      .from('overtime_records')
      .select('*')
      .gte('overtime_date', startDate)
      .lte('overtime_date', endDate);

    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
    const staffNames = ['程媛媛', '康静', '李义欣'];
    const shiftTypes = ['早班', '中班', '晚班', '休息', '年假', '请假'];

    // 创建Excel工作簿
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(`排班表${year}年${month}月`);

    // 设置列宽
    worksheet.columns = [
      { header: '客服姓名', key: 'staff', width: 12 },
      ...Array.from({ length: daysInMonth }, (_, i) => ({
        header: `${i + 1}日`,
        key: `day${i + 1}`,
        width: 8
      })),
      { header: '统计', key: 'stats', width: 40 }
    ];

    // 设置表头样式
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).alignment = { horizontal: 'center' };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // 班次颜色映射
    const shiftColors: Record<string, string> = {
      '早班': 'FFFFFF00',  // 黄色
      '中班': 'FFADD8E6',  // 蓝色
      '晚班': 'FFE6E6FA',  // 紫色
      '休息': 'FFD3D3D3',  // 灰色
      '年假': 'FF90EE90',  // 绿色
      '请假': 'FFFFB6C1',  // 红色
    };

    // 填充数据
    for (const staffName of staffNames) {
      const row = worksheet.addRow({ staff: staffName });
      row.alignment = { horizontal: 'center' };

      // 填充每天的班次
      for (let day = 1; day <= daysInMonth; day++) {
        const schedule = scheduleData?.find(
          s => s.staff_name === staffName && s.day === day
        );
        const shiftType = schedule?.shift_type || '';
        const cell = row.getCell(`day${day}`);
        cell.value = shiftType;
        
        // 设置班次背景色
        if (shiftType && shiftColors[shiftType]) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: shiftColors[shiftType] }
          };
        }
      }

      // 统计
      const staffShifts = scheduleData?.filter(s => s.staff_name === staffName) || [];
      const stats = {
        morning: staffShifts.filter(s => s.shift_type === '早班').length,
        noon: staffShifts.filter(s => s.shift_type === '中班').length,
        evening: staffShifts.filter(s => s.shift_type === '晚班').length,
        rest: staffShifts.filter(s => s.shift_type === '休息').length,
        annual: staffShifts.filter(s => s.shift_type === '年假').length,
        leave: staffShifts.filter(s => s.shift_type === '请假').length,
        overtime: overtimeData?.filter(o => o.staff_name === staffName)
          .reduce((sum, o) => sum + o.duration_hours, 0) || 0
      };

      const statsText = `早班${stats.morning}天 中班${stats.noon}天 晚班${stats.evening}天 休息${stats.rest}天 年假${stats.annual}天 请假${stats.leave}天 加班${stats.overtime}小时`;
      row.getCell('stats').value = statsText;
    }

    // 生成文件
    const buffer = await workbook.xlsx.writeBuffer();

    const encodedFilename = encodeURIComponent(`排班表_${year}年${month}月.xlsx`);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodedFilename}`
      }
    });
  } catch (error) {
    console.error('导出排班表失败:', error);
    const errorMessage = error instanceof Error ? error.message : '导出排班表失败';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}