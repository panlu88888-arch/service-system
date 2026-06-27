"use client";

import { useState, useEffect } from "react";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Loader2,
  X,
  Copy,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface CustomerAccount {
  id: number;
  shop_name: string;
  account: string;
  password: string | null;
  phone: string | null;
  login_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export default function CustomerAccountsPage() {
  const [accounts, setAccounts] = useState<CustomerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<CustomerAccount | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // 表单数据
  const [formData, setFormData] = useState({
    shop_name: "",
    account: "",
    password: "",
    phone: "",
    login_url: "",
    notes: "",
  });

  useEffect(() => {
    fetchAccounts();
  }, [search]);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);

      const res = await fetch(`/api/customer-accounts?${params}`);
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setAccounts(data.data || []);
    } catch (error) {
      console.error("获取客户账号失败:", error);
      toast.error("获取数据失败");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setCurrentAccount(null);
    setFormData({
      shop_name: "",
      account: "",
      password: "",
      phone: "",
      login_url: "",
      notes: "",
    });
    setDialogOpen(true);
  };

  const handleEdit = (account: CustomerAccount) => {
    setCurrentAccount(account);
    setFormData({
      shop_name: account.shop_name,
      account: account.account,
      password: account.password || "",
      phone: account.phone || "",
      login_url: account.login_url || "",
      notes: account.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.shop_name || !formData.account) {
      toast.error("店铺名称和客服账号为必填项");
      return;
    }

    try {
      setSaving(true);
      const isEdit = !!currentAccount;
      const url = "/api/customer-accounts";
      const method = isEdit ? "PUT" : "POST";

      const body = isEdit
        ? { id: currentAccount.id, ...formData }
        : formData;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success(isEdit ? "更新成功" : "新增成功");
      setDialogOpen(false);
      fetchAccounts();
    } catch (error) {
      console.error("保存失败:", error);
      toast.error("保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (account: CustomerAccount) => {
    setCurrentAccount(account);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!currentAccount) return;

    try {
      setDeleting(true);
      const res = await fetch(
        `/api/customer-accounts?id=${currentAccount.id}`,
        { method: "DELETE" }
      );

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success("删除成功");
      setDeleteDialogOpen(false);
      setCurrentAccount(null);
      fetchAccounts();
    } catch (error) {
      console.error("删除失败:", error);
      toast.error("删除失败");
    } finally {
      setDeleting(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label}已复制`);
  };

  return (
    <div className="p-6 space-y-4">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">客户账号管理</h1>
        <Button onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-2" />
          新增账号
        </Button>
      </div>

      {/* 搜索框 */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="搜索店铺名称、账号、手机号..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* 数据表格 */}
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  店铺名称
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  客服账号
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  密码
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  手机号
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  登录链接
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  备注
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                    加载中...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    暂无数据
                  </td>
                </tr>
              ) : (
                accounts.map((account) => (
                  <tr key={account.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">
                      {account.shop_name}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span>{account.account}</span>
                        <button
                          onClick={() =>
                            copyToClipboard(account.account, "账号")
                          }
                          className="text-gray-400 hover:text-blue-500"
                          title="复制账号"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {account.password ? (
                        <div className="flex items-center gap-2">
                          <span>••••••</span>
                          <button
                            onClick={() =>
                              copyToClipboard(account.password || "", "密码")
                            }
                            className="text-gray-400 hover:text-blue-500"
                            title="复制密码"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {account.phone ? (
                        <div className="flex items-center gap-2">
                          <span>{account.phone}</span>
                          <button
                            onClick={() =>
                              copyToClipboard(account.phone || "", "手机号")
                            }
                            className="text-gray-400 hover:text-blue-500"
                            title="复制手机号"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {account.login_url ? (
                        <a
                          href={account.login_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-600 flex items-center gap-1"
                        >
                          <span className="truncate max-w-[150px]">
                            {account.login_url}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                        </a>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate">
                      {account.notes || "-"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(account)}
                          className="text-blue-500 hover:text-blue-600"
                          title="编辑"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(account)}
                          className="text-red-500 hover:text-red-600"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 新增/编辑弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {currentAccount ? "编辑账号" : "新增账号"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-1 block">
                店铺名称 <span className="text-red-500">*</span>
              </label>
              <Input
                value={formData.shop_name}
                onChange={(e) =>
                  setFormData({ ...formData, shop_name: e.target.value })
                }
                placeholder="请输入店铺名称"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">
                客服账号 <span className="text-red-500">*</span>
              </label>
              <Input
                value={formData.account}
                onChange={(e) =>
                  setFormData({ ...formData, account: e.target.value })
                }
                placeholder="请输入客服账号"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">密码</label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                placeholder="请输入密码"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">手机号</label>
              <Input
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                placeholder="请输入手机号"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">
                登录链接
              </label>
              <Input
                value={formData.login_url}
                onChange={(e) =>
                  setFormData({ ...formData, login_url: e.target.value })
                }
                placeholder="请输入登录链接"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">备注</label>
              <Input
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                placeholder="请输入备注"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认弹窗 */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="py-4">
            确定要删除 <strong>{currentAccount?.shop_name}</strong> 的账号记录吗？
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
