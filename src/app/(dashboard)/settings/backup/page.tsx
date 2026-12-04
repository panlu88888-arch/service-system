"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Download, History, Mail, Save, Database, Clock, Bell, Plus, Trash2, Upload } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface BackupHistory {
  id: string;
  fileName: string;
  downloadUrl: string;
  fileSize: number;
  backupType: string;
  createdAt: string;
}

export default function BackupSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  // 备份配置
  const [backupConfig, setBackupConfig] = useState({
    enabled: false,
    backupTime: "03:00",
    retentionDays: 7,
  });
  const [scheduleInfo, setScheduleInfo] = useState<{
    lastBackupTime?: string;
    nextBackupTime?: string;
  }>({});
  
  // 备份历史
  const [backupHistory, setBackupHistory] = useState<BackupHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  
  // 邮件配置 - 支持多个收件人
  const [emailConfig, setEmailConfig] = useState({
    enabled: false,
    recipients: [] as string[], // 改为数组
    smtpHost: "smtp.qq.com",
    smtpPort: 465,
    smtpUser: "",
    smtpPass: "",
  });
  const [newRecipient, setNewRecipient] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  
  // 数据恢复
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);

  useEffect(() => {
    fetchBackupConfig();
    fetchBackupHistory();
    fetchEmailConfig();
    setLoading(false);
  }, []);

  // 获取备份配置
  const fetchBackupConfig = async () => {
    try {
      const res = await fetch("/api/backup/schedule");
      const data = await res.json();
      if (data.success && data.config) {
        setBackupConfig({
          enabled: data.config.enabled || false,
          retentionDays: data.config.retentionDays || 7,
          backupTime: data.config.backupTime || "03:00",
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
        setBackupHistory(data.data || []);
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
        // 兼容旧的单个收件人格式
        let recipients = data.config.recipients || [];
        if (!recipients.length && data.config.recipient) {
          recipients = [data.config.recipient];
        }
        
        setEmailConfig({
          enabled: data.config.enabled || false,
          recipients,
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

  // 保存备份配置
  const handleSaveBackupConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/backup/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: backupConfig.enabled,
          backupTime: backupConfig.backupTime,
          retentionDays: backupConfig.retentionDays,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: "success", text: "备份配置保存成功！" });
        if (data.config?.nextBackupTime) {
          setScheduleInfo(prev => ({ ...prev, nextBackupTime: data.config.nextBackupTime }));
        }
      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "保存失败，请重试" });
    } finally {
      setSaving(false);
    }
  };

  // 手动备份
  const handleManualBackup = async () => {
    setBackupLoading(true);
    try {
      const res = await fetch("/api/backup", { method: "GET" });
      
      if (!res.ok) {
        throw new Error("备份失败");
      }
      
      // 从响应头获取统计信息
      const statsHeader = res.headers.get("X-Backup-Stats");
      let stats: Record<string, number> = {};
      if (statsHeader) {
        try {
          stats = JSON.parse(statsHeader);
        } catch { /* ignore */ }
      }
      
      // 下载文件
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `系统备份_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      const totalRecords = (stats.salesStats || 0) + 
        (stats.afterSales || 0) + 
        (stats.returnOrders || 0) + 
        (stats.replaceOrders || 0) + 
        (stats.cashbackOrders || 0) + 
        (stats.invoiceOrders || 0);
      
      setMessage({ type: "success", text: `备份成功！共 ${totalRecords} 条记录已导出。` });
      fetchBackupHistory();
    } catch (error) {
      console.error("Backup error:", error);
      setMessage({ type: "error", text: "备份失败，请重试" });
    } finally {
      setBackupLoading(false);
    }
  };

  // 数据恢复
  const handleRestore = async () => {
    if (!restoreFile) {
      setMessage({ type: "error", text: "请选择备份文件" });
      return;
    }
    
    setRestoreLoading(true);
    setMessage(null);
    
    try {
      const formData = new FormData();
      formData.append("file", restoreFile);
      
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        body: formData,
      });
      
      const data = await res.json();
      
      if (data.success) {
        const stats = data.stats || {};
        const total = (stats.afterSales || 0) + 
          (stats.returnOrders || 0) + 
          (stats.replaceOrders || 0) + 
          (stats.cashbackOrders || 0) + 
          (stats.invoiceOrders || 0) +
          (stats.salesStats || 0);
        
        setMessage({ 
          type: "success", 
          text: `恢复成功！共恢复 ${total} 条记录（售后:${stats.afterSales || 0}, 退货:${stats.returnOrders || 0}, 补发:${stats.replaceOrders || 0}, 返现:${stats.cashbackOrders || 0}, 发票:${stats.invoiceOrders || 0}, 销售:${stats.salesStats || 0}）` 
        });
        setRestoreFile(null);
      } else {
        setMessage({ type: "error", text: data.error || "恢复失败" });
      }
    } catch (error) {
      console.error("Restore error:", error);
      setMessage({ type: "error", text: "恢复失败，请重试" });
    } finally {
      setRestoreLoading(false);
    }
  };

  // 从备份历史恢复
  const handleRestoreFromUrl = async (downloadUrl: string, fileName: string) => {
    if (!confirm(`确定要从 "${fileName}" 恢复数据吗？\n\n注意：这会将备份记录追加到当前数据，可能产生重复记录。`)) {
      return;
    }
    
    setRestoreLoading(true);
    setMessage(null);
    
    try {
      const formData = new FormData();
      formData.append("backupUrl", downloadUrl);
      
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        body: formData,
      });
      
      const data = await res.json();
      
      if (data.success) {
        const stats = data.results || {};
        const total = (stats.sales || 0) + 
          (stats.afterSales || 0) + 
          (stats.return || 0) + 
          (stats.replace || 0) + 
          (stats.cashback || 0) + 
          (stats.invoice || 0);
        
        setMessage({ 
          type: "success", 
          text: `恢复成功！共恢复 ${total} 条记录（销售:${stats.sales || 0}, 售后:${stats.afterSales || 0}, 退货:${stats.return || 0}, 补发:${stats.replace || 0}, 返现:${stats.cashback || 0}, 发票:${stats.invoice || 0}）` 
        });
        // 刷新页面数据
        window.location.reload();
      } else {
        setMessage({ type: "error", text: data.error || "恢复失败" });
      }
    } catch (error) {
      console.error("Restore from URL error:", error);
      setMessage({ type: "error", text: "恢复失败，请重试" });
    } finally {
      setRestoreLoading(false);
    }
  };

  // 添加收件人
  const addRecipient = () => {
    const email = newRecipient.trim();
    if (!email) return;
    
    // 简单的邮箱格式验证
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setMessage({ type: "error", text: "请输入有效的邮箱地址" });
      return;
    }
    
    if (emailConfig.recipients.includes(email)) {
      setMessage({ type: "error", text: "该邮箱已添加" });
      return;
    }
    
    setEmailConfig(prev => ({
      ...prev,
      recipients: [...prev.recipients, email]
    }));
    setNewRecipient("");
    setMessage(null);
  };

  // 删除收件人
  const removeRecipient = (index: number) => {
    setEmailConfig(prev => ({
      ...prev,
      recipients: prev.recipients.filter((_, i) => i !== index)
    }));
  };

  // 测试邮件发送
  const handleTestEmail = async () => {
    if (emailConfig.recipients.length === 0) {
      setMessage({ type: "error", text: "请先添加收件邮箱" });
      return;
    }
    
    setEmailLoading(true);
    try {
      const res = await fetch("/api/backup/email-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...emailConfig,
          recipient: emailConfig.recipients.join(","), // 逗号分隔多个收件人
        }),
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

  // 保存邮件配置
  const handleSaveEmailConfig = async () => {
    setSaving(true);
    try {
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

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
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
            <Database className="w-6 h-6" />
            <h1 className="text-lg font-medium">备份设置</h1>
          </div>
          <Button
            onClick={handleManualBackup}
            disabled={backupLoading}
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Download className="w-4 h-4 mr-2" />
            {backupLoading ? "备份中..." : "立即备份"}
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-4xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <div className="space-y-6">
          {/* 自动备份配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="w-5 h-5" />
                自动备份
              </CardTitle>
              <CardDescription>
                配置定时自动备份所有订单数据到云端存储
              </CardDescription>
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
                onClick={handleSaveBackupConfig}
                disabled={saving}
                className="w-full"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? "保存中..." : "保存备份配置"}
              </Button>
            </CardContent>
          </Card>

          {/* 邮件通知配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="w-5 h-5" />
                邮件通知
              </CardTitle>
              <CardDescription>
                备份完成后自动发送邮件通知（支持多个收件人）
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
                  {/* 收件邮箱列表 */}
                  <div className="space-y-2">
                    <Label>收件邮箱（可添加多个）</Label>
                    
                    {emailConfig.recipients.length > 0 && (
                      <div className="space-y-2">
                        {emailConfig.recipients.map((email, index) => (
                          <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                            <Mail className="w-4 h-4 text-gray-400" />
                            <span className="flex-1 text-sm">{email}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeRecipient(index)}
                              className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <div className="flex gap-2">
                      <Input
                        type="email"
                        placeholder="输入邮箱地址"
                        value={newRecipient}
                        onChange={(e) => setNewRecipient(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addRecipient())}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={addRecipient}
                        disabled={!newRecipient.trim()}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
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
                    <p className="text-xs text-gray-500">QQ邮箱使用 smtp.qq.com，端口465</p>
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
                      <Label htmlFor="smtp-pass">授权码</Label>
                      <Input
                        id="smtp-pass"
                        type="password"
                        placeholder="QQ邮箱授权码"
                        value={emailConfig.smtpPass}
                        onChange={(e) => 
                          setEmailConfig(prev => ({ ...prev, smtpPass: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleTestEmail}
                      disabled={emailLoading || emailConfig.recipients.length === 0 || !emailConfig.smtpUser}
                    >
                      <Mail className="w-4 h-4 mr-2" />
                      {emailLoading ? "发送中..." : "发送测试邮件"}
                    </Button>
                  </div>
                  
                  <div className="p-3 bg-yellow-50 rounded-lg text-sm text-yellow-700">
                    <strong>提示：</strong>QQ邮箱需要使用授权码，不是登录密码。
                    获取方式：QQ邮箱 → 设置 → 账户 → 开启SMTP服务 → 获取授权码
                  </div>
                </>
              )}
              
              <Button
                onClick={handleSaveEmailConfig}
                disabled={saving}
                className="w-full"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? "保存中..." : "保存邮件配置"}
              </Button>
            </CardContent>
          </Card>

          {/* 数据恢复 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Upload className="w-5 h-5" />
                数据恢复
              </CardTitle>
              <CardDescription>
                上传备份文件恢复所有订单数据
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-yellow-50 rounded-lg text-sm text-yellow-700">
                <strong>注意：</strong>恢复会追加备份记录，可能产生重复记录。请先备份当前数据。
              </div>
              
              <div className="space-y-2">
                <Label>选择备份文件</Label>
                <Input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
                  disabled={restoreLoading}
                />
                <p className="text-xs text-gray-500">仅支持 .xlsx 或 .xls 格式的备份文件</p>
              </div>
              
              {restoreFile && (
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700">
                    已选择：{restoreFile.name} ({formatFileSize(restoreFile.size)})
                  </p>
                </div>
              )}
              
              <Button
                onClick={handleRestore}
                disabled={!restoreFile || restoreLoading}
                variant="destructive"
                className="w-full"
              >
                <Upload className="w-4 h-4 mr-2" />
                {restoreLoading ? "恢复中..." : "开始恢复数据"}
              </Button>
            </CardContent>
          </Card>

          {/* 备份历史记录 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="w-5 h-5" />
                备份历史
              </CardTitle>
              <CardDescription>
                查看和下载历史备份文件
              </CardDescription>
            </CardHeader>
            <CardContent>
              {historyLoading ? (
                <div className="text-center py-4 text-gray-500">加载中...</div>
              ) : backupHistory.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Database className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>暂无备份记录</p>
                  <p className="text-sm">点击上方"立即备份"按钮开始备份</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {backupHistory.map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{record.fileName}</div>
                        <div className="text-sm text-gray-500 flex items-center gap-2 flex-wrap">
                          <span>{new Date(record.createdAt).toLocaleString("zh-CN")}</span>
                          <span>•</span>
                          <span>{formatFileSize(record.fileSize)}</span>
                          {record.backupType === "scheduled" && (
                            <>
                              <span>•</span>
                              <span className="text-blue-600">自动备份</span>
                            </>
                          )}
                        </div>
                      </div>
                      {record.downloadUrl && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(record.downloadUrl, "_blank")}
                          >
                            <Download className="w-4 h-4 mr-1" />
                            下载
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                            onClick={() => handleRestoreFromUrl(record.downloadUrl, record.fileName)}
                            disabled={restoreLoading}
                          >
                            <Upload className="w-4 h-4 mr-1" />
                            恢复
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
