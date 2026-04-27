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
import { Loader2 } from "lucide-react";
import { Order } from "@/types/order";

interface EditOrderDialogProps {
  order: Order | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const fields = [
  { key: "date", label: "日期", type: "date" },
  { key: "platform", label: "购货平台" },
  { key: "orderNo", label: "订单编号" },
  { key: "customerName", label: "客户姓名" },
  { key: "phone", label: "电话" },
  { key: "address", label: "地址" },
  { key: "price", label: "价格" },
  { key: "afterSalesType", label: "售后类型" },
  { key: "afterSalesReason", label: "售后原因" },
  { key: "returnLogisticsNo", label: "退回物流单号" },
  { key: "specialNote", label: "特殊备注" },
  { key: "model", label: "型号" },
  { key: "deliveryTime", label: "发货时间" },
];

const afterSalesTypes = ["退款", "换货", "维修", "拒收退回"];
const platforms = ["天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店", "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站", "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"];

export default function EditOrderDialog({ order, onOpenChange, onSuccess }: EditOrderDialogProps) {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (order) {
      setFormData({
        date: order.date,
        platform: order.platform,
        orderNo: order.orderNo,
        customerName: order.customerName,
        phone: order.phone,
        address: order.address,
        price: order.price,
        afterSalesType: order.afterSalesType,
        afterSalesReason: order.afterSalesReason,
        returnLogisticsNo: order.returnLogisticsNo,
        specialNote: order.specialNote,
        model: order.model,
        deliveryTime: order.deliveryTime,
      });
    }
  }, [order]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    setLoading(true);
    try {
      await fetch(`/api/orders/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      onSuccess();
    } catch (error) {
      console.error("Update failed:", error);
      alert("更新失败");
    }
    setLoading(false);
  };

  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>编辑订单</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.slice(0, 8).map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium mb-1 block">{field.label}</label>
                {field.key === "afterSalesType" ? (
                  <select
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">请选择</option>
                    {afterSalesTypes.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                ) : field.key === "platform" ? (
                  <select
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">请选择</option>
                    {platforms.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {fields.slice(8).map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium mb-1 block">{field.label}</label>
                {field.key === "platform2" ? (
                  <select
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full h-10 px-3 border border-gray-300 rounded-md"
                  >
                    <option value="">请选择</option>
                    {platforms.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 bg-[#1E3A5F]">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  更新中...
                </>
              ) : (
                "保存修改"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
