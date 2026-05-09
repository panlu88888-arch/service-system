"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Plus, Trash2, Edit2, UserCheck, UserX, Save, X } from "lucide-react";
import { useRouter } from "next/navigation";

interface UserItem {
  id: string;
  username: string;
  display_name?: string;
  role: string;
  email?: string;
  is_active?: boolean;
  created_at?: string;
}

interface RoleOption {
  value: string;
  label: string;
}

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  // 新增/编辑弹窗状态
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    display_name: "",
    role: "user",
  });

  useEffect(() => {
    fetchUsers();
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    try {
      const res = await fetch("/api/roles");
      const data = await res.json();
      if (data.success && data.data) {
        const options = data.data.map((role: { id: string; name: string; description?: string }) => ({
          value: role.id,
          label: role.description || role.name,
        }));
        setRoleOptions(options);
      }
    } catch (error) {
      console.error("Failed to fetch roles:", error);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.success) {
        setUsers(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (user?: UserItem) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        username: user.username || "",
        password: "",
        display_name: user.display_name || user.username || "",
        role: user.role || "user",
      });
    } else {
      setEditingUser(null);
      setFormData({
        username: "",
        password: "",
        display_name: "",
        role: "user",
      });
    }
    setDialogOpen(true);
    setMessage(null);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingUser(null);
    setFormData({ username: "", password: "", display_name: "", role: "user" });
  };

  const handleSubmit = async () => {
    if (!formData.username) {
      setMessage({ type: "error", text: "用户名不能为空" });
      return;
    }
    if (!editingUser && !formData.password) {
      setMessage({ type: "error", text: "密码不能为空" });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users";
      const method = editingUser ? "PUT" : "POST";
      
      const bodyData: Record<string, string> = {
        username: formData.username,
        display_name: formData.display_name,
        role: formData.role,
      };
      
      // 只有填写了新密码才更新密码
      if (formData.password) {
        bodyData.password = formData.password;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData),
      });
      
      const data = await res.json();
      
      if (data.success) {
        setMessage({ type: "success", text: editingUser ? "用户更新成功" : "用户创建成功" });
        setTimeout(() => {
          handleCloseDialog();
          fetchUsers();
        }, 1000);
      } else {
        setMessage({ type: "error", text: data.error || "操作失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "操作失败，请重试" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: UserItem) => {
    if (user.username === "admin") {
      setMessage({ type: "error", text: "不能删除管理员账号" });
      return;
    }
    
    if (!confirm(`确定要删除用户 "${user.username}" 吗？`)) {
      return;
    }

    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      const data = await res.json();
      
      if (data.success) {
        setMessage({ type: "success", text: "用户删除成功" });
        fetchUsers();
      } else {
        setMessage({ type: "error", text: data.error || "删除失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "删除失败，请重试" });
    }
  };

  const handleToggleStatus = async (user: UserItem) => {
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      const data = await res.json();
      
      if (data.success) {
        fetchUsers();
      } else {
        setMessage({ type: "error", text: data.error || "操作失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "操作失败，请重试" });
    }
  };

  const getRoleLabel = (role: string) => {
    return roleOptions.find(r => r.value === role)?.label || role;
  };

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case "admin": return "bg-red-100 text-red-700";
      case "manager": return "bg-blue-100 text-blue-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="h-full bg-gray-50">
      {/* 顶部导航栏 */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push("/settings")}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <h1 className="text-xl font-semibold text-gray-800">账号管理</h1>
          </div>
          <Button onClick={() => handleOpenDialog()} className="gap-2">
            <Plus className="w-4 h-4" />
            添加账号
          </Button>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="p-6">
        {/* 消息提示 */}
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
            {message.text}
          </div>
        )}

        {/* 用户列表 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">账号列表</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : users.length === 0 ? (
              <div className="text-center py-8 text-gray-500">暂无账号</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">用户名</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">显示名称</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">角色</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">状态</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">创建时间</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-gray-600">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                              <span className="text-sm font-medium text-blue-600">
                                {user.username?.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="font-medium text-gray-800">{user.username}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-600">{user.display_name || "-"}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2 py-1 text-xs rounded-full ${getRoleBadgeClass(user.role)}`}>
                            {getRoleLabel(user.role)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-full ${user.is_active !== false ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                            {user.is_active !== false ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                正常
                              </>
                            ) : (
                              <>
                                <UserX className="w-3 h-3" />
                                已禁用
                              </>
                            )}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-500 text-sm">
                          {user.created_at ? new Date(user.created_at).toLocaleDateString("zh-CN") : "-"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenDialog(user)}
                              className="p-1.5 hover:bg-gray-100 rounded text-gray-600 transition-colors"
                              title="编辑"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {user.username !== "admin" && (
                              <>
                                <button
                                  onClick={() => handleToggleStatus(user)}
                                  className="p-1.5 hover:bg-gray-100 rounded text-gray-600 transition-colors"
                                  title={user.is_active !== false ? "禁用" : "启用"}
                                >
                                  {user.is_active !== false ? (
                                    <UserX className="w-4 h-4" />
                                  ) : (
                                    <UserCheck className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  onClick={() => handleDelete(user)}
                                  className="p-1.5 hover:bg-red-50 rounded text-red-600 transition-colors"
                                  title="删除"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* 新增/编辑弹窗 */}
      {dialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800">
                {editingUser ? "编辑账号" : "添加账号"}
              </h2>
              <button
                onClick={handleCloseDialog}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              {/* 消息提示 */}
              {message && (
                <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                  {message.text}
                </div>
              )}

              {/* 用户名 */}
              <div>
                <Label htmlFor="username" className="text-sm font-medium text-gray-700">
                  用户名 <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="请输入用户名"
                  disabled={!!editingUser}
                  className="mt-1"
                />
              </div>

              {/* 密码 */}
              <div>
                <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                  密码 {editingUser && <span className="text-gray-400 font-normal">(留空则不修改)</span>}
                  {!editingUser && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={editingUser ? "不修改请留空" : "请输入密码"}
                  className="mt-1"
                />
              </div>

              {/* 显示名称 */}
              <div>
                <Label htmlFor="display_name" className="text-sm font-medium text-gray-700">
                  显示名称
                </Label>
                <Input
                  id="display_name"
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  placeholder="请输入显示名称（选填）"
                  className="mt-1"
                />
              </div>

              {/* 角色 */}
              <div>
                <Label htmlFor="role" className="text-sm font-medium text-gray-700">
                  角色
                </Label>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {roleOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              <Button variant="outline" onClick={handleCloseDialog}>
                取消
              </Button>
              <Button onClick={handleSubmit} disabled={saving}>
                {saving ? "保存中..." : "保存"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
