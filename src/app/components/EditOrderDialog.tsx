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

interface Order {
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
  returnLogisticsNo: string;
  specialNote: string;
  model: string;
  recorder: string;
}

interface EditOrderDialogProps {
  order: Order | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const platforms = ["天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店", "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站", "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"];
const afterSalesTypes = ["退款", "换货", "维修", "拒收退回"];

export default function EditOrderDialog({ order, onOpenChange, onSuccess }: EditOrderDialogProps) {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
        recorder: order.recorder,
      });
      setErrors({});
    }
  }, [order]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.afterSalesType || formData.afterSalesType.trim() === "") {
      newErrors.afterSalesType = "请选择售后类型";
    }
    
    if (!formData.afterSalesReason || formData.afterSalesReason.trim() === "") {
      newErrors.afterSalesReason = "请输入售后原因";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    if (!validateForm()) {
      alert("请填写必填项：售后类型和售后原因");
      return;
    }

    setLoading(true);
    try {
      await fetch(`/api/after-sales/${order.id}`, {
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

  // 移除发货时间字段
  const fields = [
    { key: "date", label: "日期", type: "date" },
    { key: "platform", label: "购货平台", type: "select" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "客户姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "价格" },
    { key: "afterSalesType", label: "售后类型 *", type: "select", required: true },
    { key: "afterSalesReason", label: "售后原因 *", required: true },
    { key: "returnLogisticsNo", label: "退回物流单号" },
    { key: "specialNote", label: "特殊备注" },
    { key: "model", label: "型号" },
    { key: "recorder", label: "录入员" },
  ];

  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>编辑订单</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium mb-1 block">
                  {field.label}
                </label>
                {field.type === "select" ? (
                  <select
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className={`w-full h-10 px-3 border rounded-md ${
                      errors[field.key || ""] ? "border-red-500" : "border-gray-300"
                    }`}
                  >
                    <option value="">请选择</option>
                    {(field.key === "platform" ? platforms : afterSalesTypes).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                ) : field.key === "recorder" ? (
                  <Input
                    type="text"
                    value={formData[field.key] || ""}
                    readOnly
                    className="bg-gray-100"
                  />
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className={errors[field.key || ""] ? "border-red-500" : ""}
                  />
                )}
                {errors[field.key || ""] && (
                  <span className="text-red-500 text-xs">{errors[field.key || ""]}</span>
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
