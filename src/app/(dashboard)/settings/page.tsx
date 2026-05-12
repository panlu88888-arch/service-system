"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Plus, Trash2, Save, Settings, ChevronRight, Download, History, Mail } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface ModelItem {
  name: string;
  children: string[];
}

interface ReasonItem {
  name: string;
  children: string[];
}

interface BackupHistory {
  id: string;
  fileName: string;
  downloadUrl: string;
  fileSize: number;
  backupType: string;
  createdAt: string;
}

interface ConfigData {
  platforms: string[];
  afterSalesTypes: string[];
  defectives: ModelItem[];
  models: ModelItem[];
  afterSalesReasons: ReasonItem[];
}

export default function SettingsPage() {
  const [config, setConfig] = useState<ConfigData>({
    platforms: [],
    afterSalesTypes: [],
    defectives: [],
    models: [],
    afterSalesReasons: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backing, setBacking] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [backupConfig, setBackupConfig] = useState({
    enabled: false,
    backupTime: "03:00",
    retentionDays: 7,
  });
  const [scheduleInfo, setScheduleInfo] = useState<{
    lastBackupTime?: string;
    nextBackupTime?: string;
  }>({});
  const [backupHistory, setBackupHistory] = useState<BackupHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [userRole, setUserRole] = useState<string>("");
  const isAdmin = userRole === "admin";
  
  // 邮件配置
  const [emailConfig, setEmailConfig] = useState({
    enabled: false,
    recipient: "",
    smtpHost: "smtp.qq.com",
    smtpPort: 465,
    smtpUser: "",
    smtpPass: "",
  });
  const [emailLoading, setEmailLoading] = useState(false);

  useEffect(() => {
    fetchConfig();
    fetchBackupConfig();
    fetchBackupHistory();
    fetchEmailConfig();
    // 获取用户角色
    const userData = localStorage.getItem("user");
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setUserRole(user.role?.name || user.role?.role || "");
      } catch (e) {
        console.error("Failed to parse user data:", e);
      }
    }
  }, []);

  // 获取备份配置
  const fetchBackupConfig = async () => {
    try {
      const res = await fetch("/api/backup/schedule");
      const data = await res.json();
      if (data.success && data.config) {
        // 解析 cron 表达式获取时间
        const cronParts = data.config.cronExpression?.split(" ") || ["0", "3", "*", "*", "*"];
        const hour = cronParts[1] || "3";
        const minute = cronParts[0] || "0";
        const backupTime = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
        
        setBackupConfig({
          enabled: data.config.enabled || false,
          retentionDays: data.config.retentionDays || 7,
          backupTime,
        });
        setScheduleInfo({
          lastBackupTime: data.config.lastBackupTime,
          nextBackupTime: data.config.nextBackupTime,
        });
      }
    } catch (error) {
      console.error("Failed to fetch backup config:", error);
    }
  };

  // 获取备份历史
  const fetchBackupHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/backup/history");
      const data = await res.json();
      if (data.success) {
        setBackupHistory(data.history || []);
      }
    } catch (error) {
      console.error("Failed to fetch backup history:", error);
    } finally {
      setHistoryLoading(false);
    }
  };

  // 获取邮件配置
  const fetchEmailConfig = async () => {
    try {
      const res = await fetch("/api/backup/email-config");
      const data = await res.json();
      if (data.success && data.config) {
        setEmailConfig({
          enabled: data.config.enabled || false,
          recipient: data.config.recipient || "",
          smtpHost: data.config.smtpHost || "smtp.qq.com",
          smtpPort: data.config.smtpPort || 465,
          smtpUser: data.config.smtpUser || "",
          smtpPass: data.config.smtpPass || "",
        });
      }
    } catch (error) {
      console.error("Failed to fetch email config:", error);
    }
  };

  // 测试邮件发送
  const handleTestEmail = async () => {
    setEmailLoading(true);
    try {
      const res = await fetch("/api/backup/email-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailConfig),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: "测试邮件发送成功，请检查收件箱！" });
      } else {
        setMessage({ type: "error", text: data.error || "测试邮件发送失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "测试邮件发送失败" });
    } finally {
      setEmailLoading(false);
    }
  };

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  // 手动备份
  const handleManualBackup = async () => {
    setBackupLoading(true);
    try {
      const res = await fetch("/api/backup", { method: "GET" });
      const data = await res.json();
      
      if (data.downloadUrl) {
        // 创建下载链接
        const link = document.createElement("a");
        link.href = data.downloadUrl;
        link.download = `backup_${new Date().toISOString().slice(0, 10)}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setMessage({ type: "success", text: `备份成功！共 ${data.stats.salesStats + data.stats.afterSales + data.stats.returnOrders + data.stats.replaceOrders + data.stats.cashbackOrders} 条记录已导出。` });
      } else {
        setMessage({ type: "error", text: "备份失败，请重试" });
      }
    } catch (error) {
      console.error("Backup error:", error);
      setMessage({ type: "error", text: "备份失败，请重试" });
    } finally {
      setBackupLoading(false);
    }
  };

  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success) {
        setConfig({
          platforms: data.data.platforms || [],
          afterSalesTypes: data.data.afterSalesTypes || [],
          defectives: data.data.defectives || [],
          models: data.data.models || [],
          afterSalesReasons: data.data.afterSalesReasons || [],
        });
      }
    } catch (error) {
      console.error("Failed to fetch config:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // 保存基础配置
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config })
      });
      const data = await res.json();
      
      // 保存备份配置
      const timeParts = backupConfig.backupTime.split(":");
      const hour = parseInt(timeParts[0]) || 3;
      const minute = parseInt(timeParts[1]) || 0;
      const cronExpression = `${minute} ${hour} * * *`;
      
      await fetch("/api/backup/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: backupConfig.enabled,
          cronExpression,
          retentionDays: backupConfig.retentionDays,
        })
      });
      
      if (data.success) {
        setMessage({ type: "success", text: "配置保存成功！" });
        setTimeout(() => window.location.reload(), 1000);
      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "保存失败，请重试" });
    } finally {
      setSaving(false);
    }
  };

  // 保存邮件配置
  const handleSaveEmailConfig = async () => {
    try {
      setSaving(true);
      const res = await fetch("/api/backup/email-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailConfig),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: "邮件配置保存成功！" });
      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "保存失败，请重试" });
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    setBacking(true);
    try {
      const res = await fetch("/api/backup");
      const data = await res.json();
      if (data.success) {
        toast.success(`备份成功！共 ${data.stats ? Object.values(data.stats).reduce((a: number, b: any) => a + b, 0) : 0} 条数据`);
        // 自动下载
        if (data.downloadUrl) {
          const link = document.createElement("a");
          link.href = data.downloadUrl;
          link.download = `orders_backup_${new Date().toISOString().split("T")[0]}.xlsx`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else {
        toast.error(data.error || "备份失败");
      }
    } catch (error) {
      toast.error("备份失败，请重试");
    } finally {
      setBacking(false);
    }
  };

  const addItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">) => {
    setConfig({
      ...config,
      [key]: [...config[key], ""]
    });
  };

  const updateItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">, index: number, value: string) => {
    const newItems = [...config[key]];
    newItems[index] = value;
    setConfig({ ...config, [key]: newItems });
  };

  const removeItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">, index: number) => {
    setConfig({
      ...config,
      [key]: config[key].filter((_, i) => i !== index)
    });
  };

  if (loading) {
    return (
      <div className="h-full bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Settings className="w-6 h-6" />
            <h1 className="text-lg font-medium">系统配置</h1>
          </div>
          <Button
            onClick={handleBackup}
            disabled={backing}
            className="bg-white text-blue-600 hover:bg-blue-50 mr-2"
          >
            <Download className="w-4 h-4 mr-2" />
            {backing ? "备份中..." : "备份数据"}
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || !isAdmin}
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? "保存中..." : "保存配置"}
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-6xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 平台 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">平台</CardTitle>
              <p className="text-sm text-gray-500">售后、退货、换货订单中的平台选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.platforms.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("platforms", index, e.target.value)}
                      placeholder="平台名称"
                      disabled={!isAdmin}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("platforms", index)}
                      disabled={!isAdmin}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => addItem("platforms")}
                disabled={!isAdmin}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加平台
              </Button>
            </CardContent>
          </Card>

          {/* 售后类型 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">售后类型</CardTitle>
              <p className="text-sm text-gray-500">订单的售后处理类型</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.afterSalesTypes.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("afterSalesTypes", index, e.target.value)}
                      placeholder="售后类型"
                      disabled={!isAdmin}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("afterSalesTypes", index)}
                      disabled={!isAdmin}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => addItem("afterSalesTypes")}
                disabled={!isAdmin}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加类型
              </Button>
            </CardContent>
          </Card>

          {/* 副品 - 跳转到二级页面 */}
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <Link href="/settings/defectives">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-medium">副品</CardTitle>
                  <p className="text-sm text-gray-500">副品选项配置（{config.defectives.length} 项）</p>
                </div>
                <div className="flex items-center gap-2 text-blue-600">
                  <span className="text-sm">管理</span>
                  <ChevronRight className="w-5 h-5" />
                </div>
              </CardHeader>
            </Link>
          </Card>

          {/* 自动备份配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">自动备份设置</CardTitle>
              <p className="text-sm text-gray-500">配置定时自动备份数据</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">启用自动备份</p>
                  <p className="text-sm text-gray-500">每天自动备份所有订单数据</p>
                </div>
                <Switch
                  checked={backupConfig.enabled}
                  onCheckedChange={(checked) => setBackupConfig((prev) => ({ ...prev, enabled: checked }))}
                />
              </div>

              {backupConfig.enabled && (
                <>
                  <div>
                    <label className="text-sm font-medium">备份时间</label>
                    <Input
                      type="time"
                      value={backupConfig.backupTime}
                      onChange={(e) => setBackupConfig((prev) => ({ ...prev, backupTime: e.target.value }))}
                      className="mt-1"
                    />
                    <p className="text-xs text-gray-500 mt-1">建议选择业务低峰时段（如凌晨3:00）</p>
                  </div>

                  <div>
                    <label className="text-sm font-medium">保留天数</label>
                    <Input
                      type="number"
                      min="1"
                      max="90"
                      value={backupConfig.retentionDays}
                      onChange={(e) => setBackupConfig((prev) => ({ ...prev, retentionDays: parseInt(e.target.value) || 7 }))}
                      className="mt-1"
                    />
                    <p className="text-xs text-gray-500 mt-1">超过保留天数的备份将自动清理</p>
                  </div>

                  {scheduleInfo.nextBackupTime && (
                    <div className="p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-700">
                        下次备份时间：{new Date(scheduleInfo.nextBackupTime).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                      </p>
                    </div>
                  )}
                </>
              )}

              {scheduleInfo.lastBackupTime && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">
                    上次备份时间：{new Date(scheduleInfo.lastBackupTime).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
                  </p>
                </div>
              )}

              <Button
                variant="outline"
                onClick={handleManualBackup}
                disabled={backupLoading}
                className="w-full"
              >
                <Download className="w-4 h-4 mr-2" />
                {backupLoading ? "备份中..." : "立即备份"}
              </Button>
            </CardContent>
          </Card>

          {/* 邮件通知配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                邮件通知配置
              </CardTitle>
              <CardDescription>
                备份完成后自动发送邮件通知
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">启用邮件通知</div>
                  <div className="text-sm text-gray-500">备份完成后自动发送邮件</div>
                </div>
                <Switch
                  checked={emailConfig.enabled}
                  onCheckedChange={(checked) => 
                    setEmailConfig(prev => ({ ...prev, enabled: checked }))
                  }
                />
              </div>
              
              {emailConfig.enabled && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="email-recipient">收件邮箱</Label>
                    <Input
                      id="email-recipient"
                      type="email"
                      placeholder="your@email.com"
                      value={emailConfig.recipient}
                      onChange={(e) => 
                        setEmailConfig(prev => ({ ...prev, recipient: e.target.value }))
                      }
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="smtp-host">SMTP 服务器</Label>
                    <Input
                      id="smtp-host"
                      placeholder="smtp.qq.com"
                      value={emailConfig.smtpHost}
                      onChange={(e) => 
                        setEmailConfig(prev => ({ ...prev, smtpHost: e.target.value }))
                      }
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="smtp-user">发件邮箱</Label>
                      <Input
                        id="smtp-user"
                        type="email"
                        placeholder="sender@qq.com"
                        value={emailConfig.smtpUser}
                        onChange={(e) => 
                          setEmailConfig(prev => ({ ...prev, smtpUser: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="smtp-pass">授权码/密码</Label>
                      <Input
                        id="smtp-pass"
                        type="password"
                        placeholder="授权码"
                        value={emailConfig.smtpPass}
                        onChange={(e) => 
                          setEmailConfig(prev => ({ ...prev, smtpPass: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestEmail}
                    disabled={emailLoading || !emailConfig.recipient || !emailConfig.smtpHost}
                  >
                    {emailLoading ? "发送中..." : "发送测试邮件"}
                  </Button>
                </>
              )}
              
              <Button
                onClick={handleSaveEmailConfig}
                disabled={emailLoading}
                className="w-full"
              >
                <Save className="w-4 h-4 mr-2" />
                保存邮件配置
              </Button>
            </CardContent>
          </Card>

          {/* 备份历史记录 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="w-5 h-5" />
                备份历史记录
              </CardTitle>
              <CardDescription>
                查看和下载历史备份文件
              </CardDescription>
            </CardHeader>
            <CardContent>
              {historyLoading ? (
                <div className="text-center py-4 text-gray-500">加载中...</div>
              ) : backupHistory.length === 0 ? (
                <div className="text-center py-4 text-gray-500">暂无备份记录</div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {backupHistory.map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{record.fileName}</div>
                        <div className="text-sm text-gray-500 flex items-center gap-2">
                          <span>{new Date(record.createdAt).toLocaleString("zh-CN")}</span>
                          <span>•</span>
                          <span>{formatFileSize(record.fileSize)}</span>
                          {record.backupType === "auto" && (
                            <>
                              <span>•</span>
                              <span className="text-blue-600">自动备份</span>
                            </>
                          )}
                        </div>
                      </div>
                      {record.downloadUrl && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(record.downloadUrl, "_blank")}
                        >
                          <Download className="w-4 h-4 mr-1" />
                          下载
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <Button
                variant="outline"
                onClick={fetchBackupHistory}
                disabled={historyLoading}
                className="w-full mt-4"
              >
                刷新记录
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 text-center text-sm text-gray-500">
          配置保存后将同步到售后订单管理、退货订单管理、补寄换货管理
        </div>
      </div>
    </div>
  );
}
