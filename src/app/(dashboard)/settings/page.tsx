"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Trash2, Edit2, Shield, Check, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: { name: string } | null;
  createdAt: string;
  isActive: boolean;
}

const roles = [
  { name: "admin", label: "管理员" },
  { name: "manager", label: "经理" },
  { name: "user", label: "普通用户" },
];

export default function SettingsPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [error, setError] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/users");
      const data = await res.json();
      setUsers(data.users || []);
    } catch (err) {
      setError("获取用户列表失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这个子账号吗？")) return;
    try {
      const res = await fetch(`/api/settings/users/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        fetchUsers();
      } else {
        alert(data.error || "删除失败");
      }
    } catch (err) {
      alert("删除失败");
    }
  };

  const getRoleLabel = (roleName: string | undefined) => {
    return roles.find((r) => r.name === roleName)?.label || roleName || "未知";
  };

  const getRoleBadgeColor = (roleName: string | undefined) => {
    switch (roleName) {
      case "admin":
        return "bg-red-100 text-red-700";
      case "manager":
        return "bg-blue-100 text-blue-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-[#1E3A5F] text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-yellow-400" />
            <h1 className="text-xl font-semibold">子账号管理</h1>
          </div>
          <Button
            variant="outline"
            className="bg-white text-[#1E3A5F] border-white hover:bg-gray-100"
            onClick={() => setAddDialogOpen(true)}
          >
            <UserPlus className="w-4 h-4 mr-1" /> 新增子账号
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
            {error}
          </div>
        )}

        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead>用户名</TableHead>
                <TableHead>邮箱</TableHead>
                <TableHead>显示名称</TableHead>
                <TableHead>角色</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>创建时间</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                    加载中...
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                    暂无子账号
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.username}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.displayName || "-"}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded text-xs ${getRoleBadgeColor(user.role?.name)}`}>
                        {getRoleLabel(user.role?.name)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${
                        user.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                      }`}>
                        {user.isActive ? (
                          <><Check className="w-3 h-3" /> 启用</>
                        ) : (
                          <><X className="w-3 h-3" /> 禁用</>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString("zh-CN") : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setEditUser(user); setEditDialogOpen(true); }}
                          className="p-1 hover:bg-gray-200 rounded"
                          title="编辑"
                        >
                          <Edit2 className="w-4 h-4 text-gray-600" />
                        </button>
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-1 hover:bg-red-100 rounded"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Add Dialog */}
      <AddUserDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onSuccess={() => { fetchUsers(); setAddDialogOpen(false); }}
      />

      {/* Edit Dialog */}
      <EditUserDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        user={editUser}
        onSuccess={() => { fetchUsers(); setEditDialogOpen(false); setEditUser(null); }}
      />

      {/* System Version */}
      <div className="mt-8 pt-6 border-t border-gray-200">
        <div className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-gray-400" />
            <div>
              <div className="text-sm font-medium text-gray-700">系统版本</div>
              <div className="text-xs text-gray-500">视感科技客服数据中心系统</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-medium text-gray-900">v1.0.0</div>
            <div className="text-xs text-gray-500">最新版本</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddUserDialog({ open, onOpenChange, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    displayName: "",
    roleName: "user",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    // 验证邮箱
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setFormError("请输入有效的邮箱地址");
      return;
    }

    if (!formData.username || !formData.password) {
      setFormError("用户名和密码不能为空");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess();
      } else {
        setFormError(data.error || "创建失败");
      }
    } catch (err) {
      setFormError("创建失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>新增子账号</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm">
              {formError}
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">
              用户名 <span className="text-red-500">*</span>
            </label>
            <Input
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="输入用户名"
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">
              邮箱 <span className="text-red-500">*</span>
            </label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="example@company.com"
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">
              密码 <span className="text-red-500">*</span>
            </label>
            <Input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="输入密码"
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">显示名称</label>
            <Input
              value={formData.displayName}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
              placeholder="输入显示名称（可选）"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">角色</label>
            <select
              value={formData.roleName}
              onChange={(e) => setFormData({ ...formData, roleName: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 rounded-md"
            >
              {roles.map((role) => (
                <option key={role.name} value={role.name}>{role.label}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving} className="flex-1 bg-[#1E3A5F]">
              {saving ? "创建中..." : "创建"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ open, onOpenChange, user, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    email: "",
    displayName: "",
    password: "",
    roleName: "user",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (user) {
      setFormData({
        email: user.email || "",
        displayName: user.displayName || "",
        password: "",
        roleName: user.role?.name || "user",
        isActive: user.isActive,
      });
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    // 验证邮箱
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (formData.email && !emailRegex.test(formData.email)) {
      setFormError("请输入有效的邮箱地址");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/settings/users/${user?.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        onSuccess();
      } else {
        setFormError(data.error || "更新失败");
      }
    } catch (err) {
      setFormError("更新失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>编辑子账号</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm">
              {formError}
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">用户名</label>
            <Input value={user?.username || ""} disabled className="bg-gray-100" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">邮箱</label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="example@company.com"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">
              新密码 <span className="text-gray-400">(留空则不修改)</span>
            </label>
            <Input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="输入新密码"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">显示名称</label>
            <Input
              value={formData.displayName}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
              placeholder="输入显示名称"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">角色</label>
            <select
              value={formData.roleName}
              onChange={(e) => setFormData({ ...formData, roleName: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 rounded-md"
            >
              {roles.map((role) => (
                <option key={role.name} value={role.name}>{role.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm font-medium text-gray-700">启用账号</span>
            </label>
          </div>
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving} className="flex-1 bg-[#1E3A5F]">
              {saving ? "更新中..." : "保存"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
