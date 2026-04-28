"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Edit2, Trash2, Shield } from "lucide-react";

interface Role {
  id: string;
  name: string;
  permissions: string[];
  description: string;
}

const permissionOptions = [
  { id: "read", label: "查看" },
  { id: "write", label: "新增/编辑" },
  { id: "delete", label: "删除" },
  { id: "export", label: "导出" },
  { id: "import", label: "导入" },
];

const moduleOptions = [
  { id: "afterSales", label: "售后订单" },
  { id: "return", label: "退货订单" },
  { id: "replace", label: "补寄换货" },
];

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    permissions: [] as string[],
  });

  const fetchRoles = async () => {
    try {
      const res = await fetch("/api/roles");
      const data = await res.json();
      if (data.success) {
        setRoles(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch roles:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const handleOpenDialog = (role?: Role) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        name: role.name,
        description: role.description,
        permissions: role.permissions,
      });
    } else {
      setEditingRole(null);
      setFormData({
        name: "",
        description: "",
        permissions: [],
      });
    }
    setDialogOpen(true);
  };

  const handlePermissionChange = (perm: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      permissions: checked
        ? [...prev.permissions, perm]
        : prev.permissions.filter((p) => p !== perm),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingRole ? `/api/roles?id=${editingRole.id}` : "/api/roles";
      const method = editingRole ? "PUT" : "POST";
      const body = editingRole
        ? { id: editingRole.id, ...formData }
        : formData;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (data.success) {
        setDialogOpen(false);
        fetchRoles();
      } else {
        alert(data.error || "操作失败");
      }
    } catch (error) {
      console.error("Failed to save role:", error);
      alert("操作失败");
    }
  };

  const handleDelete = async (role: Role) => {
    if (role.id === "role-admin") {
      alert("不能删除系统管理员角色");
      return;
    }
    if (!confirm(`确定要删除角色「${role.name}」吗？`)) return;

    try {
      const res = await fetch(`/api/roles?id=${role.id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        fetchRoles();
      } else {
        alert(data.error || "删除失败");
      }
    } catch (error) {
      console.error("Failed to delete role:", error);
      alert("删除失败");
    }
  };

  const getPermissionLabel = (permissions: string[]) => {
    if (permissions.includes("all")) return "全部权限";
    if (permissions.length === 0) return "无权限";
    return permissions.map((p) => {
      const opt = permissionOptions.find((o) => o.id === p);
      return opt ? opt.label : p;
    }).join("、");
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">角色管理</h1>
          <p className="text-sm text-gray-500 mt-1">管理系统中的角色和权限</p>
        </div>
        <Button onClick={() => handleOpenDialog()} className="bg-[#1E3A5F]">
          <Plus className="w-4 h-4 mr-2" />
          新增角色
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">加载中...</div>
      ) : (
        <div className="bg-white rounded-lg border">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                  角色名称
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                  权限
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                  描述
                </th>
                <th className="px-4 py-3 text-right text-sm font-medium text-gray-500">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {roles.map((role) => (
                <tr key={role.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Shield className="w-5 h-5 text-[#1E3A5F]" />
                      <span className="font-medium">{role.name}</span>
                      {role.id === "role-admin" && (
                        <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">
                          系统
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {getPermissionLabel(role.permissions)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {role.description || "-"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenDialog(role)}
                        disabled={role.id === "role-admin"}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(role)}
                        disabled={role.id === "role-admin"}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 角色编辑对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingRole ? "编辑角色" : "新增角色"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">角色名称</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="请输入角色名称"
                required
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">描述</label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="请输入角色描述"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">权限配置</label>
              <div className="space-y-3">
                {moduleOptions.map((module) => (
                  <div key={module.id} className="border rounded-lg p-3">
                    <div className="font-medium text-sm mb-2">{module.label}</div>
                    <div className="flex flex-wrap gap-4">
                      {permissionOptions.map((perm) => (
                        <label
                          key={perm.id}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <Checkbox
                            checked={formData.permissions.includes(`${module.id}:${perm.id}`)}
                            onCheckedChange={(checked) =>
                              handlePermissionChange(
                                `${module.id}:${perm.id}`,
                                checked as boolean
                              )
                            }
                          />
                          <span className="text-sm">{perm.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="border rounded-lg p-3 bg-gray-50">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={formData.permissions.includes("all")}
                      onCheckedChange={(checked) =>
                        handlePermissionChange("all", checked as boolean)
                      }
                    />
                    <span className="font-medium">全部权限</span>
                    <span className="text-xs text-gray-500">（包含所有模块的全部操作权限）</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setDialogOpen(false)}
              >
                取消
              </Button>
              <Button type="submit" className="flex-1 bg-[#1E3A5F]">
                保存
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
