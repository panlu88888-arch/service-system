'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Save, RefreshCw } from 'lucide-react';

const STAFF_NAMES = ['客服A', '客服B', '客服C'];
const SHIFT_TYPES = ['早班', '中班', '晚班', '休息'];

const SHIFT_TIMES: Record<string, string> = {
  '早班': '8:00-16:00',
  '中班': '12:00-20:00',
  '晚班': '15:30-24:00',
  '休息': '休息'
};

const SHIFT_COLORS: Record<string, string> = {
  '早班': 'bg-yellow-100 text-yellow-800 border-yellow-300',
  '中班': 'bg-blue-100 text-blue-800 border-blue-300',
  '晚班': 'bg-purple-100 text-purple-800 border-purple-300',
  '休息': 'bg-gray-100 text-gray-500 border-gray-300'
};

interface ScheduleItem {
  day: number;
  staff_name: string;
  shift_type: string;
}

interface StaffConfig {
  staff_name: string;
  rest_days_per_month: number;
}

interface DaySchedule {
  day: number;
  schedules: Record<string, string>;
}

export default function StaffSchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [monthSchedules, setMonthSchedules] = useState<DaySchedule[]>([]);
  const [staffConfig, setStaffConfig] = useState<StaffConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;
  const daysInMonth = new Date(year, month, 0).getDate();

  // 加载排班数据
  const loadScheduleData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/staff-schedule?year=${year}&month=${month}`);
      const data = await response.json();

      // 处理客服配置
      if (data.staffConfig && data.staffConfig.length > 0) {
        setStaffConfig(data.staffConfig);
      } else {
        // 默认配置
        setStaffConfig(STAFF_NAMES.map(name => ({
          staff_name: name,
          rest_days_per_month: 4
        })));
      }

      // 处理排班数据
      const schedules: DaySchedule[] = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const daySchedule: DaySchedule = {
          day,
          schedules: {}
        };
        
        STAFF_NAMES.forEach(name => {
          const existing = data.schedule?.find(
            (s: ScheduleItem) => s.day === day && s.staff_name === name
          );
          daySchedule.schedules[name] = existing?.shift_type || '休息';
        });
        
        schedules.push(daySchedule);
      }
      
      setMonthSchedules(schedules);
    } catch (error) {
      console.error('加载排班数据失败:', error);
      toast.error('加载排班数据失败');
    }
    setLoading(false);
  }, [year, month, daysInMonth]);

  useEffect(() => {
    loadScheduleData();
  }, [loadScheduleData]);

  // 更新班次
  const updateShift = (day: number, staffName: string, shiftType: string) => {
    setMonthSchedules(prev => prev.map(d => {
      if (d.day === day) {
        return {
          ...d,
          schedules: { ...d.schedules, [staffName]: shiftType }
        };
      }
      return d;
    }));
  };

  // 更新休息天数配置
  const updateRestDays = async (staffName: string, restDays: number) => {
    try {
      const response = await fetch('/api/staff-schedule/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_name: staffName,
          rest_days_per_month: restDays
        })
      });
      
      if (response.ok) {
        setStaffConfig(prev => prev.map(c => 
          c.staff_name === staffName ? { ...c, rest_days_per_month: restDays } : c
        ));
        toast.success('休息天数配置已更新');
      }
    } catch (error) {
      toast.error('更新配置失败');
    }
  };

  // 计算某人的休息天数
  const calculateRestDays = (staffName: string): number => {
    return monthSchedules.filter(d => d.schedules[staffName] === '休息').length;
  };

  // 验证排班规则
  const validateSchedule = (): boolean => {
    for (const daySchedule of monthSchedules) {
      const shifts = Object.values(daySchedule.schedules);
      const hasEarly = shifts.includes('早班');
      const hasLate = shifts.includes('晚班');
      
      if (!hasEarly || !hasLate) {
        toast.error(`${daySchedule.day}号缺少早班或晚班，每天至少需要一个人早班一个人晚班`);
        return false;
      }
    }
    return true;
  };

  // 保存排班
  const saveSchedule = async () => {
    if (!validateSchedule()) return;
    
    setSaving(true);
    try {
      const schedules: ScheduleItem[] = [];
      monthSchedules.forEach(daySchedule => {
        STAFF_NAMES.forEach(name => {
          schedules.push({
            day: daySchedule.day,
            staff_name: name,
            shift_type: daySchedule.schedules[name]
          });
        });
      });

      const response = await fetch('/api/staff-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, month, schedules })
      });

      if (response.ok) {
        toast.success('排班保存成功');
      } else {
        toast.error('保存失败');
      }
    } catch (error) {
      toast.error('保存失败');
    }
    setSaving(false);
  };

  // 自动排班
  const autoSchedule = () => {
    const newSchedules: DaySchedule[] = [];
    
    for (let day = 1; day <= daysInMonth; day++) {
      const daySchedule: DaySchedule = {
        day,
        schedules: {}
      };
      
      // 获取每个客服的配置休息天数
      const restDaysConfig = staffConfig.find(c => c.staff_name)?.rest_days_per_month || 4;
      
      // 简单的轮换算法：确保每天至少一个早班一个晚班
      const dayOfWeek = new Date(year, month - 1, day).getDay();
      
      // 基于日期轮换分配
      const rotation = (day - 1) % 3;
      
      STAFF_NAMES.forEach((name, idx) => {
        const staffIdx = (idx + rotation) % 3;
        
        if (staffIdx === 0) {
          daySchedule.schedules[name] = '早班';
        } else if (staffIdx === 1) {
          daySchedule.schedules[name] = '晚班';
        } else {
          // 第三个人随机分配中班或休息
          daySchedule.schedules[name] = day % 7 === 0 ? '休息' : '中班';
        }
      });
      
      newSchedules.push(daySchedule);
    }
    
    setMonthSchedules(newSchedules);
    toast.success('自动排班完成，请检查并保存');
  };

  // 切换月份
  const changeMonth = (delta: number) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + delta);
      return newDate;
    });
  };

  // 获取星期名称
  const getWeekdayName = (day: number): string => {
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return weekdays[new Date(year, month - 1, day).getDay()];
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">客服排班管理</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadScheduleData} disabled={loading}>
            <RefreshCw className="w-4 h-4 mr-2" />
            刷新
          </Button>
          <Button variant="outline" onClick={autoSchedule}>
            自动排班
          </Button>
          <Button onClick={saveSchedule} disabled={saving}>
            <Save className="w-4 h-4 mr-2" />
            保存排班
          </Button>
        </div>
      </div>

      {/* 班次说明 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">班次时间说明</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 flex-wrap">
            {SHIFT_TYPES.filter(s => s !== '休息').map(shift => (
              <Badge key={shift} variant="outline" className={SHIFT_COLORS[shift]}>
                {shift}: {SHIFT_TIMES[shift]}
              </Badge>
            ))}
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            规则：每天至少需要一个人早班、一个人晚班
          </p>
        </CardContent>
      </Card>

      {/* 客服休息天数配置 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">客服休息天数配置（每月）</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-6 flex-wrap">
            {staffConfig.map(config => (
              <div key={config.staff_name} className="flex items-center gap-2">
                <span className="font-medium">{config.staff_name}</span>
                <Select
                  value={config.rest_days_per_month.toString()}
                  onValueChange={(value) => updateRestDays(config.staff_name, parseInt(value))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(d => (
                      <SelectItem key={d} value={d.toString()}>
                        {d}天
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">
                  （本月已休: {calculateRestDays(config.staff_name)}天）
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 月份导航 */}
      <div className="flex items-center justify-center gap-4">
        <Button variant="ghost" onClick={() => changeMonth(-1)}>
          <ChevronLeft className="w-4 h-4" />
          上月
        </Button>
        <span className="text-xl font-semibold">
          {year}年 {month}月
        </span>
        <Button variant="ghost" onClick={() => changeMonth(1)}>
          下月
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* 排班表 */}
      <Card>
        <CardContent className="p-4">
          {loading ? (
            <div className="text-center py-8">加载中...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border p-2 text-center font-medium">日期</th>
                    <th className="border p-2 text-center font-medium">星期</th>
                    {STAFF_NAMES.map(name => (
                      <th key={name} className="border p-2 text-center font-medium">{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthSchedules.map(daySchedule => {
                    const isWeekend = ['周六', '周日'].includes(getWeekdayName(daySchedule.day));
                    return (
                      <tr key={daySchedule.day} className={isWeekend ? 'bg-gray-50' : ''}>
                        <td className="border p-2 text-center font-medium">
                          {daySchedule.day}
                        </td>
                        <td className="border p-2 text-center text-sm">
                          {getWeekdayName(daySchedule.day)}
                        </td>
                        {STAFF_NAMES.map(name => (
                          <td key={name} className="border p-2 text-center">
                            <Select
                              value={daySchedule.schedules[name]}
                              onValueChange={(value) => updateShift(daySchedule.day, name, value)}
                            >
                              <SelectTrigger className="w-full h-8">
                                <SelectValue>
                                  <Badge variant="outline" className={SHIFT_COLORS[daySchedule.schedules[name]]}>
                                    {daySchedule.schedules[name]}
                                  </Badge>
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {SHIFT_TYPES.map(shift => (
                                  <SelectItem key={shift} value={shift}>
                                    {shift}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 统计 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">本月统计</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {STAFF_NAMES.map(name => (
              <div key={name} className="space-y-2">
                <div className="font-medium">{name}</div>
                <div className="flex gap-2 flex-wrap">
                  {SHIFT_TYPES.map(shift => {
                    const count = monthSchedules.filter(d => d.schedules[name] === shift).length;
                    return (
                      <Badge key={shift} variant="outline" className={SHIFT_COLORS[shift]}>
                        {shift}: {count}天
                      </Badge>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}