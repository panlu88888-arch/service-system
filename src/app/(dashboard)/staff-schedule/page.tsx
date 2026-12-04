'use client';

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Save, RefreshCw, Settings, Clock, Plus, Trash2, Download, Upload, Calendar } from 'lucide-react';

const STAFF_NAMES = ['程媛媛', '康静', '李义欣'];
const SHIFT_TYPES = ['早班', '中班', '晚班', '休息', '年假', '请假'];

const SHIFT_TIMES: Record<string, string> = {
  '早班': '8:00-16:00',
  '中班': '12:00-20:00',
  '晚班': '15:30-24:00',
  '休息': '休息',
  '年假': '年假',
  '请假': '请假'
};

const SHIFT_COLORS: Record<string, string> = {
  '早班': 'bg-yellow-100 text-yellow-800 border-yellow-300',
  '中班': 'bg-blue-100 text-blue-800 border-blue-300',
  '晚班': 'bg-purple-100 text-purple-800 border-purple-300',
  '休息': 'bg-gray-100 text-gray-500 border-gray-300',
  '年假': 'bg-green-100 text-green-800 border-green-300',
  '请假': 'bg-red-100 text-red-800 border-red-300'
};

interface ScheduleItem {
  day: number;
  staff_name: string;
  shift_type: string;
}

interface StaffConfig {
  staff_name: string;
  rest_days_per_month: number;
  annual_days_per_year: number;
}

// 新的数据结构：按客服组织，每个客服有每天的班次
interface StaffSchedule {
  staff_name: string;
  shifts: Record<number, string>; // day -> shift_type
}

// 加班记录
interface OvertimeRecord {
  id: number;
  staff_name: string;
  overtime_date: string;
  duration_hours: number;
  reason: string | null;
  created_at: string;
}

// 节假日配置
interface Holiday {
  id: number;
  year: number;
  month: number;
  day: number;
  holiday_name: string;
}

export default function StaffSchedulePage() {
  const [currentDate, setCurrentDate] = usePageState("staff-schedule/page.tsx:currentDate", new Date());
  const [staffSchedules, setStaffSchedules] = useState<StaffSchedule[]>([]);
  const [staffConfig, setStaffConfig] = useState<StaffConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [showOvertime, setShowOvertime] = useState(false);
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);
  const [newOvertime, setNewOvertime] = useState({ staff_name: '', date: '', hours: '', reason: '' });
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [newHoliday, setNewHoliday] = useState({ day: '', name: '' });
  const [showPresetRest, setShowPresetRest] = useState(false);
  const [presetRests, setPresetRests] = useState<Record<string, number[]>>({
    '程媛媛': [],
    '康静': [],
    '李义欣': []
  });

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
        setStaffConfig(STAFF_NAMES.map(name => ({
          staff_name: name,
          rest_days_per_month: 4,
          annual_days_per_year: 5
        })));
      }

      // 处理排班数据：按客服组织
      const schedules: StaffSchedule[] = STAFF_NAMES.map(staffName => {
        const shifts: Record<number, string> = {};
        for (let day = 1; day <= daysInMonth; day++) {
          const existing = data.schedule?.find(
            (s: ScheduleItem) => s.day === day && s.staff_name === staffName
          );
          shifts[day] = existing?.shift_type || '';
        }
        return {
          staff_name: staffName,
          shifts
        };
      });
      
      setStaffSchedules(schedules);

      // 同时加载加班记录用于统计
      const overtimeResponse = await fetch(`/api/overtime?year=${year}&month=${month}`);
      const overtimeResult = await overtimeResponse.json();
      if (overtimeResult.success) {
        setOvertimeRecords(overtimeResult.data || []);
      }

      // 加载节假日配置
      const holidayResponse = await fetch(`/api/holidays?year=${year}&month=${month}`);
      const holidayResult = await holidayResponse.json();
      if (holidayResult.success) {
        setHolidays(holidayResult.data || []);
      }
    } catch (error) {
      console.error('加载排班数据失败:', error);
      toast.error('加载排班数据失败');
    }
    setLoading(false);
  }, [year, month, daysInMonth]);

  useEffect(() => {
    loadScheduleData();
  }, [loadScheduleData]);

  // 获取周几名称
  const getWeekdayName = (day: number) => {
    const date = new Date(year, month - 1, day);
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    return `周${weekdays[date.getDay()]}`;
  };

  // 判断是否是周末
  const isWeekend = (day: number) => {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
  };

  // 切换月份
  const changeMonth = (delta: number) => {
    setCurrentDate(new Date(year, month - 1 + delta, 1));
  };

  // 更新单个班次
  const updateShift = (staffName: string, day: number, shiftType: string) => {
    setStaffSchedules(prev => prev.map(staff => {
      if (staff.staff_name === staffName) {
        return {
          ...staff,
          shifts: { ...staff.shifts, [day]: shiftType }
        };
      }
      return staff;
    }));
  };

  // 保存排班
  const saveSchedule = async () => {
    setSaving(true);
    try {
      // 转换数据格式为API需要的格式
      const scheduleData: { day: number; staff_name: string; shift_type: string }[] = [];
      staffSchedules.forEach(staff => {
        Object.entries(staff.shifts).forEach(([day, shiftType]) => {
          if (shiftType) {
            scheduleData.push({
              day: parseInt(day),
              staff_name: staff.staff_name,
              shift_type: shiftType
            });
          }
        });
      });

      const response = await fetch('/api/staff-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year,
          month,
          schedules: scheduleData
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success('排班保存成功');
      } else {
        toast.error(result.error || '保存失败');
      }
    } catch (error) {
      console.error('保存排班失败:', error);
      toast.error('保存排班失败');
    }
    setSaving(false);
  };

  // 自动生成排班
  const generateSchedule = async () => {
    setLoading(true);
    try {
      // 构建预指定休息参数
      const presetRestsArray = Object.entries(presetRests)
        .filter(([_, days]) => days.length > 0)
        .map(([staff_name, days]) => ({ staff_name, days }));

      const response = await fetch('/api/staff-schedule/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year,
          month,
          staff_names: STAFF_NAMES,
          rest_days: staffConfig.map(c => c.rest_days_per_month),
          preset_rests: presetRestsArray
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success('排班生成成功');
        loadScheduleData();
        setShowPresetRest(false); // 关闭预指定休息弹窗
      } else {
        toast.error(result.error || '生成失败');
      }
    } catch (error) {
      console.error('生成排班失败:', error);
      toast.error('生成排班失败');
    }
    setLoading(false);
  };

  // 更新客服休息天数
  const updateRestDays = async (staffName: string, restDays: number) => {
    try {
      const response = await fetch('/api/staff-schedule/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_name: staffName,
          rest_days_per_month: restDays,
          year,
          month
        })
      });

      const result = await response.json();
      if (result.success) {
        setStaffConfig(prev => prev.map(c => 
          c.staff_name === staffName ? { ...c, rest_days_per_month: restDays } : c
        ));
        toast.success('休息天数更新成功');
      } else {
        toast.error(result.error || '更新失败');
      }
    } catch (error) {
      toast.error('更新失败');
    }
  };

  // 加载加班记录
  const loadOvertimeRecords = async () => {
    try {
      const response = await fetch(`/api/overtime?year=${year}&month=${month}`);
      const result = await response.json();
      if (result.success) {
        setOvertimeRecords(result.data || []);
      }
    } catch (error) {
      console.error('加载加班记录失败:', error);
    }
  };

  // 新增加班记录
  const addOvertimeRecord = async () => {
    if (!newOvertime.staff_name || !newOvertime.date || !newOvertime.hours) {
      toast.error('请填写完整信息');
      return;
    }

    try {
      const response = await fetch('/api/overtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_name: newOvertime.staff_name,
          overtime_date: newOvertime.date,
          duration_hours: parseFloat(newOvertime.hours),
          reason: newOvertime.reason || null
        })
      });

      const result = await response.json();
      if (result.success) {
        toast.success('加班记录添加成功');
        setNewOvertime({ staff_name: '', date: '', hours: '', reason: '' });
        loadOvertimeRecords();
      } else {
        toast.error(result.error || '添加失败');
      }
    } catch (error) {
      toast.error('添加失败');
    }
  };

  // 删除加班记录
  const deleteOvertimeRecord = async (id: number) => {
    try {
      const response = await fetch(`/api/overtime?id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadOvertimeRecords();
      } else {
        toast.error(result.error || '删除失败');
      }
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 添加节假日
  const addHoliday = async () => {
    if (!newHoliday.day || !newHoliday.name) {
      toast.error('请填写完整信息');
      return;
    }

    const dayNum = parseInt(newHoliday.day);
    if (dayNum < 1 || dayNum > daysInMonth) {
      toast.error(`日期必须在1-${daysInMonth}之间`);
      return;
    }

    try {
      const response = await fetch('/api/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year,
          month,
          day: dayNum,
          holiday_name: newHoliday.name
        })
      });
      const result = await response.json();
      if (result.success) {
        toast.success('节假日添加成功');
        setNewHoliday({ day: '', name: '' });
        loadScheduleData();
      } else {
        toast.error(result.message || '添加失败');
      }
    } catch (error) {
      toast.error('添加失败');
    }
  };

  // 删除节假日
  const deleteHoliday = async (id: number) => {
    try {
      const response = await fetch(`/api/holidays?id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (result.success) {
        toast.success('删除成功');
        loadScheduleData();
      } else {
        toast.error(result.message || '删除失败');
      }
    } catch (error) {
      toast.error('删除失败');
    }
  };

  // 导出排班表为Excel
  const exportSchedule = async () => {
    try {
      const response = await fetch(`/api/staff-schedule/export?year=${year}&month=${month}`);
      if (!response.ok) {
        throw new Error('导出失败');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `排班表_${year}年${month}月.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('导出成功');
    } catch (error) {
      toast.error('导出失败');
    }
  };

  // 导入排班表
  const importSchedule = async () => {
    if (!importFile) {
      toast.error('请选择文件');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('year', year.toString());
      formData.append('month', month.toString());

      const response = await fetch('/api/staff-schedule/import', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      if (result.success) {
        toast.success(`导入成功，共${result.count}条记录`);
        setShowImport(false);
        setImportFile(null);
        loadScheduleData();
      } else {
        toast.error(result.error || '导入失败');
      }
    } catch (error) {
      toast.error('导入失败');
    }
    setLoading(false);
  };

  // 下载导入模板
  const downloadTemplate = async () => {
    try {
      const response = await fetch('/api/staff-schedule/template');
      if (!response.ok) {
        throw new Error('下载模板失败');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `排班表导入模板.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      toast.error('下载模板失败');
    }
  };

  // 打开加班记录弹窗时加载数据
  useEffect(() => {
    if (showOvertime) {
      loadOvertimeRecords();
    }
  }, [showOvertime, year, month]);

  // 更新客服年假天数
  const updateAnnualDays = async (staffName: string, annualDays: number) => {
    try {
      const response = await fetch('/api/staff-schedule/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staff_name: staffName,
          annual_days_per_year: annualDays,
          year
        })
      });

      const result = await response.json();
      if (result.success) {
        setStaffConfig(prev => prev.map(c => 
          c.staff_name === staffName ? { ...c, annual_days_per_year: annualDays } : c
        ));
        toast.success('年假天数更新成功');
      } else {
        toast.error(result.error || '更新失败');
      }
    } catch (error) {
      toast.error('更新失败');
    }
  };

  // 获取某天的统计
  const getDayStats = (day: number) => {
    const stats = { morning: 0, noon: 0, evening: 0, rest: 0 };
    staffSchedules.forEach(staff => {
      const shift = staff.shifts[day];
      if (shift === '早班') stats.morning++;
      else if (shift === '中班') stats.noon++;
      else if (shift === '晚班') stats.evening++;
      else if (shift === '休息') stats.rest++;
    });
    return stats;
  };

  // 检查某天是否满足条件（至少一人早班一人晚班）
  const checkDayValid = (day: number) => {
    const stats = getDayStats(day);
    return stats.morning >= 1 && stats.evening >= 1;
  };

  return (
    <div className="p-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-4">
            <span>客服排班表</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => changeMonth(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-lg font-semibold">
                {year}年{month}月
              </span>
              <Button variant="outline" size="icon" onClick={() => changeMonth(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowConfig(!showConfig)}>
              <Settings className="h-4 w-4 mr-2" />
              配置休息天数
            </Button>
            <Dialog open={showOvertime} onOpenChange={setShowOvertime}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Clock className="h-4 w-4 mr-2" />
                  加班记录
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>加班记录 - {year}年{month}月</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  {/* 新增加班记录表单 */}
                  <div className="border p-4 rounded-lg bg-gray-50">
                    <h4 className="font-medium mb-3">新增加班记录</h4>
                    <div className="grid grid-cols-4 gap-3">
                      <div>
                        <Label className="text-sm">客服</Label>
                        <Select value={newOvertime.staff_name} onValueChange={(v) => setNewOvertime(prev => ({ ...prev, staff_name: v }))}>
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="选择客服" />
                          </SelectTrigger>
                          <SelectContent>
                            {STAFF_NAMES.map(name => (
                              <SelectItem key={name} value={name}>{name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-sm">日期</Label>
                        <Input 
                          type="date" 
                          className="h-9"
                          value={newOvertime.date}
                          onChange={(e) => setNewOvertime(prev => ({ ...prev, date: e.target.value }))}
                        />
                      </div>
                      <div>
                        <Label className="text-sm">时长(小时)</Label>
                        <Input 
                          type="number" 
                          step="0.5"
                          min="0.5"
                          max="12"
                          className="h-9"
                          value={newOvertime.hours}
                          onChange={(e) => setNewOvertime(prev => ({ ...prev, hours: e.target.value }))}
                        />
                      </div>
                      <div>
                        <Label className="text-sm">原因</Label>
                        <Input 
                          className="h-9"
                          value={newOvertime.reason}
                          onChange={(e) => setNewOvertime(prev => ({ ...prev, reason: e.target.value }))}
                          placeholder="可选"
                        />
                      </div>
                    </div>
                    <Button className="mt-3" onClick={addOvertimeRecord}>
                      <Plus className="h-4 w-4 mr-2" />
                      添加
                    </Button>
                  </div>

                  {/* 加班记录列表 */}
                  <div className="border rounded-lg">
                    <div className="p-3 bg-gray-100 font-medium">
                      当月加班记录（共{overtimeRecords.length}条，{overtimeRecords.reduce((sum, r) => sum + r.duration_hours, 0)}小时）
                    </div>
                    {overtimeRecords.length === 0 ? (
                      <div className="p-4 text-center text-gray-500">暂无加班记录</div>
                    ) : (
                      <div className="divide-y">
                        {overtimeRecords.map(record => (
                          <div key={record.id} className="p-3 flex items-center justify-between hover:bg-gray-50">
                            <div className="flex items-center gap-4">
                              <Badge variant="outline">{record.staff_name}</Badge>
                              <span className="text-sm">{record.overtime_date}</span>
                              <span className="text-sm font-medium text-blue-600">{record.duration_hours}小时</span>
                              {record.reason && <span className="text-sm text-gray-500">{record.reason}</span>}
                            </div>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => deleteOvertimeRecord(record.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            <Dialog open={showPresetRest} onOpenChange={setShowPresetRest}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Calendar className="h-4 w-4 mr-2" />
                  预指定休息
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>预指定休息日</DialogTitle>
                  <DialogDescription>
                    指定客服在特定日期休息，自动排班时会优先安排这些休息日
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  {STAFF_NAMES.map(name => (
                    <div key={name} className="border rounded-lg p-3">
                      <div className="font-medium mb-2">{name}</div>
                      <div className="flex flex-wrap gap-2">
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              setPresetRests(prev => {
                                const current = prev[name] || [];
                                if (current.includes(day)) {
                                  return { ...prev, [name]: current.filter(d => d !== day) };
                                } else {
                                  return { ...prev, [name]: [...current, day].sort((a, b) => a - b) };
                                }
                              });
                            }}
                            className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                              presetRests[name]?.includes(day)
                                ? 'bg-gray-500 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                      {presetRests[name]?.length > 0 && (
                        <div className="mt-2 text-sm text-gray-500">
                          已选择: {presetRests[name].join(', ')} 号
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => {
                    setPresetRests({ '程媛媛': [], '康静': [], '李义欣': [] });
                    setShowPresetRest(false);
                  }}>
                    清空并关闭
                  </Button>
                  <Button onClick={() => {
                    generateSchedule();
                  }} disabled={loading}>
                    应用并排班
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={generateSchedule} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-2" />
              自动排班
            </Button>
            <Button onClick={saveSchedule} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? '保存中...' : '保存排班'}
            </Button>
            <Button variant="outline" onClick={exportSchedule}>
              <Download className="h-4 w-4 mr-2" />
              导出
            </Button>
            <Dialog open={showImport} onOpenChange={setShowImport}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Upload className="h-4 w-4 mr-2" />
                  导入
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>导入排班表</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="text-sm text-gray-500">
                    请上传Excel文件，文件格式需与模板一致。
                  </div>
                  <Button variant="outline" onClick={downloadTemplate}>
                    下载导入模板
                  </Button>
                  <div className="border-2 border-dashed rounded-lg p-4">
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                      className="w-full"
                    />
                    {importFile && (
                      <div className="mt-2 text-sm text-gray-600">
                        已选择: {importFile.name}
                      </div>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowImport(false)}>取消</Button>
                  <Button onClick={importSchedule} disabled={loading}>
                    {loading ? '导入中...' : '确认导入'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent>
          {/* 班次说明 */}
          <div className="mb-4 flex gap-4 text-sm">
            {SHIFT_TYPES.map(shift => (
              <div key={shift} className="flex items-center gap-2">
                <Badge className={SHIFT_COLORS[shift]}>
                  {shift}
                </Badge>
                <span className="text-gray-500">{SHIFT_TIMES[shift]}</span>
              </div>
            ))}
          </div>

          {/* 配置休息天数 */}
          {showConfig && (
            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-semibold mb-2">客服配置</h3>
              <div className="grid grid-cols-3 gap-4">
                {staffConfig.map(config => (
                  <div key={config.staff_name} className="border p-3 rounded bg-white">
                    <div className="font-medium mb-2">{config.staff_name}</div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm text-gray-500">当月休息:</span>
                      <Input
                        type="number"
                        min={0}
                        max={15}
                        value={config.rest_days_per_month}
                        onChange={(e) => updateRestDays(config.staff_name, parseInt(e.target.value) || 0)}
                        className="w-12 h-8"
                      />
                      <span className="text-gray-500 text-sm">天</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">本年年假:</span>
                      <Input
                        type="number"
                        min={0}
                        max={15}
                        value={config.annual_days_per_year || 5}
                        onChange={(e) => updateAnnualDays(config.staff_name, parseInt(e.target.value) || 0)}
                        className="w-12 h-8"
                      />
                      <span className="text-gray-500 text-sm">天</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* 节假日配置 */}
              <h3 className="font-semibold mb-2 mt-4">法定节假日配置</h3>
              <div className="flex items-center gap-2 mb-2">
                <Input
                  type="number"
                  min={1}
                  max={daysInMonth}
                  placeholder="日期"
                  value={newHoliday.day}
                  onChange={(e) => setNewHoliday({ ...newHoliday, day: e.target.value })}
                  className="w-16 h-8"
                />
                <Input
                  type="text"
                  placeholder="节日名称"
                  value={newHoliday.name}
                  onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                  className="w-32 h-8"
                />
                <Button size="sm" onClick={addHoliday}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {holidays.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {holidays.map(h => (
                    <Badge key={h.id} variant="outline" className="bg-orange-100 text-orange-800 border-orange-300">
                      {h.day}号 - {h.holiday_name}
                      <button
                        onClick={() => deleteHoliday(h.id)}
                        className="ml-1 text-orange-600 hover:text-orange-800"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 排班表 */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50">
                  <th className="p-2 border text-left font-semibold sticky left-0 bg-gray-50 z-10 w-24">
                    客服姓名
                  </th>
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                    const isValid = checkDayValid(day);
                    return (
                      <th 
                        key={day} 
                        className={`p-2 border text-center font-semibold min-w-[60px] ${!isValid ? 'bg-red-100 border-red-400' : ''} ${isWeekend(day) && isValid ? 'bg-yellow-50' : ''}`}
                      >
                        <div className={!isValid ? 'text-red-600' : ''}>{day}日</div>
                        <div className={`text-xs font-normal ${!isValid ? 'text-red-500' : 'text-gray-500'}`}>
                          {getWeekdayName(day)}
                        </div>
                        <div className={`text-xs mt-1 ${!isValid ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                          {getDayStats(day).morning}早/{getDayStats(day).evening}晚
                        </div>
                        {!isValid && (
                          <div className="text-xs text-red-600 font-bold mt-1 flex items-center justify-center gap-1">
                            <span>⚠️</span>
                            <span>缺少排班</span>
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {staffSchedules.map(staff => (
                  <tr key={staff.staff_name}>
                    <td className="p-2 border font-medium sticky left-0 bg-white z-10 min-w-[100px] whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-sm">{staff.staff_name}</span>
                      </div>
                    </td>
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                      const shift = staff.shifts[day] || '';
                      return (
                        <td key={day} className="p-1 border text-center">
                          <Select
                            value={shift}
                            onValueChange={(value) => updateShift(staff.staff_name, day, value)}
                          >
                            <SelectTrigger className="h-8 min-w-[50px]">
                              {shift ? (
                                <Badge className={`${SHIFT_COLORS[shift]} text-xs`}>
                                  {shift === '休息' ? '休' : shift.charAt(0)}
                                </Badge>
                              ) : (
                                <span className="text-gray-300">-</span>
                              )}
                            </SelectTrigger>
                            <SelectContent>
                              {SHIFT_TYPES.map(type => (
                                <SelectItem key={type} value={type}>
                                  <Badge className={SHIFT_COLORS[type]}>
                                    {type} ({SHIFT_TIMES[type]})
                                  </Badge>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 统计信息 */}
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold mb-3">本月统计</h3>
            <div className="space-y-2">
              {staffSchedules.map(staff => {
                const restCount = Object.values(staff.shifts).filter(s => s === '休息').length;
                const morningCount = Object.values(staff.shifts).filter(s => s === '早班').length;
                const noonCount = Object.values(staff.shifts).filter(s => s === '中班').length;
                const eveningCount = Object.values(staff.shifts).filter(s => s === '晚班').length;
                const annualCount = Object.values(staff.shifts).filter(s => s === '年假').length;
                const leaveCount = Object.values(staff.shifts).filter(s => s === '请假').length;
                const overtimeHours = overtimeRecords
                  .filter(r => r.staff_name === staff.staff_name)
                  .reduce((sum, r) => sum + r.duration_hours, 0);
                
                // 计算节假日值班天数
                const holidayDays = holidays.map(h => h.day);
                const dutyCount = Object.entries(staff.shifts)
                  .filter(([day, shift]) => 
                    holidayDays.includes(parseInt(day)) && 
                    ['早班', '中班', '晚班'].includes(shift)
                  ).length;
                
                return (
                  <div key={staff.staff_name} className="flex items-center gap-4 text-sm p-2 bg-white rounded border flex-wrap">
                    <span className="font-semibold w-20">{staff.staff_name}</span>
                    <span className="text-yellow-600">早班{morningCount}天</span>
                    <span className="text-blue-600">中班{noonCount}天</span>
                    <span className="text-purple-600">晚班{eveningCount}天</span>
                    <span className="text-gray-500">休息{restCount}天</span>
                    <span className="text-green-600">年假{annualCount}天</span>
                    <span className="text-red-600">请假{leaveCount}天</span>
                    {dutyCount > 0 && (
                      <span className="text-orange-700 font-medium bg-orange-50 px-2 rounded">值班{dutyCount}天</span>
                    )}
                    {overtimeHours > 0 && (
                      <span className="text-orange-600 font-medium">加班{overtimeHours}小时</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}