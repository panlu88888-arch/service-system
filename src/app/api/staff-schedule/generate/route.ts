import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 类型定义
interface StaffConfig {
  name: string;
  restDays: number;
  annualDays: number;
}

interface StaffState {
  name: string;
  restDays: number;
  annualDays: number;
  morningCount: number;
  noonCount: number;
  eveningCount: number;
  restCount: number;
  annualCount: number;
  leaveCount: number;
  lastShift: string;
  consecutiveMorning: number;
  consecutiveEvening: number;
}

interface ScheduleEntry {
  day: number;
  staff_name: string;
  shift_type: string;
}

interface DaySchedule {
  morning?: string;
  noon?: string;
  evening?: string;
  rest: string[];
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, staff_names, rest_days, annual_days } = body;

    if (!year || !month || !staff_names || staff_names.length !== 3) {
      return NextResponse.json({ error: '参数不完整，需要年份、月份和3个客服名字' }, { status: 400 });
    }

    // 获取当月天数
    const daysInMonth = new Date(year, month, 0).getDate();

    // 初始化客服状态
    const staffState: StaffState[] = staff_names.map((name: string, index: number) => ({
      name,
      restDays: rest_days?.[index] || 4,
      annualDays: annual_days?.[index] || 5,
      morningCount: 0,
      noonCount: 0,
      eveningCount: 0,
      restCount: 0,
      annualCount: 0,
      leaveCount: 0,
      lastShift: '',
      consecutiveMorning: 0,
      consecutiveEvening: 0,
    }));

    // 每天的排班安排
    const daySchedules: DaySchedule[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      daySchedules.push({ rest: [] });
    }

    // 每个客服需要休息的天数（本月）
    const restDaysPerStaff = staffState.map((s: StaffState) => s.restDays);
    const totalRestDays = restDaysPerStaff.reduce((a: number, b: number) => a + b, 0);
    
    // 平均每天休息人数（有些天2人上班，有些天3人上班）
    const avgRestPerDay = totalRestDays / daysInMonth;

    // 排班算法
    // 规则：每天必须1早+1晚，可选1中班（三人上班时）
    // 规则：晚班后第二天尽量不接早班
    // 规则：尽量连续上同一种班

    // 第一步：确定每天几人上班（2人或3人）
    // 目标是让总休息天数接近配置的休息天数
    const workDaysConfig: number[] = []; // 每天上班人数
    let remainingRestDays = totalRestDays;
    
    for (let day = 1; day <= daysInMonth; day++) {
      // 按平均分配，有些天2人上班（1人休息），有些天3人上班（0人休息）
      const avgRestToday = remainingRestDays / (daysInMonth - day + 1);
      
      if (avgRestToday >= 0.5) {
        // 这天需要有人休息（2人上班）
        workDaysConfig.push(2);
        remainingRestDays -= 1;
      } else {
        // 这天3人上班（无人休息）
        workDaysConfig.push(3);
        remainingRestDays -= 0;
      }
    }

    // 第二步：按顺序排班
    for (let day = 1; day <= daysInMonth; day++) {
      const workersCount = workDaysConfig[day - 1];
      const schedule = daySchedules[day - 1];
      
      // 获取昨天晚班的人（今天不能安排早班）
      const yesterdayEvening = day > 1 ? daySchedules[day - 2].evening : null;
      
      // 获取可用的客服（按优先级排序）
      const availableStaff = staffState
        .filter((s: StaffState) => !schedule.rest.includes(s.name))
        .sort((a: StaffState, b: StaffState) => {
          // 优先平衡班次
          const aTotal = a.morningCount + a.noonCount + a.eveningCount;
          const bTotal = b.morningCount + b.noonCount + b.eveningCount;
          return aTotal - bTotal;
        });

      // 1. 安排早班（必须）
      // 排除昨天晚班的人
      const morningCandidates = availableStaff.filter((s: StaffState) => s.name !== yesterdayEvening);
      
      // 优先安排连续早班的人或早班最少的人
      let morningStaff: StaffState | null = null;
      if (morningCandidates.length > 0) {
        // 优先选择正在连续上早班的人
        const consecutiveMorningStaff = morningCandidates.filter((s: StaffState) => s.consecutiveMorning > 0 && s.consecutiveMorning < 5);
        if (consecutiveMorningStaff.length > 0) {
          morningStaff = consecutiveMorningStaff.sort((a: StaffState, b: StaffState) => b.consecutiveMorning - a.consecutiveMorning)[0];
        } else {
          // 选择早班最少的人
          morningStaff = morningCandidates.sort((a: StaffState, b: StaffState) => a.morningCount - b.morningCount)[0];
        }
      } else {
        // 如果昨天晚班的人是唯一选择，安排他（不推荐但必须）
        morningStaff = availableStaff.sort((a: StaffState, b: StaffState) => a.morningCount - b.morningCount)[0];
      }

      if (morningStaff) {
        schedule.morning = morningStaff.name;
        morningStaff.morningCount++;
        morningStaff.lastShift = '早班';
        morningStaff.consecutiveMorning++;
        morningStaff.consecutiveEvening = 0;
      }

      // 2. 安排晚班（必须）
      const eveningCandidates = availableStaff.filter((s: StaffState) => s.name !== schedule.morning);
      
      // 优先安排连续晚班的人或晚班最少的人
      let eveningStaff: StaffState | null = null;
      if (eveningCandidates.length > 0) {
        const consecutiveEveningStaff = eveningCandidates.filter((s: StaffState) => s.consecutiveEvening > 0 && s.consecutiveEvening < 5);
        if (consecutiveEveningStaff.length > 0) {
          eveningStaff = consecutiveEveningStaff.sort((a: StaffState, b: StaffState) => b.consecutiveEvening - a.consecutiveEvening)[0];
        } else {
          eveningStaff = eveningCandidates.sort((a: StaffState, b: StaffState) => a.eveningCount - b.eveningCount)[0];
        }
      }

      if (eveningStaff) {
        schedule.evening = eveningStaff.name;
        eveningStaff.eveningCount++;
        eveningStaff.lastShift = '晚班';
        eveningStaff.consecutiveEvening++;
        eveningStaff.consecutiveMorning = 0;
      }

      // 3. 安排中班（如果是3人上班）
      if (workersCount === 3) {
        const noonCandidates = availableStaff.filter((s: StaffState) => 
          s.name !== schedule.morning && s.name !== schedule.evening
        );
        
        if (noonCandidates.length > 0) {
          const noonStaff = noonCandidates.sort((a: StaffState, b: StaffState) => a.noonCount - b.noonCount)[0];
          schedule.noon = noonStaff.name;
          noonStaff.noonCount++;
          noonStaff.lastShift = '中班';
          noonStaff.consecutiveMorning = 0;
          noonStaff.consecutiveEvening = 0;
        }
      }

      // 4. 安排休息的人
      for (const staff of staffState) {
        if (staff.name !== schedule.morning && 
            staff.name !== schedule.evening && 
            staff.name !== schedule.noon) {
          schedule.rest.push(staff.name);
          staff.restCount++;
          staff.lastShift = '休息';
          staff.consecutiveMorning = 0;
          staff.consecutiveEvening = 0;
        }
      }
    }

    // 第三步：调整休息天数
    // 如果某客服休息天数超过配置，调整为上班
    // 如果某客服休息天数少于配置，调整某天的中班为休息（需要另一人顶替）
    
    for (const staff of staffState) {
      while (staff.restCount > staff.restDays) {
        // 需要减少休息天数，找一个休息日改为上班
        for (let day = 1; day <= daysInMonth; day++) {
          const schedule = daySchedules[day - 1];
          if (schedule.rest.includes(staff.name)) {
            // 这天这个人休息，改为中班
            schedule.noon = staff.name;
            schedule.rest = schedule.rest.filter((n: string) => n !== staff.name);
            staff.restCount--;
            staff.noonCount++;
            
            // 原来中班的人改为休息
            for (const s of staffState) {
              if (s.name === schedule.noon && s.name !== staff.name) {
                schedule.rest.push(s.name);
                s.restCount++;
                s.noonCount--;
                break;
              }
            }
            break;
          }
        }
      }
      
      while (staff.restCount < staff.restDays) {
        // 需要增加休息天数，找一个上班日改为休息
        for (let day = 1; day <= daysInMonth; day++) {
          const schedule = daySchedules[day - 1];
          if (schedule.noon === staff.name) {
            // 这天这个人上中班，改为休息
            schedule.rest.push(staff.name);
            schedule.noon = undefined;
            staff.restCount++;
            staff.noonCount--;
            break;
          }
        }
      }
    }

    // 第四步：转换为数据库格式
    const schedules: ScheduleEntry[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const schedule = daySchedules[day - 1];
      if (schedule.morning) {
        schedules.push({ day, staff_name: schedule.morning, shift_type: '早班' });
      }
      if (schedule.noon) {
        schedules.push({ day, staff_name: schedule.noon, shift_type: '中班' });
      }
      if (schedule.evening) {
        schedules.push({ day, staff_name: schedule.evening, shift_type: '晚班' });
      }
      for (const restName of schedule.rest) {
        schedules.push({ day, staff_name: restName, shift_type: '休息' });
      }
    }

    // 第五步：清空旧数据并插入新数据
    // 先删除当月已有排班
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
      shift_type: s.shift_type,
    }));

    const { error: insertError } = await supabase
      .from('staff_schedule')
      .insert(insertData);

    if (insertError) {
      console.error('插入排班数据失败:', insertError);
      return NextResponse.json({ error: '插入排班数据失败' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: '排班生成成功',
      data: {
        year,
        month,
        schedules,
        summary: staffState.map((s: StaffState) => ({
          name: s.name,
          morning: s.morningCount,
          noon: s.noonCount,
          evening: s.eveningCount,
          rest: s.restCount,
        })),
      },
    });
  } catch (error) {
    console.error('生成排班失败:', error);
    return NextResponse.json({ error: '生成排班失败' }, { status: 500 });
  }
}