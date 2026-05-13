"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Upload, Image as ImageIcon, Clipboard } from "lucide-react";
import { defectiveOptions as defaultDefectiveOptions, formatPrice, convertDefectivesToOptions } from "@/config/options";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { DefectiveSelect } from "@/components/ui/defective-select";
import { ModelSelect } from "@/components/ui/model-select";
import { ReasonSelect } from "@/components/ui/reason-select";
import { useConfig } from "@/contexts/config-context";
import type { ReasonChild } from "@/contexts/config-context";

interface SmartInputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (data?: Record<string, string>) => void;
  mode?: "direct" | "return"; // direct: 直接保存到售后订单, return: 仅返回数据
  autoApply?: boolean; // 是否识别后自动应用数据（无需点击应用按钮）
  defaultData?: Record<string, string>; // 默认数据
}

export default function SmartInputDialog({ 
  open, 
  onOpenChange, 
  onSuccess, 
  mode = "direct",
  autoApply = false,
  defaultData = {}
}: SmartInputDialogProps) {
  const { config } = useConfig();
  const [activeTab, setActiveTab] = useState("text");
  const [textInput, setTextInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractedData, setExtractedData] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pasteAreaRef = useRef<HTMLDivElement>(null);

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => {
      // 检查是否有三级分类
      const hasChildren = child.children && Array.isArray(child.children) && child.children.length > 0;
      return {
        label: typeof child === 'string' ? child : child.name,
        value: typeof child === 'string' ? child : child.name,
        children: hasChildren ? child.children?.map(subChild => ({
          label: typeof subChild === 'string' ? subChild : subChild.name,
          value: typeof subChild === 'string' ? subChild : subChild.name
        })) : undefined
      };
    })
  })) || [];

  // 将 config.defectives 转换为 DefectiveSelect 需要的格式
  const defectiveOptions = convertDefectivesToOptions(config?.defectives || []);

  // 从配置获取动态选项
  const platformOptions = config?.platforms || [];
  const afterSalesTypeOptions = config?.afterSalesTypes || [];

  // 系统当前日期（可选择）
  const systemDate = new Date().toISOString().split("T")[0];

  // 处理图片文件
  const handleImageFile = useCallback(async (file: File) => {
    setUploadingImage(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        // API 现在返回公网可访问的签名 URL，直接使用
        setLocalImageUrl(data.url);
        setImageUrl(data.url);
      } else {
        console.error("Upload failed:", data.error);
        alert("图片上传失败，请重试");
      }
    } catch (error) {
      console.error("Upload failed:", error);
    }
    setUploadingImage(false);
  }, []);

  // 文件上传处理
  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleImageFile(file);
  }, [handleImageFile]);

  // 监听粘贴事件
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      // 检查是否在智能录入对话框内
      const dialog = document.querySelector('[data-smart-input-dialog="true"]');
      if (!dialog && !document.querySelector(".smart-input-area")) return;
      
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          e.stopPropagation();
          
          // 尝试多种方式获取文件
          let file = item.getAsFile();
          
          // 如果 getAsFile 返回 null，尝试读取为 blob
          if (!file) {
            const blob = item.getAsFile();
            if (blob) {
              // 从 blob 创建文件
              file = new File([blob], `pasted-image-${Date.now()}.png`, { type: item.type });
            }
          }
          
          // 如果还是获取不到，尝试从 clipboardData 读取
          if (!file) {
            const clipboardImage = e.clipboardData?.getData("image/png");
            if (clipboardImage) {
              // 将 base64 转换为 blob
              const res = await fetch(clipboardImage);
              const blob = await res.blob();
              file = new File([blob], `pasted-image-${Date.now()}.png`, { type: "image/png" });
            }
          }
          
          if (file) {
            await handleImageFile(file);
          } else {
            console.error("无法从剪贴板获取图片");
          }
          return;
        }
      }
    };

    document.addEventListener("paste", handlePaste, true); // 使用捕获阶段
    return () => document.removeEventListener("paste", handlePaste, true);
  }, [handleImageFile]);

  // 拖拽处理
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      await handleImageFile(file);
    }
  };

  const handleExtract = async () => {
    if (activeTab === "text" && !textInput.trim()) {
      alert("请输入订单文本内容");
      return;
    }
    if (activeTab === "image" && !imageUrl.trim()) {
      alert("请提供图片URL或上传图片");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/smart-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: activeTab === "text" ? textInput : null,
          imageUrl: activeTab === "image" ? imageUrl : null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.rawText) {
          setExtractedData({ _raw: data.data });
        } else {
          setExtractedData(data.data || {});
        }
        // autoApply 模式：识别成功后自动应用数据
        if (autoApply && data.data && Object.keys(data.data).length > 0) {
          onSuccess(data.data);
          onOpenChange(false);
          setTextInput("");
          setImageUrl("");
          setExtractedData({});
        }
      } else {
        alert(data.error || "识别失败");
      }
    } catch (error) {
      console.error("Extract failed:", error);
      alert("识别失败，请重试");
    }
    setLoading(false);
  };

  // 保存订单（mode=return 时仅返回数据，mode=direct 时保存到数据库）
  const handleSave = async () => {
    // 验证必填项
    const afterSalesType = extractedData.afterSalesType || "";
    const afterSalesReason = extractedData.afterSalesReason || "";

    if (!afterSalesType || afterSalesType.trim() === "") {
      alert("请填写售后类型");
      return;
    }
    if (!afterSalesReason || afterSalesReason.trim() === "") {
      alert("请填写售后原因");
      return;
    }

    // mode=return 时，仅返回数据不保存
    if (mode === "return") {
      onSuccess(extractedData);
      setTextInput("");
      setImageUrl("");
      setLocalImageUrl("");
      setExtractedData({});
      setActiveTab("text");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/after-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...extractedData,
          // 使用系统日期
          date: extractedData.date || systemDate,
        }),
      });

      if (res.ok) {
        onSuccess();
        setTextInput("");
        setImageUrl("");
        setLocalImageUrl("");
        setExtractedData({});
        setActiveTab("text");
      } else {
        const data = await res.json();
        alert(data.error || "保存失败");
      }
    } catch (error) {
      console.error("Save failed:", error);
      alert("保存失败");
    }
    setLoading(false);
  };

  const handleReset = () => {
    setTextInput("");
    setImageUrl("");
    setLocalImageUrl("");
    setExtractedData({});
  };

  // 字段配置
  const fields = [
    { key: "date", label: "日期" },
    { key: "platform", label: "平台" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "退款金额" },
    { key: "afterSalesType", label: "售后类型 *", required: true },
    { key: "afterSalesReason", label: "售后原因 *", required: true },
    { key: "note", label: "备注" },
    { key: "returnLogisticsNo", label: "退回物流单号" },
    { key: "warehouseDate", label: "到仓日期" },
    { key: "model", label: "型号" },
    { key: "defective", label: "副品" },
    { key: "snCode", label: "SN码" },
  ];

  // 检查必填项是否已填写
  const isRequiredFilled = extractedData.afterSalesType?.trim() && extractedData.afterSalesReason?.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" />
            </svg>
            智能录入
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="text">文字识别</TabsTrigger>
            <TabsTrigger value="image">图片识别</TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">请输入订单文本内容</label>
              <Textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="请粘贴订单相关信息，如：日期、平台、订单号、姓名、电话、地址、价格、售后类型、售后原因等"
                className="min-h-[200px]"
              />
            </div>
            <Button onClick={handleExtract} disabled={loading || !textInput.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  识别中...
                </>
              ) : (
                "开始识别"
              )}
            </Button>
          </TabsContent>

          <TabsContent value="image" className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">图片URL</label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="请输入图片URL"
              />
            </div>

            <div className="text-center text-gray-500">或</div>

            <div>
              <label className="text-sm font-medium mb-2 block">上传/粘贴图片</label>
              <div
                ref={pasteAreaRef}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                  isDragging ? "border-blue-500 bg-blue-50" : "border-gray-300"
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="image-upload"
                  ref={fileInputRef}
                />
                <label htmlFor="image-upload" className="cursor-pointer">
                  {uploadingImage ? (
                    <Loader2 className="w-12 h-12 mx-auto text-gray-400 animate-spin" />
                  ) : localImageUrl ? (
                    <div className="relative inline-block">
                      <img src={localImageUrl} alt="Preview" className="max-h-48 mx-auto rounded" />
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setLocalImageUrl("");
                          setImageUrl("");
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex gap-4 justify-center">
                          <Upload className="w-10 h-10 text-gray-400" />
                          <Clipboard className="w-10 h-10 text-gray-400" />
                        </div>
                        <p className="text-sm text-gray-500 mt-2">点击上传、拖拽或直接粘贴图片 (Ctrl+V)</p>
                      </div>
                    </>
                  )}
                </label>
              </div>
            </div>

            <Button onClick={handleExtract} disabled={loading || !imageUrl.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  识别中...
                </>
              ) : (
                "开始识别"
              )}
            </Button>
          </TabsContent>
        </Tabs>

        {Object.keys(extractedData).length > 0 && (
          <div className="mt-4 border-t pt-4">
            <h3 className="font-medium mb-3">识别结果</h3>
            {extractedData._raw ? (
              <div className="bg-gray-50 p-4 rounded-lg whitespace-pre-wrap text-sm">
                {extractedData._raw}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {fields.map((field) => (
                  <div key={field.key}>
                    <label className="text-xs text-gray-500">
                      {field.label}
                      {field.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    {field.key === "date" ? (
                      // 日期字段可选择，默认为系统日期
                      <Input
                        type="date"
                        value={extractedData[field.key] || systemDate}
                        onChange={(e) => setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="h-8 text-sm"
                      />
                    ) : field.key === "phone" ? (
                      // 电话字段不限制长度，直接显示为可编辑文本
                      <Input
                        value={extractedData[field.key] || ""}
                        onChange={(e) => setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="h-8 text-sm"
                        placeholder="输入电话号码"
                      />
                    ) : field.key === "price" ? (
                      // 价格字段：可输入，自动保留两位小数
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={extractedData[field.key] || ""}
                        onChange={(e) => {
                          // 只允许数字和小数点
                          const val = e.target.value.replace(/[^\d.]/g, '');
                          // 确保只有一个小数点
                          const parts = val.split('.');
                          let formatted = parts[0];
                          if (parts.length > 1) {
                            formatted += '.' + parts[1].slice(0, 2);
                          }
                          setExtractedData((prev) => ({ ...prev, [field.key]: formatted }));
                        }}
                        className="h-8 text-sm"
                        placeholder="0.00"
                      />
                    ) : field.key === "platform" ? (
                      <SearchableSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={platformOptions}
                        placeholder="选择或搜索平台"
                      />
                    ) : field.key === "afterSalesType" ? (
                      <SearchableSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={afterSalesTypeOptions}
                        placeholder="选择或搜索售后类型"
                      />
                    ) : field.key === "model" ? (
                      <ModelSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={modelOptions}
                        placeholder="选择型号"
                      />
                    ) : field.key === "defective" ? (
                      <DefectiveSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={defectiveOptions}
                        placeholder="选择副品"
                      />
                    ) : field.key === "afterSalesReason" ? (
                      <ReasonSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={reasonOptions}
                        placeholder="选择售后原因"
                      />
                    ) : (
                      <Input
                        value={extractedData[field.key] || ""}
                        onChange={(e) =>
                          setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="h-8 text-sm"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 mt-4">
              <Button
                onClick={handleReset}
                variant="outline"
                className="flex-1"
              >
                重新识别
              </Button>
              <Button
                onClick={handleSave}
                disabled={loading || !extractedData.afterSalesType?.trim() || !extractedData.afterSalesReason?.trim()}
                className="flex-1 bg-[#1E3A5F]"
              >
                {mode === "return" ? "应用" : "保存订单"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
