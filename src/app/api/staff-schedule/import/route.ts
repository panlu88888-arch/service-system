import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';
import ExcelJS from 'exceljs';

// 导入排班表
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const year = parseInt(formData.get('year') as string);
    const month = parseInt(formData.get('month') as string);

    if (!file) {
      return NextResponse.json({ error: '未上传文件' }, { status: 400 });
    }

    if (!year || !month) {
      return NextResponse.json({ error: '缺少年月参数' }, { status: 400 });
    }

    // 读取Excel文件
    const arrayBuffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return NextResponse.json({ error: 'Excel文件无数据' }, { status: 400 });
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    const validShiftTypes = ['早班', '中班', '晚班', '休息', '年假', '请假'];
    const schedules: Array<{ day: number; staff_name: string; shift_type: string }> = [];

    // 解析数据（跳过表头行）
    worksheet.eachRow((row, rowNum) => {
      if (rowNum <= 1) return; // 跳过表头

      const staffName = row.getCell(1).value?.toString().trim();
      if (!staffName) return;

      // 遍历每一天的班次（从第2列开始）
      for (let day = 1; day <= daysInMonth; day++) {
        const cell = row.getCell(day + 1);
        const shiftType = cell.value?.toString().trim() || '';
        
        if (validShiftTypes.includes(shiftType)) {
          schedules.push({
            day,
            staff_name: staffName,
            shift_type: shiftType
          });
        }
      }
    });

    if (schedules.length === 0) {
      return NextResponse.json({ error: '未解析到有效排班数据' }, { status: 400 });
    }

    // 先删除旧数据
    await supabase
      .from('staff_schedule')
      .delete()
      .eq('year', year)
      .eq('month', month);

    // 批量插入新数据
    const { error: insertError } = await supabase
      .from('staff_schedule')
      .insert(schedules.map(s => ({
        ...s,
        year,
        month,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })));

    if (insertError) {
      console.error('插入排班数据失败:', insertError);
      return NextResponse.json({ error: '导入排班数据失败' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: '排班表导入成功',
      count: schedules.length
    });
  } catch (error) {
    console.error('导入排班表失败:', error);
    return NextResponse.json({ error: '导入排班表失败' }, { status: 500 });
  }
}