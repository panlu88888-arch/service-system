"use client";

import { useState, useEffect } from "react";
import { 
  Search, Plus, Edit, Trash2, Download, Upload, MoreHorizontal,
  Store, Phone, MapPin, User
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface OfflineStore {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  status: string;
  remarks: string;
  created_at: string;
  updated_at: string;
}

const initialFormData = {
  name: "",
  contact_person: "",
  phone: "",
  province: "",
  city: "",
  address: "",
  status: "active",
  remarks: "",
};

export default function OfflineStorePage() {
  const [stores, setStores] = useState<OfflineStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editStore, setEditStore] = useState<OfflineStore | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [storeToDelete, setStoreToDelete] = useState<OfflineStore | null>(null);

  // 获取门店列表
  const fetchStores = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchTerm) params.append("search", searchTerm);
      if (statusFilter !== "all") params.append("status", statusFilter);
      
      const response = await fetch(`/api/database/offline-store?${params.toString()}`);
      const result = await response.json();
      
      if (result.success) {
        setStores(result.data || []);
      }
    } catch (error) {
      console.error("获取门店列表失败:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, [searchTerm, statusFilter]);

  // 打开新增对话框
  const handleAdd = () => {
    setEditStore(null);
    setFormData(initialFormData);
    setDialogOpen(true);
  };

  // 打开编辑对话框
  const handleEdit = (store: OfflineStore) => {
    setEditStore(store);
    setFormData({
      name: store.name,
      contact_person: store.contact_person || "",
      phone: store.phone || "",
      province: store.province || "",
      city: store.city || "",
      address: store.address || "",
      status: store.status || "active",
      remarks: store.remarks || "",
    });
    setDialogOpen(true);
  };

  // 保存门店
  const handleSave = async () => {
    try {
      setSaving(true);
      const url = "/api/database/offline-store";
      const method = editStore ? "PUT" : "POST";
      const body = editStore 
        ? { ...formData, id: editStore.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();
      
      if (result.success) {
        setDialogOpen(false);
        fetchStores();
      } else {
        alert(result.error || "保存失败");
      }
    } catch (error) {
      console.error("保存门店失败:", error);
      alert("保存失败");
    } finally {
      setSaving(false);
    }
  };

  // 删除门店
  const handleDelete = async () => {
    if (!storeToDelete) return;
    
    try {
      const response = await fetch(`/api/database/offline-store?id=${storeToDelete.id}`, {
        method: "DELETE",
      });
      
      const result = await response.json();
      
      if (result.success) {
        setDeleteDialogOpen(false);
        setStoreToDelete(null);
        fetchStores();
      } else {
        alert(result.error || "删除失败");
      }
    } catch (error) {
      console.error("删除门店失败:", error);
      alert("删除失败");
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 条记录吗？`)) return;
    
    try {
      const response = await fetch("/api/database/offline-store/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        setSelectedIds(new Set());
        fetchStores();
      } else {
        alert(result.error || "批量删除失败");
      }
    } catch (error) {
      console.error("批量删除失败:", error);
      alert("批量删除失败");
    }
  };

  // 全选/取消全选
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(stores.map(s => s.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  // 单个选择
  const handleSelect = (id: string, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) {
      newSet.add(id);
    } else {
      newSet.delete(id);
    }
    setSelectedIds(newSet);
  };

  return (
    <div className="bg-gray-50 min-h-full p-4">
      {/* 标题栏 */}
      <div className="bg-blue-600 text-white px-4 py-3 rounded-t-lg flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5" />
          <span className="font-medium">线下门店</span>
        </div>
        <span className="text-sm bg-blue-500 px-2 py-1 rounded">
          共 {stores.length} 家门店
        </span>
      </div>

      {/* 工具栏 */}
      <div className="bg-white border border-t-0 border-gray-200 px-4 py-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-[300px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="搜索门店名称、联系人..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="状态筛选" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="active">合作中</SelectItem>
            <SelectItem value="inactive">已停止</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 ml-auto">
          {selectedIds.size > 0 && (
            <Button variant="destructive" size="sm" onClick={handleBatchDelete}>
              <Trash2 className="h-4 w-4 mr-1" />
              删除 ({selectedIds.size})
            </Button>
          )}
          <Button onClick={handleAdd} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            新增门店
          </Button>
        </div>
      </div>

      {/* 数据表格 */}
      <div className="bg-white border border-t-0 border-gray-200 rounded-b-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="w-12">
                <Checkbox
                  checked={stores.length > 0 && selectedIds.size === stores.length}
                  onCheckedChange={handleSelectAll}
                />
              </TableHead>
              <TableHead>门店名称</TableHead>
              <TableHead>联系人</TableHead>
              <TableHead>电话</TableHead>
              <TableHead>省份</TableHead>
              <TableHead>城市</TableHead>
              <TableHead>详细地址</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>备注</TableHead>
              <TableHead className="w-16">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-gray-500">
                  加载中...
                </TableCell>
              </TableRow>
            ) : stores.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-gray-500">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              stores.map((store) => (
                <TableRow key={store.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(store.id)}
                      onCheckedChange={(checked) => handleSelect(store.id, !!checked)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{store.name}</TableCell>
                  <TableCell>{store.contact_person || "-"}</TableCell>
                  <TableCell>{store.phone || "-"}</TableCell>
                  <TableCell>{store.province || "-"}</TableCell>
                  <TableCell>{store.city || "-"}</TableCell>
                  <TableCell className="max-w-[200px] truncate" title={store.address}>
                    {store.address || "-"}
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded text-xs ${
                      store.status === "active" 
                        ? "bg-green-100 text-green-700" 
                        : "bg-gray-100 text-gray-600"
                    }`}>
                      {store.status === "active" ? "合作中" : "已停止"}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[150px] truncate" title={store.remarks}>
                    {store.remarks || "-"}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(store)}>
                          <Edit className="h-4 w-4 mr-2" />
                          编辑
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-red-600"
                          onClick={() => {
                            setStoreToDelete(store);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* 新增/编辑对话框 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editStore ? "编辑门店" : "新增门店"}</DialogTitle>
            <DialogDescription>
              {editStore ? "修改门店信息" : "添加新的线下门店"}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">门店名称 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="请输入门店名称"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">状态</Label>
                <Select 
                  value={formData.status} 
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">合作中</SelectItem>
                    <SelectItem value="inactive">已停止</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contact_person">联系人</Label>
                <Input
                  id="contact_person"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="联系人姓名"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">电话</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="联系电话"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="province">省份</Label>
                <Input
                  id="province"
                  value={formData.province}
                  onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                  placeholder="省份"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">城市</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="城市"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="address">详细地址</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="详细地址"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="remarks">备注</Label>
              <Textarea
                id="remarks"
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                placeholder="备注信息"
                rows={3}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave} disabled={saving || !formData.name}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定要删除门店"{storeToDelete?.name}"吗？此操作不可恢复。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
