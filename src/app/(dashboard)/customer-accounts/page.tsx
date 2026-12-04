"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useMemo } from "react";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Loader2,
  Copy,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Store,
  Users,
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
  platform: string | null;
  shop_name: string;
  account: string;
  password: string | null;
  phone: string | null;
  login_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ShopGroup {
  platform: string;
  shop_name: string;
  accounts: CustomerAccount[];
}

export default function CustomerAccountsPage() {
  const [accounts, setAccounts] = useState<CustomerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = usePageState("customer-accounts/page.tsx:search", "");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<CustomerAccount | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [expandedShops, setExpandedShops] = usePageState<Set<string>>("customer-accounts/page.tsx:expandedShops", new Set());

  // 表单数据
  const [formData, setFormData] = useState({
    platform: "",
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

  // 按平台+店铺分组
  const shopGroups = useMemo(() => {
    const groups: Record<string, CustomerAccount[]> = {};
    accounts.forEach((account) => {
      const key = `${account.platform || "未知平台"}|${account.shop_name}`;
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(account);
    });
    return Object.entries(groups).map(([key, accs]) => {
      const [platform, shop_name] = key.split("|");
      return { platform, shop_name, accounts: accs };
    });
  }, [accounts]);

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
      // 默认展开所有店铺
      const shops = new Set<string>(
        (data.data || []).map((a: CustomerAccount) => `${a.platform || "未知平台"}|${a.shop_name}`)
      );
      setExpandedShops(shops);
    } catch (error) {
      console.error("获取客服账号失败:", error);
      toast.error("获取数据失败");
    } finally {
      setLoading(false);
    }
  };

  const toggleShop = (key: string) => {
    setExpandedShops((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAll = () => {
    const keys = new Set(shopGroups.map((g) => `${g.platform}|${g.shop_name}`));
    setExpandedShops(keys);
  };

  const collapseAll = () => {
    setExpandedShops(new Set());
  };

  const handleAdd = (platform?: string, shopName?: string) => {
    setCurrentAccount(null);
    setFormData({
      platform: platform || "",
      shop_name: shopName || "",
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
      platform: account.platform || "",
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
        <h1 className="text-2xl font-bold">客服账号管理</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={expandAll}>
            全部展开
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll}>
            全部折叠
          </Button>
          <Button onClick={() => handleAdd()}>
            <Plus className="w-4 h-4 mr-2" />
            新增账号
          </Button>
        </div>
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

      {/* 统计信息 */}
      <div className="flex items-center gap-4 text-sm text-gray-500">
        <span>共 {shopGroups.length} 个店铺</span>
        <span>共 {accounts.length} 个账号</span>
      </div>

      {/* 店铺分组列表 */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>加载中...</span>
        </div>
      ) : shopGroups.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          暂无数据，点击"新增账号"添加
        </div>
      ) : (
        <div className="space-y-3">
          {shopGroups.map((group) => {
            const groupKey = `${group.platform}|${group.shop_name}`;
            const isExpanded = expandedShops.has(groupKey);
            return (
              <div
                key={groupKey}
                className="border rounded-lg overflow-hidden"
              >
                {/* 店铺标题栏 */}
                <div
                  className="flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 cursor-pointer"
                  onClick={() => toggleShop(groupKey)}
                >
                  <div className="flex items-center gap-3">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-500" />
                    )}
                    <Store className="w-5 h-5 text-blue-500" />
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">
                      {group.platform || "未知平台"}
                    </span>
                    <span className="font-medium text-lg">
                      {group.shop_name}
                    </span>
                    <span className="text-sm text-gray-500 flex items-center gap-1">
                      <Users className="w-4 h-4" />
                      {group.accounts.length} 个账号
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAdd(group.platform, group.shop_name);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    添加账号
                  </Button>
                </div>

                {/* 账号列表 */}
                {isExpanded && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50/50 border-b">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            客服账号
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            密码
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            手机号
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            登录链接
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            备注
                          </th>
                          <th className="px-4 py-2.5 text-left font-medium text-gray-600">
                            操作
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.accounts.map((account) => (
                          <tr
                            key={account.id}
                            className="border-b hover:bg-gray-50"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">
                                  {account.account}
                                </span>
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
                                  <span>{account.password}</span>
                                  <button
                                    onClick={() =>
                                      copyToClipboard(
                                        account.password || "",
                                        "密码"
                                      )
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
                                      copyToClipboard(
                                        account.phone || "",
                                        "手机号"
                                      )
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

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
                平台
              </label>
              <Input
                value={formData.platform}
                onChange={(e) =>
                  setFormData({ ...formData, platform: e.target.value })
                }
                placeholder="如：天猫、京东、抖音等"
              />
            </div>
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
                type="text"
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
            确定要删除 <strong>{currentAccount?.account}</strong> 的账号记录吗？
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
