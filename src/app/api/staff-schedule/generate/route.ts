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
  lastMonthEndRest: boolean; // 上月底是否休息
  lastMonthLastRestDay: number; // 上月最后休息日期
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

interface ConsecutiveRestPlan {
  days: number[];
  length: number;
}

// 检查某客服在某周是否有休息
function hasRestInWeek(restDays: number[], weekStart: number, weekEnd: number): boolean {
  return restDays.some(d => d >= weekStart && d <= weekEnd);
}

// 检查某客服是否有指定长度的连休
function hasConsecutiveRestOfLength(restDays: number[], minLength: number): boolean {
  const sorted = [...restDays].sort((a, b) => a - b);
  let consecutive = 1;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1] - sorted[i] === 1) {
      consecutive++;
      if (consecutive >= minLength) return true;
    } else {
      consecutive = 1;
    }
  }
  return false;
}

// 检查某天是否被其他客服占用为休息
function isDayOccupiedByOthers(day: number, staffName: string, allStaff: StaffState[]): boolean {
  return allStaff.filter(s => s.name !== staffName).some(s => s.restDaysList.includes(day));
}

// 计算连休计划
function calculateConsecutiveRestPlan(restDays: number, daysInMonth: number): ConsecutiveRestPlan[] {
  const plans: ConsecutiveRestPlan[] = [];
  
  if (restDays >= 7 && restDays <= 8) {
    // 月休7-8天：安排一次连休3天
    plans.push({ days: [], length: 3 });
    const remaining = restDays - 3;
    if (remaining >= 2) {
      plans.push({ days: [], length: 2 });
    }
  } else if (restDays >= 6 && restDays <= 7) {
    // 月休6-7天：安排2次连休2天
    plans.push({ days: [], length: 2 });
    plans.push({ days: [], length: 2 });
  } else if (restDays >= 6) {
    // 其他情况：安排一次连休2天
    plans.push({ days: [], length: 2 });
  }
  
  return plans;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, staff_names, rest_days, annual_days, preset_rests } = body;
    // preset_rests 格式: [{ staff_name: "程媛媛", days: [1, 2] }, ...]
    
    if (!year || !month || !staff_names || staff_names.length !== 3) {
      return NextResponse.json({ error: '参数不完整' }, { status: 400 });
    }

    // 处理预指定的休息安排
    const presetRestMap: Record<string, number[]> = {};
    if (preset_rests && Array.isArray(preset_rests)) {
      for (const preset of preset_rests) {
        if (preset.staff_name && Array.isArray(preset.days)) {
          presetRestMap[preset.staff_name] = preset.days;
        }
      }
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    const weeksCount = Math.ceil(daysInMonth / 7);

    // =====================
    // 查询上个月排班数据（跨月衔接）
    // =====================
    let prevMonth = month - 1;
    let prevYear = year;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = year - 1;
    }
    
    const prevDaysInMonth = new Date(prevYear, prevMonth, 0).getDate();
    
    // 查询上个月最后3天的排班数据
    const { data: prevScheduleData } = await supabase
      .from('staff_schedule')
      .select('*')
      .eq('year', prevYear)
      .eq('month', prevMonth)
      .gte('day', prevDaysInMonth - 2);

    // 分析每位客服上月底的休息情况
    const lastMonthRestInfo: Record<string, { hasRest: boolean; lastRestDay: number }> = {};
    
    for (const name of staff_names) {
      const staffPrevRest = prevScheduleData?.filter(
        (s: any) => s.staff_name === name && s.shift_type === '休息'
      ) || [];
      
      if (staffPrevRest.length > 0) {
        const lastRestDay = Math.max(...staffPrevRest.map((s: any) => s.day));
        lastMonthRestInfo[name] = { hasRest: true, lastRestDay };
      } else {
        lastMonthRestInfo[name] = { hasRest: false, lastRestDay: 0 };
      }
    }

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
      lastMonthEndRest: lastMonthRestInfo[name]?.hasRest || false,
      lastMonthLastRestDay: lastMonthRestInfo[name]?.lastRestDay || 0,
    }));

    // 每天的排班安排
    const daySchedules: DaySchedule[] = Array.from({ length: daysInMonth }, () => ({
      rest: [] as string[],
      annual: [] as string[],
      leave: [] as string[],
    }));

    // =====================
    // 第一步：处理预指定的休息安排
    // =====================
    
    // 先将预指定的休息安排到每天的排班中
    for (const [staffName, days] of Object.entries(presetRestMap)) {
      const staff = staffState.find(s => s.name === staffName);
      if (staff) {
        for (const day of days) {
          if (day >= 1 && day <= daysInMonth) {
            daySchedules[day - 1].rest.push(staffName);
            staff.restDaysList.push(day);
            staff.restCount++;
          }
        }
      }
    }

    // =====================
    // 第二步：智能分配剩余休息日（核心算法）
    // =====================

    // 计算每周的范围
    const weeks: { week: number; start: number; end: number }[] = [];
    for (let w = 1; w <= weeksCount; w++) {
      weeks.push({
        week: w,
        start: (w - 1) * 7 + 1,
        end: Math.min(w * 7, daysInMonth),
      });
    }

    // 确定本月前3天是否可用于休息（跨月衔接）
    const forbiddenDays: Record<string, number[]> = {};
    for (const staff of staffState) {
      forbiddenDays[staff.name] = [];
      if (staff.lastMonthEndRest) {
        // 上月底休息过，本月初前几天不安排休息
        // 如果上月最后一天休息，本月前3天不安排
        // 如果上月倒数第二天休息，本月前2天不安排
        // 如果上月倒数第三天休息，本月前1天不安排
        const gapDays = prevDaysInMonth - staff.lastMonthLastRestDay;
        const forbidCount = Math.max(1, 4 - gapDays);
        for (let d = 1; d <= forbidCount && d <= 3; d++) {
          forbiddenDays[staff.name].push(d);
        }
      }
    }

    // 对每个客服按轮换方式分配剩余休息日（减去已预指定的）
    for (let staffIndex = 0; staffIndex < staffState.length; staffIndex++) {
      const staff = staffState[staffIndex];
      const presetCount = presetRestMap[staff.name]?.length || 0;
      const targetRestDays = staff.restDays - presetCount; // 剩余需要分配的休息天数
      const forbidden = forbiddenDays[staff.name] || [];
      const alreadyRest = staff.restDaysList; // 已预指定的休息日期

      if (targetRestDays <= 0) continue; // 已预指定足够，无需再分配

      let assigned: number[] = [];
      let remaining = targetRestDays;

      // 计算连休计划
      const consecutivePlans = calculateConsecutiveRestPlan(targetRestDays, daysInMonth);
      
      // 先安排连休
      for (const plan of consecutivePlans) {
        if (remaining < plan.length) continue;
        
        let consecutiveAssigned = false;
        
        // 尝试在不同周安排连休
        for (const week of weeks) {
          if (consecutiveAssigned) break;
          
          // 在周末位置找连休机会
          const candidates: number[][] = [];
          
          // 周末位置（周的最后几天）
          for (let start = week.end - plan.length + 1; start <= week.end; start++) {
            if (start >= week.start && start + plan.length - 1 <= week.end && start + plan.length - 1 <= daysInMonth) {
              const days: number[] = [];
              for (let d = start; d < start + plan.length; d++) {
                days.push(d);
              }
              candidates.push(days);
            }
          }
          
          // 周起始位置
          for (let start = week.start; start <= week.start + plan.length - 1 && start + plan.length - 1 <= week.end; start++) {
            if (start + plan.length - 1 <= daysInMonth) {
              const days: number[] = [];
              for (let d = start; d < start + plan.length; d++) {
                days.push(d);
              }
              // 避免与已有计划重叠
              const hasOverlap = days.some(d => assigned.includes(d));
              if (!hasOverlap && !candidates.some(c => c.every(d => days.includes(d)))) {
                candidates.push(days);
              }
            }
          }
          
          for (const days of candidates) {
            const allFree = days.every(d => 
              !assigned.includes(d) && 
              !alreadyRest.includes(d) &&
              !forbidden.includes(d) &&
              !isDayOccupiedByOthers(d, staff.name, staffState)
            );
            
            if (allFree) {
              assigned.push(...days);
              remaining -= plan.length;
              consecutiveAssigned = true;
              break;
            }
          }
        }
      }

      // 为其他周分配单日休息（确保每周有休息）
      for (const week of weeks) {
        if (remaining <= 0) break;
        
        // 检查这周是否已经有休息日了（包含预指定的）
        const allAssigned = [...assigned, ...alreadyRest];
        if (hasRestInWeek(allAssigned, week.start, week.end)) continue;

        // 在这周找一个未被占用的休息日
        const candidates = [
          Math.floor((week.start + week.end) / 2),
          week.start,
          week.end,
          week.start + 1,
          week.end - 1,
        ].filter(d => d >= week.start && d <= week.end && d <= daysInMonth && !forbidden.includes(d) && !alreadyRest.includes(d));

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
        let assignedInLoop = false;
        for (let day = 1; day <= daysInMonth; day++) {
          if (!assigned.includes(day) && !alreadyRest.includes(day) && !forbidden.includes(day) && !isDayOccupiedByOthers(day, staff.name, staffState) && remaining > 0) {
            assigned.push(day);
            remaining--;
            assignedInLoop = true;
          }
        }
        if (!assignedInLoop && remaining > 0) {
          // 如果还有剩余，强制分配（忽略其他人的占用，但不违反禁令）
          for (let day = 1; day <= daysInMonth; day++) {
            if (!assigned.includes(day) && !alreadyRest.includes(day) && !forbidden.includes(day) && remaining > 0) {
              assigned.push(day);
              remaining--;
              break;
            }
          }
        }
      }

      // 合并预指定和自动分配的休息列表
      staff.restDaysList = [...alreadyRest, ...assigned].sort((a, b) => a - b);
    }

    // 标记休息日到日程表（仅标记自动分配的，预指定的已标记）
    for (const staff of staffState) {
      const presetDays = presetRestMap[staff.name] || [];
      for (const restDay of staff.restDaysList) {
        if (!presetDays.includes(restDay)) { // 只标记未预指定的
          daySchedules[restDay - 1].rest.push(staff.name);
        }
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
    
    const validationResults = staffState.map(s => {
      // 统计连休次数
      const sorted = [...s.restDaysList].sort((a, b) => a - b);
      let consecutive2Count = 0;
      let consecutive3Count = 0;
      let consecutive = 1;
      
      for (let i = 0; i < sorted.length - 1; i++) {
        if (sorted[i + 1] - sorted[i] === 1) {
          consecutive++;
        } else {
          if (consecutive >= 3) consecutive3Count++;
          else if (consecutive >= 2) consecutive2Count++;
          consecutive = 1;
        }
      }
      // 处理最后一组
      if (consecutive >= 3) consecutive3Count++;
      else if (consecutive >= 2) consecutive2Count++;

      return {
        name: s.name,
        restDaysList: s.restDaysList,
        weeksWithRest: weeks.filter(w => hasRestInWeek(s.restDaysList, w.start, w.end)).length,
        consecutive2Count,
        consecutive3Count,
        targetRestDays: s.restDays,
        actualRestDays: s.restDaysList.length,
        lastMonthEndRest: s.lastMonthEndRest,
        forbiddenDays: forbiddenDays[s.name],
      };
    });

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
          lastMonthEndRest: s.lastMonthEndRest,
        })),
        validation: validationResults,
      },
    });
  } catch (error) {
    console.error('生成排班失败:', error);
    return NextResponse.json({ error: '生成排班失败' }, { status: 500 });
  }
}