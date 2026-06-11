import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 类型定义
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
  restDaysList: number[];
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
  annual: string[];
  leave: string[];
}

// 检查某客服在某周是否有休息
function hasRestInWeek(restDays: number[], weekStart: number, weekEnd: number): boolean {
  return restDays.some(d => d >= weekStart && d <= weekEnd);
}

// 检查某客服是否有连休2天
function hasConsecutiveRest(restDays: number[]): boolean {
  const sorted = [...restDays].sort((a, b) => a - b);
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1] - sorted[i] === 1) {
      return true;
    }
  }
  return false;
}

// 检查某天是否被其他客服占用为休息
function isDayOccupiedByOthers(day: number, staffName: string, allStaff: StaffState[]): boolean {
  return allStaff.filter(s => s.name !== staffName).some(s => s.restDaysList.includes(day));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, staff_names, rest_days, annual_days } = body;

    if (!year || !month || !staff_names || staff_names.length !== 3) {
      return NextResponse.json({ error: '参数不完整' }, { status: 400 });
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    const weeksCount = Math.ceil(daysInMonth / 7);

    // 初始化客服状态
    const staffState: StaffState[] = staff_names.map((name: string, index: number) => ({
      name,
      restDays: rest_days?.[index] ?? 4,
      annualDays: annual_days?.[index] ?? 5,
      morningCount: 0,
      noonCount: 0,
      eveningCount: 0,
      restCount: 0,
      annualCount: 0,
      leaveCount: 0,
      lastShift: '',
      consecutiveMorning: 0,
      consecutiveEvening: 0,
      restDaysList: [],
    }));

    // 每天的排班安排
    const daySchedules: DaySchedule[] = Array.from({ length: daysInMonth }, () => ({
      rest: [] as string[],
      annual: [] as string[],
      leave: [] as string[],
    }));

    // =====================
    // 第一步：智能分配休息日（核心算法）
    // =====================
    
    // 新策略：轮换分配休息日，确保：
    // 1. 每周都有休息（每人）
    // 2. 月休>=6天时有连休2天
    // 3. 每天最多1人休息

    // 先计算每周的范围
    const weeks: { week: number; start: number; end: number }[] = [];
    for (let w = 1; w <= weeksCount; w++) {
      weeks.push({
        week: w,
        start: (w - 1) * 7 + 1,
        end: Math.min(w * 7, daysInMonth),
      });
    }

    // 对每个客服按轮换方式分配休息日
    for (let staffIndex = 0; staffIndex < staffState.length; staffIndex++) {
      const staff = staffState[staffIndex];
      const targetRestDays = staff.restDays;
      const needConsecutive = targetRestDays >= 6;

      let assigned: number[] = [];
      let remaining = targetRestDays;

      // 策略：
      // 1. 如果需要连休（月休>=6），优先在某周的周末安排连休2天
      // 2. 然后为其他周安排单日休息

      if (needConsecutive && remaining >= 2) {
        // 优先找一周安排连休（周末：周六周日对应月末两天）
        // 选择第1周或第2周安排连休，确保其他周也有休息
        
        // 找一个可用连休位置（连续两天都没被其他人占用）
        let consecutiveAssigned = false;
        
        for (const week of weeks) {
          if (consecutiveAssigned || remaining < 2) break;
          
          // 在周末位置找连休机会（周的最后两天）
          const day1 = week.end - 1;
          const day2 = week.end;
          
          if (day1 >= week.start && day2 <= week.end && day2 <= daysInMonth) {
            const day1Free = !isDayOccupiedByOthers(day1, staff.name, staffState);
            const day2Free = !isDayOccupiedByOthers(day2, staff.name, staffState);
            
            if (day1Free && day2Free && !assigned.includes(day1) && !assigned.includes(day2)) {
              assigned.push(day1, day2);
              remaining -= 2;
              consecutiveAssigned = true;
            }
          }
        }

        // 如果周末位置没找到，尝试周的起始两天
        if (!consecutiveAssigned) {
          for (const week of weeks) {
            if (consecutiveAssigned || remaining < 2) break;
            
            const day1 = week.start;
            const day2 = week.start + 1;
            
            if (day2 <= week.end && day2 <= daysInMonth) {
              const day1Free = !isDayOccupiedByOthers(day1, staff.name, staffState);
              const day2Free = !isDayOccupiedByOthers(day2, staff.name, staffState);
              
              if (day1Free && day2Free && !assigned.includes(day1) && !assigned.includes(day2)) {
                assigned.push(day1, day2);
                remaining -= 2;
                consecutiveAssigned = true;
              }
            }
          }
        }
      }

      // 为其他周分配单日休息（确保每周有休息）
      for (const week of weeks) {
        if (remaining <= 0) break;
        
        // 检查这周是否已经有休息日了
        if (hasRestInWeek(assigned, week.start, week.end)) continue;

        // 在这周找一个未被占用的休息日
        // 优先选择周中间的日子（避开周末便于其他人连休）
        const candidates = [
          Math.floor((week.start + week.end) / 2),
          week.start,
          week.end,
          week.start + 1,
          week.end - 1,
        ].filter(d => d >= week.start && d <= week.end && d <= daysInMonth);

        for (const day of candidates) {
          if (!assigned.includes(day) && !isDayOccupiedByOthers(day, staff.name, staffState) && remaining > 0) {
            assigned.push(day);
            remaining--;
            break;
          }
        }
      }

      // 分配剩余休息日（分散到未被占用的日子）
      while (remaining > 0) {
        for (let day = 1; day <= daysInMonth; day++) {
          if (!assigned.includes(day) && !isDayOccupiedByOthers(day, staff.name, staffState) && remaining > 0) {
            assigned.push(day);
            remaining--;
          }
        }
        if (remaining > 0) {
          // 如果还有剩余，强制分配（即使与其他人重叠）
          for (let day = 1; day <= daysInMonth; day++) {
            if (!assigned.includes(day) && remaining > 0) {
              assigned.push(day);
              remaining--;
              break;
            }
          }
        }
      }

      staff.restDaysList = assigned.sort((a, b) => a - b);
    }

    // 标记休息日到日程表
    for (const staff of staffState) {
      for (const restDay of staff.restDaysList) {
        daySchedules[restDay - 1].rest.push(staff.name);
        staff.restCount++;
      }
    }

    // =====================
    // 第二步：填充早班和晚班（每天必须）
    // =====================
    
    for (let day = 1; day <= daysInMonth; day++) {
      const schedule = daySchedules[day - 1];
      const yesterdayEvening = day > 1 ? daySchedules[day - 2].evening : null;

      // 可上班的客服（排除休息）
      const available = staffState.filter(s =>
        !schedule.rest.includes(s.name) &&
        !schedule.annual.includes(s.name) &&
        !schedule.leave.includes(s.name)
      );

      // 1. 安排早班
      const morningCandidates = available.filter(s => s.name !== yesterdayEvening);
      
      let morningStaff: StaffState | undefined;
      const consecutiveMorningStaff = morningCandidates.filter(s => s.consecutiveMorning > 0 && s.consecutiveMorning < 5);
      
      if (consecutiveMorningStaff.length > 0) {
        morningStaff = consecutiveMorningStaff.sort((a, b) => b.consecutiveMorning - a.consecutiveMorning)[0];
      } else if (morningCandidates.length > 0) {
        morningStaff = morningCandidates.sort((a, b) => a.morningCount - b.morningCount)[0];
      } else if (available.length > 0) {
        morningStaff = available.sort((a, b) => a.morningCount - b.morningCount)[0];
      }

      if (morningStaff) {
        schedule.morning = morningStaff.name;
        morningStaff.morningCount++;
        morningStaff.lastShift = '早班';
        morningStaff.consecutiveMorning++;
        morningStaff.consecutiveEvening = 0;
      }

      // 2. 安排晚班
      const eveningCandidates = available.filter(s => s.name !== schedule.morning);
      
      let eveningStaff: StaffState | undefined;
      const consecutiveEveningStaff = eveningCandidates.filter(s => s.consecutiveEvening > 0 && s.consecutiveEvening < 5);
      
      if (consecutiveEveningStaff.length > 0) {
        eveningStaff = consecutiveEveningStaff.sort((a, b) => b.consecutiveEvening - a.consecutiveEvening)[0];
      } else if (eveningCandidates.length > 0) {
        eveningStaff = eveningCandidates.sort((a, b) => a.eveningCount - b.eveningCount)[0];
      }

      if (eveningStaff) {
        schedule.evening = eveningStaff.name;
        eveningStaff.eveningCount++;
        eveningStaff.lastShift = '晚班';
        eveningStaff.consecutiveEvening++;
        eveningStaff.consecutiveMorning = 0;
      }

      // 3. 安排中班（如果有第三人）
      const noonCandidates = available.filter(s => s.name !== schedule.morning && s.name !== schedule.evening);
      
      if (noonCandidates.length > 0) {
        const noonStaff = noonCandidates.sort((a, b) => a.noonCount - b.noonCount)[0];
        schedule.noon = noonStaff.name;
        noonStaff.noonCount++;
        noonStaff.lastShift = '中班';
        noonStaff.consecutiveMorning = 0;
        noonStaff.consecutiveEvening = 0;
      }
    }

    // =====================
    // 第三步：验证规则
    // =====================
    
    const validationResults = staffState.map(s => ({
      name: s.name,
      restDaysList: s.restDaysList,
      weeksWithRest: weeks.filter(w => hasRestInWeek(s.restDaysList, w.start, w.end)).length,
      hasConsecutiveRest: hasConsecutiveRest(s.restDaysList),
      targetRestDays: s.restDays,
      actualRestDays: s.restDaysList.length,
    }));

    // =====================
    // 第四步：转换为数据库格式并保存
    // =====================
    
    const schedules: ScheduleEntry[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const schedule = daySchedules[day - 1];
      if (schedule.morning) schedules.push({ day, staff_name: schedule.morning, shift_type: '早班' });
      if (schedule.noon) schedules.push({ day, staff_name: schedule.noon, shift_type: '中班' });
      if (schedule.evening) schedules.push({ day, staff_name: schedule.evening, shift_type: '晚班' });
      for (const name of schedule.rest) schedules.push({ day, staff_name: name, shift_type: '休息' });
      for (const name of schedule.annual) schedules.push({ day, staff_name: name, shift_type: '年假' });
      for (const name of schedule.leave) schedules.push({ day, staff_name: name, shift_type: '请假' });
    }

    await supabase.from('staff_schedule').delete().eq('year', year).eq('month', month);

    const { error } = await supabase.from('staff_schedule').insert(
      schedules.map(s => ({ year, month, day: s.day, staff_name: s.staff_name, shift_type: s.shift_type }))
    );

    if (error) {
      console.error('插入失败:', error);
      return NextResponse.json({ error: '插入排班数据失败' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: '排班生成成功',
      data: {
        year,
        month,
        schedules,
        summary: staffState.map(s => ({
          name: s.name,
          morning: s.morningCount,
          noon: s.noonCount,
          evening: s.eveningCount,
          rest: s.restCount,
          restDaysList: s.restDaysList,
        })),
        validation: validationResults,
      },
    });
  } catch (error) {
    console.error('生成排班失败:', error);
    return NextResponse.json({ error: '生成排班失败' }, { status: 500 });
  }
}