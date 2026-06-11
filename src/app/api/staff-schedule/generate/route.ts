import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 类型定义
interface StaffState {
  name: string;
  restDays: number;
  workDays: number;
  morningCount: number;
  eveningCount: number;
  noonCount: number;
  annualCount: number;
  leaveCount: number;
  lastShift: string | null;
  consecutiveMorning: number;
  consecutiveEvening: number;
  remainingRest: number;
  remainingAnnual: number;
}

interface DayNeeds {
  morning: number;
  evening: number;
  noon: number;
}

interface ScheduleEntry {
  day: number;
  staff_name: string;
  shift_type: string;
}

// 智能排班算法
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, staff_names, rest_days, annual_days } = body;

    if (!year || !month || !staff_names || staff_names.length < 3) {
      return NextResponse.json({ 
        error: '参数错误：需要年月和至少3个客服' 
      }, { status: 400 });
    }

    // 获取该月天数
    const daysInMonth = new Date(year, month, 0).getDate();
    
    // 初始化客服状态
    const staffState: StaffState[] = staff_names.map((name: string, index: number) => ({
      name,
      restDays: rest_days?.[index] || 4,
      workDays: daysInMonth - (rest_days?.[index] || 4),
      morningCount: 0,
      eveningCount: 0,
      noonCount: 0,
      annualCount: 0,
      leaveCount: 0,
      lastShift: null,
      consecutiveMorning: 0,
      consecutiveEvening: 0,
      remainingRest: rest_days?.[index] || 4,
      remainingAnnual: annual_days?.[index] || 5
    }));

    // 初始化排班结果
    const schedules: ScheduleEntry[] = [];

    // 第一阶段：确定每天的基本需求
    // 规则：每天至少1早班1晚班
    const dayNeeds: DayNeeds[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      dayNeeds.push({
        morning: 1,
        evening: 1,
        noon: 0
      });
      
      // 如果有三人且还有人力，可以安排一人中班
      const availableStaff = staffState.filter((s: StaffState) => s.remainingRest > 0 || s.workDays > 0);
      if (availableStaff.length >= 3) {
        dayNeeds[day - 1].noon = 1;
      }
    }

    // 第二阶段：智能分配排班
    for (let day = 1; day <= daysInMonth; day++) {
      const needs = dayNeeds[day - 1];
      
      // 分配早班
      for (let m = 0; m < needs.morning; m++) {
        const candidates = staffState.filter((s: StaffState) => 
          s.remainingRest < s.restDays && // 还没用完休息天数时，也可以工作
          s.morningCount < Math.ceil(daysInMonth / staff_names.length) && // 早班不过多
          // 规则1：晚班后第二天尽量不接早班
          (s.lastShift !== '晚班' || s.remainingRest >= s.restDays) &&
          schedules.filter((sc: ScheduleEntry) => sc.day === day && sc.staff_name === s.name).length === 0 // 当天还没排班
        );

        if (candidates.length === 0) {
          // 如果没有符合条件的，放宽条件
          const relaxedCandidates = staffState.filter((s: StaffState) => 
            schedules.filter((sc: ScheduleEntry) => sc.day === day && sc.staff_name === s.name).length === 0
          );
          if (relaxedCandidates.length > 0) {
            // 选择早班次数最少的
            const selected = relaxedCandidates.sort((a: StaffState, b: StaffState) => a.morningCount - b.morningCount)[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '早班' });
            selected.morningCount++;
            selected.lastShift = '早班';
            selected.consecutiveMorning++;
            selected.consecutiveEvening = 0;
          }
        } else {
          // 规则2：优先选择连续早班的客服
          const continuousCandidates = candidates.filter((s: StaffState) => s.consecutiveMorning > 0 && s.lastShift === '早班');
          if (continuousCandidates.length > 0) {
            const selected = continuousCandidates[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '早班' });
            selected.morningCount++;
            selected.lastShift = '早班';
            selected.consecutiveMorning++;
            selected.consecutiveEvening = 0;
          } else {
            // 选择早班次数最少的，开始新的连续早班
            const selected = candidates.sort((a: StaffState, b: StaffState) => a.morningCount - b.morningCount)[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '早班' });
            selected.morningCount++;
            selected.lastShift = '早班';
            selected.consecutiveMorning++;
            selected.consecutiveEvening = 0;
          }
        }
      }

      // 分配晚班
      for (let e = 0; e < needs.evening; e++) {
        const candidates = staffState.filter((s: StaffState) => 
          s.remainingRest < s.restDays &&
          s.eveningCount < Math.ceil(daysInMonth / staff_names.length) &&
          // 规则1：早班后可以接晚班（但尽量不连续）
          schedules.filter((sc: ScheduleEntry) => sc.day === day && sc.staff_name === s.name).length === 0
        );

        if (candidates.length === 0) {
          // 放宽条件
          const relaxedCandidates = staffState.filter((s: StaffState) => 
            schedules.filter((sc: ScheduleEntry) => sc.day === day && sc.staff_name === s.name).length === 0
          );
          if (relaxedCandidates.length > 0) {
            const selected = relaxedCandidates.sort((a: StaffState, b: StaffState) => a.eveningCount - b.eveningCount)[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '晚班' });
            selected.eveningCount++;
            selected.lastShift = '晚班';
            selected.consecutiveEvening++;
            selected.consecutiveMorning = 0;
          }
        } else {
          // 规则2：优先选择连续晚班的客服
          const continuousCandidates = candidates.filter((s: StaffState) => s.consecutiveEvening > 0 && s.lastShift === '晚班');
          if (continuousCandidates.length > 0) {
            const selected = continuousCandidates[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '晚班' });
            selected.eveningCount++;
            selected.lastShift = '晚班';
            selected.consecutiveEvening++;
            selected.consecutiveMorning = 0;
          } else {
            // 选择晚班次数最少的，开始新的连续晚班
            const selected = candidates.sort((a: StaffState, b: StaffState) => a.eveningCount - b.eveningCount)[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '晚班' });
            selected.eveningCount++;
            selected.lastShift = '晚班';
            selected.consecutiveEvening++;
            selected.consecutiveMorning = 0;
          }
        }
      }

      // 分配中班
      for (let n = 0; n < needs.noon; n++) {
        const candidates = staffState.filter((s: StaffState) => 
          s.remainingRest < s.restDays &&
          schedules.filter((sc: ScheduleEntry) => sc.day === day && sc.staff_name === s.name).length === 0
        );

        if (candidates.length > 0) {
          // 规则1：晚班后第二天优先中班（不接早班）
          const afterEveningCandidates = candidates.filter((s: StaffState) => s.lastShift === '晚班');
          if (afterEveningCandidates.length > 0) {
            const selected = afterEveningCandidates[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '中班' });
            selected.noonCount++;
            selected.lastShift = '中班';
            selected.consecutiveMorning = 0;
            selected.consecutiveEvening = 0;
          } else {
            const selected = candidates.sort((a: StaffState, b: StaffState) => a.noonCount - b.noonCount)[0];
            schedules.push({ day, staff_name: selected.name, shift_type: '中班' });
            selected.noonCount++;
            selected.lastShift = '中班';
            selected.consecutiveMorning = 0;
            selected.consecutiveEvening = 0;
          }
        }
      }
    }

    // 第三阶段：安排休息日
    // 每个客服按配置的休息天数安排休息
    for (const staff of staffState) {
      // 找出该客服已排班的天数
      const workDaysScheduled = schedules.filter((s: ScheduleEntry) => s.staff_name === staff.name).length;
      const restDaysNeeded = staff.restDays;
      const restDaysToSchedule = daysInMonth - workDaysScheduled - restDaysNeeded;
      
      // 如果需要更多休息日
      if (restDaysToSchedule > 0) {
        // 找出还没排班的天数
        const unassignedDays: number[] = [];
        for (let day = 1; day <= daysInMonth; day++) {
          if (schedules.filter((s: ScheduleEntry) => s.day === day && s.staff_name === staff.name).length === 0) {
            unassignedDays.push(day);
          }
        }
        
        // 安排休息（尽量分散）
        const restInterval = Math.ceil(unassignedDays.length / restDaysToSchedule);
        for (let i = 0; i < restDaysToSchedule && i * restInterval < unassignedDays.length; i++) {
          schedules.push({ day: unassignedDays[i * restInterval], staff_name: staff.name, shift_type: '休息' });
        }
      }
    }

    // 第四阶段：填充剩余空缺为休息
    for (let day = 1; day <= daysInMonth; day++) {
      for (const staff of staffState) {
        if (schedules.filter((s: ScheduleEntry) => s.day === day && s.staff_name === staff.name).length === 0) {
          schedules.push({ day, staff_name: staff.name, shift_type: '休息' });
        }
      }
    }

    // 保存到数据库
    // 先删除该月的旧排班
    await supabase
      .from('staff_schedule')
      .delete()
      .eq('year', year)
      .eq('month', month);

    // 批量插入新排班
    const insertData = schedules.map((s: ScheduleEntry) => ({
      year,
      month,
      day: s.day,
      staff_name: s.staff_name,
      shift_type: s.shift_type
    }));

    const { error } = await supabase
      .from('staff_schedule')
      .insert(insertData);

    if (error) {
      return NextResponse.json({ error: '保存排班失败' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: '排班生成成功',
      schedules: schedules,
      stats: staffState.map((s: StaffState) => ({
        name: s.name,
        morning: s.morningCount,
        evening: s.eveningCount,
        noon: s.noonCount,
        rest: daysInMonth - s.morningCount - s.eveningCount - s.noonCount
      }))
    });

  } catch (error) {
    console.error('生成排班失败:', error);
    return NextResponse.json({ 
      error: '生成排班失败',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}