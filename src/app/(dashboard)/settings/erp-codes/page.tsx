"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Pencil, Trash2, Plus, Copy, Check, Upload, Download } from "lucide-react";
import { useRef } from "react";

interface ErpCode {
  id: string;
  erp_code: string;
  name: string;
  short_name: string;
  product_type?: string;
}

export default function ErpCodesPage() {
  const [erpCodes, setErpCodes] = useState<ErpCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<ErpCode | null>(null);
  const [formData, setFormData] = useState({
    erp_code: "",
    name: "",
    short_name: "",
    product_type: "",
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchErpCodes();
  }, []);

  const fetchErpCodes = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/erp-codes");
      const data = await res.json();
      if (data.data) {
        setErpCodes(data.data);
      }
    } catch (error) {
      console.error("获取ERP编码失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCode(null);
    setFormData({ erp_code: "", name: "", short_name: "", product_type: "" });
    setDialogOpen(true);
  };

  const handleEdit = (code: ErpCode) => {
    setEditingCode(code);
    setFormData({
      erp_code: code.erp_code,
      name: code.name,
      short_name: code.short_name === code.erp_code ? "" : code.short_name,
      product_type: code.product_type || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.short_name.trim() || formData.short_name.trim() === formData.erp_code.trim()) {
      alert("请填写实际简称，简称不可与 ERP 编码相同");
      return;
    }
    try {
      if (editingCode) {
        const res = await fetch(`/api/erp-codes/${editingCode.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error("更新失败");
      } else {
        const res = await fetch("/api/erp-codes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error("创建失败");
      }
      setDialogOpen(false);
      fetchErpCodes();
    } catch (error) {
      console.error("保存失败:", error);
      alert("保存失败，请重试");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这个ERP编码吗？")) return;
    try {
      const res = await fetch(`/api/erp-codes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("删除失败");
      fetchErpCodes();
    } catch (error) {
      console.error("删除失败:", error);
      alert("删除失败，请重试");
    }
  };

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (error) {
      console.error("复制失败:", error);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch("/api/erp-codes/export");
      if (!res.ok) throw new Error("导出失败");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ERP编码.xlsx";
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("导出失败:", error);
      alert("导出失败，请重试");
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImporting(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/erp-codes/import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "导入失败");

      alert(`导入成功！共导入 ${data.count} 条记录${data.pendingShortNames ? `，其中 ${data.pendingShortNames} 条简称待补充` : ""}`);
      fetchErpCodes();
    } catch (error: any) {
      console.error("导入失败:", error);
      alert("导入失败: " + error.message);
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await fetch("/api/erp-codes/template");
      if (!res.ok) throw new Error("下载模板失败");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ERP编码导入模板.xlsx";
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("下载模板失败:", error);
      alert("下载模板失败，请重试");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ERP编码数据库</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleDownloadTemplate}>
            <Download className="w-4 h-4 mr-2" />
            下载模板
          </Button>
          <Button variant="outline" onClick={handleImportClick}>
            <Upload className="w-4 h-4 mr-2" />
            导入
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            导出
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            新增
          </Button>
        </div>
      </div>

      {/* 隐藏的文件输入框 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleImport}
      />

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px]">ERP编码</TableHead>
              <TableHead>名称</TableHead>
              <TableHead>简称</TableHead>
              <TableHead className="w-28">类型</TableHead>
              <TableHead className="w-[120px]">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  加载中...
                </TableCell>
              </TableRow>
            ) : erpCodes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              erpCodes.map((code) => (
                <TableRow key={code.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono">{code.erp_code}</span>
                      <button
                        onClick={() => handleCopy(code.erp_code, code.id)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        {copiedId === code.id ? (
                          <Check className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell>{code.name}</TableCell>
                  <TableCell>{!code.short_name || code.short_name === code.erp_code ? <span className="text-amber-600">待补充</span> : code.short_name}</TableCell>
                  <TableCell><span className={code.product_type === "主品" ? "text-blue-700 font-medium" : code.product_type === "副品" ? "text-gray-700" : "text-gray-400"}>{code.product_type || "未分类"}</span></TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(code)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(code.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCode ? "编辑ERP编码" : "新增ERP编码"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="erp_code">ERP编码</Label>
              <Input
                id="erp_code"
                value={formData.erp_code}
                onChange={(e) =>
                  setFormData({ ...formData, erp_code: e.target.value })
                }
                placeholder="例如：31.0000.20"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">名称</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="例如：黑色双键盘"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="short_name">简称</Label>
              <Input
                id="short_name"
                value={formData.short_name}
                onChange={(e) =>
                  setFormData({ ...formData, short_name: e.target.value })
                }
                placeholder="例如：黑色双键盘"
              />
            </div>
          </div>
          <div className="space-y-2 pb-3">
            <Label htmlFor="product_type">类型</Label>
            <select id="product_type" className="block h-10 w-full rounded-md border bg-white px-3 text-sm" value={formData.product_type} onChange={event => setFormData(previous => ({ ...previous, product_type: event.target.value }))}>
              <option value="">未分类</option>
              <option value="主品">主品</option>
              <option value="副品">副品</option>
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


