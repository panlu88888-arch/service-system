"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect } from "react";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Package,
  Weight,
  Ruler,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface ProductParam {
  id: number;
  product_name: string;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  net_weight_kg: number | null;
  package_length_cm: number | null;
  package_width_cm: number | null;
  package_height_cm: number | null;
  gross_weight_kg: number | null;
  custom_params: Record<string, string>;
  created_at: string;
  updated_at: string;
}

interface CustomParam {
  key: string;
  value: string;
}

export default function ProductParamsPage() {
  const [data, setData] = useState<ProductParam[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = usePageState("product-params/page.tsx:page", 1);
  const [pageSize, setPageSize] = usePageState("product-params/page.tsx:pageSize", 20);
  const [search, setSearch] = usePageState("product-params/page.tsx:search", "");
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // 弹窗状态
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [batchDeleteDialogOpen, setBatchDeleteDialogOpen] = useState(false);

  // 表单数据
  const [formData, setFormData] = useState({
    product_name: "",
    length_cm: "",
    width_cm: "",
    height_cm: "",
    net_weight_kg: "",
    package_length_cm: "",
    package_width_cm: "",
    package_height_cm: "",
    gross_weight_kg: "",
  });
  const [customParams, setCustomParams] = useState<CustomParam[]>([]);
  const [newParamKey, setNewParamKey] = useState("");
  const [newParamValue, setNewParamValue] = useState("");

  // 获取数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        search,
      });
      const res = await fetch(`/api/product-params?${params}`);
      const json = await res.json();
      if (json.data) {
        setData(json.data);
        setTotal(json.total);
      }
    } catch (error) {
      console.error("获取数据失败:", error);
      toast.error("获取数据失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, pageSize, search]);

  // 打开新增弹窗
  const openAddDialog = () => {
    setEditingId(null);
    setFormData({
      product_name: "",
      length_cm: "",
      width_cm: "",
      height_cm: "",
      net_weight_kg: "",
      package_length_cm: "",
      package_width_cm: "",
      package_height_cm: "",
      gross_weight_kg: "",
    });
    setCustomParams([]);
    setDialogOpen(true);
  };

  // 打开编辑弹窗
  const openEditDialog = (item: ProductParam) => {
    setEditingId(item.id);
    setFormData({
      product_name: item.product_name,
      length_cm: item.length_cm?.toString() || "",
      width_cm: item.width_cm?.toString() || "",
      height_cm: item.height_cm?.toString() || "",
      net_weight_kg: item.net_weight_kg?.toString() || "",
      package_length_cm: item.package_length_cm?.toString() || "",
      package_width_cm: item.package_width_cm?.toString() || "",
      package_height_cm: item.package_height_cm?.toString() || "",
      gross_weight_kg: item.gross_weight_kg?.toString() || "",
    });
    // 转换自定义参数
    const customList: CustomParam[] = Object.entries(item.custom_params || {}).map(
      ([key, value]) => ({ key, value: value as string })
    );
    setCustomParams(customList);
    setDialogOpen(true);
  };

  // 保存
  const handleSave = async () => {
    if (!formData.product_name.trim()) {
      toast.error("产品名称不能为空");
      return;
    }

    try {
      // 将自定义参数转为对象
      const customParamsObj: Record<string, string> = {};
      customParams.forEach((p) => {
        if (p.key.trim()) {
          customParamsObj[p.key.trim()] = p.value;
        }
      });

      const body: Record<string, any> = {
        product_name: formData.product_name.trim(),
        length_cm: formData.length_cm ? parseFloat(formData.length_cm) : null,
        width_cm: formData.width_cm ? parseFloat(formData.width_cm) : null,
        height_cm: formData.height_cm ? parseFloat(formData.height_cm) : null,
        net_weight_kg: formData.net_weight_kg ? parseFloat(formData.net_weight_kg) : null,
        package_length_cm: formData.package_length_cm ? parseFloat(formData.package_length_cm) : null,
        package_width_cm: formData.package_width_cm ? parseFloat(formData.package_width_cm) : null,
        package_height_cm: formData.package_height_cm ? parseFloat(formData.package_height_cm) : null,
        gross_weight_kg: formData.gross_weight_kg ? parseFloat(formData.gross_weight_kg) : null,
        custom_params: customParamsObj,
      };

      if (editingId) {
        body.id = editingId;
      }

      const res = await fetch("/api/product-params", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = await res.json();
      if (json.success) {
        toast.success(editingId ? "修改成功" : "新增成功");
        setDialogOpen(false);
        fetchData();
      } else {
        toast.error(json.error || "操作失败");
      }
    } catch (error) {
      console.error("保存失败:", error);
      toast.error("保存失败");
    }
  };

  // 删除
  const handleDelete = async () => {
    if (!deletingId) return;

    try {
      const res = await fetch(`/api/product-params?id=${deletingId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success("删除成功");
        setDeleteDialogOpen(false);
        fetchData();
        setSelectedIds(selectedIds.filter((id) => id !== deletingId));
      } else {
        toast.error(json.error || "删除失败");
      }
    } catch (error) {
      console.error("删除失败:", error);
      toast.error("删除失败");
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;

    try {
      const res = await fetch("/api/product-params/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`成功删除 ${json.deletedCount} 条记录`);
        setBatchDeleteDialogOpen(false);
        setSelectedIds([]);
        fetchData();
      } else {
        toast.error(json.error || "删除失败");
      }
    } catch (error) {
      console.error("批量删除失败:", error);
      toast.error("批量删除失败");
    }
  };

  // 选择处理
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(data.map((item) => item.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelect = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    }
  };

  // 添加自定义参数
  const addCustomParam = () => {
    if (!newParamKey.trim()) {
      toast.error("参数名称不能为空");
      return;
    }
    setCustomParams([...customParams, { key: newParamKey.trim(), value: newParamValue }]);
    setNewParamKey("");
    setNewParamValue("");
  };

  // 删除自定义参数
  const removeCustomParam = (index: number) => {
    setCustomParams(customParams.filter((_, i) => i !== index));
  };

  // 格式化尺寸显示
  const formatDimensions = (l: number | null, w: number | null, h: number | null) => {
    if (!l && !w && !h) return "-";
    return `${l || "-"} × ${w || "-"} × ${h || "-"} cm`;
  };

  // 格式化重量显示
  const formatWeight = (weight: number | null) => {
    if (!weight) return "-";
    return `${weight} kg`;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">产品参数管理</h1>
        <div className="flex items-center gap-2">
          <Button onClick={openAddDialog}>
            <Plus className="mr-2 h-4 w-4" />
            新增产品
          </Button>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">产品总数</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
          </CardContent>
        </Card>
      </div>

      {/* 搜索和筛选 */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="搜索产品名称..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {selectedIds.length > 0 && (
          <Button
            variant="destructive"
            onClick={() => setBatchDeleteDialogOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            删除选中 ({selectedIds.length})
          </Button>
        )}

        <Select
          value={pageSize.toString()}
          onValueChange={(v) => {
            setPageSize(parseInt(v));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[100px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="20">20条/页</SelectItem>
            <SelectItem value="50">50条/页</SelectItem>
            <SelectItem value="100">100条/页</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 数据表格 */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={selectedIds.length === data.length && data.length > 0}
                  onCheckedChange={handleSelectAll}
                />
              </TableHead>
              <TableHead>产品名称</TableHead>
              <TableHead>
                <div className="flex items-center gap-1">
                  <Ruler className="h-4 w-4" />
                  产品尺寸 (cm)
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-1">
                  <Weight className="h-4 w-4" />
                  净重 (kg)
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-1">
                  <Package className="h-4 w-4" />
                  包装尺寸 (cm)
                </div>
              </TableHead>
              <TableHead>
                <div className="flex items-center gap-1">
                  <Weight className="h-4 w-4" />
                  毛重 (kg)
                </div>
              </TableHead>
              <TableHead>自定义参数</TableHead>
              <TableHead className="w-[100px]">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              data.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(item.id)}
                      onCheckedChange={(checked) => handleSelect(item.id, checked as boolean)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{item.product_name}</TableCell>
                  <TableCell>
                    {formatDimensions(item.length_cm, item.width_cm, item.height_cm)}
                  </TableCell>
                  <TableCell>{formatWeight(item.net_weight_kg)}</TableCell>
                  <TableCell>
                    {formatDimensions(
                      item.package_length_cm,
                      item.package_width_cm,
                      item.package_height_cm
                    )}
                  </TableCell>
                  <TableCell>{formatWeight(item.gross_weight_kg)}</TableCell>
                  <TableCell>
                    {Object.keys(item.custom_params || {}).length > 0
                      ? Object.entries(item.custom_params).map(([key, value]) => (
                          <Badge key={key} variant="outline" className="mr-1 mb-1">
                            {key}: {value}
                          </Badge>
                        ))
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDialog(item)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeletingId(item.id);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* 分页 */}
      {total > pageSize && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            共 {total} 条记录，第 {page} / {Math.ceil(total / pageSize)} 页
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= Math.ceil(total / pageSize)}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}

      {/* 新增/编辑弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "编辑产品参数" : "新增产品参数"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* 基本信息 */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="product_name">产品名称 *</Label>
                  <Input
                    id="product_name"
                    value={formData.product_name}
                    onChange={(e) =>
                      setFormData({ ...formData, product_name: e.target.value })
                    }
                    placeholder="请输入产品名称"
                  />
                </div>
              </div>

              {/* 产品尺寸 */}
              <div>
                <Label className="flex items-center gap-1">
                  <Ruler className="h-4 w-4" />
                  产品尺寸 (长×宽×高 cm)
                </Label>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <Input
                    placeholder="长度"
                    type="number"
                    step="0.01"
                    value={formData.length_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, length_cm: e.target.value })
                    }
                  />
                  <Input
                    placeholder="宽度"
                    type="number"
                    step="0.01"
                    value={formData.width_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, width_cm: e.target.value })
                    }
                  />
                  <Input
                    placeholder="高度"
                    type="number"
                    step="0.01"
                    value={formData.height_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, height_cm: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* 净重 */}
              <div>
                <Label htmlFor="net_weight_kg" className="flex items-center gap-1">
                  <Weight className="h-4 w-4" />
                  净重 (kg)
                </Label>
                <Input
                  id="net_weight_kg"
                  type="number"
                  step="0.001"
                  value={formData.net_weight_kg}
                  onChange={(e) =>
                    setFormData({ ...formData, net_weight_kg: e.target.value })
                  }
                  placeholder="请输入净重"
                />
              </div>

              {/* 包装尺寸 */}
              <div>
                <Label className="flex items-center gap-1">
                  <Package className="h-4 w-4" />
                  外包装尺寸 (长×宽×高 cm)
                </Label>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <Input
                    placeholder="长度"
                    type="number"
                    step="0.01"
                    value={formData.package_length_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, package_length_cm: e.target.value })
                    }
                  />
                  <Input
                    placeholder="宽度"
                    type="number"
                    step="0.01"
                    value={formData.package_width_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, package_width_cm: e.target.value })
                    }
                  />
                  <Input
                    placeholder="高度"
                    type="number"
                    step="0.01"
                    value={formData.package_height_cm}
                    onChange={(e) =>
                      setFormData({ ...formData, package_height_cm: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* 毛重 */}
              <div>
                <Label htmlFor="gross_weight_kg" className="flex items-center gap-1">
                  <Weight className="h-4 w-4" />
                  毛重 (kg)
                </Label>
                <Input
                  id="gross_weight_kg"
                  type="number"
                  step="0.001"
                  value={formData.gross_weight_kg}
                  onChange={(e) =>
                    setFormData({ ...formData, gross_weight_kg: e.target.value })
                  }
                  placeholder="请输入毛重"
                />
              </div>
            </div>

            {/* 自定义参数 */}
            <div className="space-y-4 border-t pt-4">
              <Label className="text-base font-semibold">自定义参数</Label>
              <div className="text-sm text-muted-foreground">
                可添加产品的其他参数，如材质、颜色、功率等
              </div>

              {/* 已添加的自定义参数 */}
              {customParams.length > 0 && (
                <div className="space-y-2">
                  {customParams.map((param, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={param.key}
                        onChange={(e) => {
                          const updated = [...customParams];
                          updated[index].key = e.target.value;
                          setCustomParams(updated);
                        }}
                        placeholder="参数名称"
                        className="flex-1"
                      />
                      <Input
                        value={param.value}
                        onChange={(e) => {
                          const updated = [...customParams];
                          updated[index].value = e.target.value;
                          setCustomParams(updated);
                        }}
                        placeholder="参数值"
                        className="flex-1"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCustomParam(index)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* 添加新的自定义参数 */}
              <div className="flex items-center gap-2">
                <Input
                  value={newParamKey}
                  onChange={(e) => setNewParamKey(e.target.value)}
                  placeholder="参数名称"
                  className="flex-1"
                />
                <Input
                  value={newParamValue}
                  onChange={(e) => setNewParamValue(e.target.value)}
                  placeholder="参数值"
                  className="flex-1"
                />
                <Button variant="outline" size="sm" onClick={addCustomParam}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave}>
              {editingId ? "保存" : "新增"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 单个删除确认 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除该产品参数，是否继续？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 批量删除确认 */}
      <AlertDialog open={batchDeleteDialogOpen} onOpenChange={setBatchDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认批量删除</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除选中的 {selectedIds.length} 条产品参数，是否继续？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleBatchDelete}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}