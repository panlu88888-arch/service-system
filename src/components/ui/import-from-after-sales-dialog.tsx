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
import { Search, Loader2, ArrowRight } from "lucide-react";

interface AfterSalesOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  afterSalesType: string;
  afterSalesReason: string;
  model: string;
  defective: string;
  recorder: string;
}

interface ImportFromAfterSalesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (order: AfterSalesOrder) => void;
}

export default function ImportFromAfterSalesDialog({
  open,
  onOpenChange,
  onImport,
}: ImportFromAfterSalesDialogProps) {
  const [searchInput, setSearchInput] = useState("");
  const [orders, setOrders] = useState<AfterSalesOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<AfterSalesOrder | null>(null);

  useEffect(() => {
    if (!open) {
      setSearchInput("");
      setOrders([]);
      setSelectedOrder(null);
    }
  }, [open]);

  const handleSearch = async () => {
    if (!searchInput.trim()) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/after-sales/lookup?orderNo=${encodeURIComponent(searchInput)}`);
      const data = await res.json();
      if (data.success) {
        setOrders(data.orders);
      } else {
        alert(data.error || "搜索失败");
      }
    } catch (error) {
      console.error("Search failed:", error);
      alert("搜索失败");
    }
    setLoading(false);
  };

  const handleImport = () => {
    if (selectedOrder) {
      onImport(selectedOrder);
      onOpenChange(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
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
        <div className="flex gap-2 mb-4">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入订单编号搜索售后订单"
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

        {/* 搜索结果 */}
        <div className="flex-1 overflow-y-auto border rounded-lg">
          {orders.length === 0 && searchInput && !loading ? (
            <div className="text-center py-8 text-gray-500">
              未找到匹配的订单
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              输入订单编号后点击搜索
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-500 w-8"></th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">订单编号</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">客户姓名</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">型号</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">售后类型</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-500">副品</th>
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
                    <td className="px-3 py-2 font-medium">{order.orderNo}</td>
                    <td className="px-3 py-2">{order.customerName}</td>
                    <td className="px-3 py-2">{order.model || "-"}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        order.afterSalesType === "退货" ? "bg-orange-100 text-orange-700" :
                        order.afterSalesType === "换货" ? "bg-blue-100 text-blue-700" :
                        order.afterSalesType === "维修" ? "bg-green-100 text-green-700" :
                        "bg-gray-100 text-gray-700"
                      }`}>
                        {order.afterSalesType}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {order.defective === "是" ? (
                        <span className="px-2 py-0.5 rounded text-xs bg-red-100 text-red-700">是</span>
                      ) : (
                        <span className="text-gray-400">否</span>
                      )}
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
              <div>订单编号：<span className="font-medium">{selectedOrder.orderNo}</span></div>
              <div>客户姓名：<span className="font-medium">{selectedOrder.customerName}</span></div>
              <div>联系电话：<span className="font-medium">{selectedOrder.phone}</span></div>
              <div>购货平台：<span className="font-medium">{selectedOrder.platform}</span></div>
              <div>产品型号：<span className="font-medium">{selectedOrder.model || "-"}</span></div>
              <div>售后类型：<span className="font-medium">{selectedOrder.afterSalesType}</span></div>
              <div className="col-span-3">收货地址：{selectedOrder.address}</div>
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
