"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, ArrowRight, Loader2, FileX } from "lucide-react";

interface AfterSalesOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  after_sales_type: string | null;
  after_sales_reason: string | null;
  return_logistics_no: string | null;
  special_note: string | null;
  model: string | null;
  defective: string | null;
  delivery_time: string | null;
  recorder: string | null;
  customer_service_note: string | null;
  created_at: string;
  updated_at: string;
}

interface ImportFromAfterSalesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (order: Partial<AfterSalesOrder>) => void;
}

export function ImportFromAfterSalesDialog({
  open,
  onOpenChange,
  onImport,
}: ImportFromAfterSalesDialogProps) {
  const [searchInput, setSearchInput] = useState("");
  const [orders, setOrders] = useState<AfterSalesOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<AfterSalesOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  // 重置状态
  useEffect(() => {
    if (!open) {
      setSearchInput("");
      setOrders([]);
      setSelectedOrder(null);
      setSearched(false);
    }
  }, [open]);

  const handleSearch = async () => {
    if (!searchInput.trim()) return;

    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/after-sales/lookup?keyword=${encodeURIComponent(searchInput.trim())}`);
      const data = await res.json();
      if (data.success) {
        setOrders(data.orders || []);
        setSelectedOrder(null);
      } else {
        alert(data.error || "搜索失败");
        setOrders([]);
      }
    } catch (error) {
      console.error("Search failed:", error);
      alert("搜索失败");
      setOrders([]);
    }
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleImport = () => {
    if (selectedOrder) {
      onImport(selectedOrder);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="w-5 h-5 text-blue-600" />
            从售后订单导入
          </DialogTitle>
        </DialogHeader>

        {/* 搜索框 */}
        <div className="mb-4">
          <div className="flex gap-2 mb-2">
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入订单编号、手机号、姓名、退回物流单号或备注关键词"
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={loading || !searchInput.trim()}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-gray-500">
            支持搜索：订单号、手机号、姓名、退回物流单号、备注
          </p>
        </div>

        {/* 搜索结果 */}
        <div className="flex-1 overflow-y-auto border rounded-lg">
          {!searched && orders.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              输入关键词后点击搜索
            </div>
          ) : searched && orders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <FileX className="w-8 h-8 mx-auto mb-2 opacity-50" />
              未找到匹配的订单
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-500 w-8"></th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">订单编号</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">客户姓名</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">型号</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">副品</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">售后类型</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className={`hover:bg-blue-50 cursor-pointer ${
                      selectedOrder?.id === order.id ? "bg-blue-100" : ""
                    }`}
                    onClick={() => setSelectedOrder(order)}
                  >
                    <td className="px-3 py-2">
                      <input
                        type="radio"
                        checked={selectedOrder?.id === order.id}
                        onChange={() => setSelectedOrder(order)}
                        className="w-4 h-4"
                      />
                    </td>
                    <td className="px-3 py-2 font-medium">{order.order_no || "-"}</td>
                    <td className="px-3 py-2">{order.customer_name || "-"}</td>
                    <td className="px-3 py-2">{order.model || "-"}</td>
                    <td className="px-3 py-2">{order.defective || "-"}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        order.after_sales_type === "退货" ? "bg-orange-100 text-orange-700" :
                        order.after_sales_type === "换货" ? "bg-blue-100 text-blue-700" :
                        order.after_sales_type === "维修" ? "bg-green-100 text-green-700" :
                        "bg-gray-100 text-gray-700"
                      }`}>
                        {order.after_sales_type || "-"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 选中订单预览 */}
        {selectedOrder && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <div className="text-sm font-medium text-gray-700 mb-2">已选订单信息：</div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div>订单编号：<span className="font-medium">{selectedOrder.order_no || "-"}</span></div>
              <div>客户姓名：<span className="font-medium">{selectedOrder.customer_name || "-"}</span></div>
              <div>联系电话：<span className="font-medium">{selectedOrder.phone || "-"}</span></div>
              <div>平台：<span className="font-medium">{selectedOrder.platform || "-"}</span></div>
              <div>产品型号：<span className="font-medium">{selectedOrder.model || "-"}</span></div>
              <div>售后类型：<span className="font-medium">{selectedOrder.after_sales_type || "-"}</span></div>
              <div>价格：<span className="font-medium">{selectedOrder.price || "-"}</span></div>
              <div>副品：<span className="font-medium">{selectedOrder.defective || "-"}</span></div>
              <div>退回物流：<span className="font-medium">{selectedOrder.return_logistics_no || "-"}</span></div>
              <div className="col-span-3">收货地址：{selectedOrder.address || "-"}</div>
              <div className="col-span-3">备注：{selectedOrder.special_note || "-"}</div>
              <div className="col-span-3">客服备注：{selectedOrder.customer_service_note || "-"}</div>
            </div>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3 pt-4 border-t">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            onClick={handleImport}
            disabled={!selectedOrder}
            className="flex-1 bg-[#1E3A5F]"
          >
            <ArrowRight className="w-4 h-4 mr-2" />
            导入订单
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
