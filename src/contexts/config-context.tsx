"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { PlatformMapping } from "@/lib/platform-mappings";

interface ModelItem {
  name: string;
  children: string[];
  erpCode?: string | string[];
  childErpCodes?: (string | string[])[];
}

// 三级分类项
export interface ReasonGrandChild {
  name: string;
}

// 二级分类项
export interface ReasonChild {
  name: string;
  children?: ReasonGrandChild[]; // 三级分类
}

// 一级分类项
export interface ReasonItem {
  name: string;
  children: ReasonChild[]; // 二级分类
}

interface ConfigData {
  platforms: string[];
  platformMappings?: PlatformMapping[];
  afterSalesTypes: string[];
  afterSalesReasons: ReasonItem[];
  models: ModelItem[];
  defectives: string[];
}

interface ConfigContextType {
  config: ConfigData | null;
  loading: boolean;
  refresh: () => void;
}

const ConfigContext = createContext<ConfigContextType>({
  config: null,
  loading: true,
  refresh: () => {},
});

// 默认配置
const defaultConfig: ConfigData = {
  platforms: [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ],
  afterSalesTypes: ["退款", "换货", "维修", "拒收退回"],
  afterSalesReasons: [
    { name: "七天无理由", children: [] },
    { name: "质量问题", children: [
      { name: "损坏", children: [] },
      { name: "功能异常", children: [] },
      { name: "外观瑕疵", children: [] }
    ] },
    { name: "发错货", children: [
      { name: "型号错误", children: [] },
      { name: "颜色错误", children: [] },
      { name: "数量错误", children: [] }
    ] },
    { name: "物流问题", children: [
      { name: "未收到货", children: [] },
      { name: "物流延迟", children: [] }
    ] },
    { name: "其他", children: [] }
  ],
  models: [
    { name: "单键盘", children: ["黑色", "白色"] },
    { name: "双键盘", children: ["黑色", "白色"] },
    { name: "M1系列", children: [] }
  ],
  defectives: ["是", "否"]
};

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success) {
        setConfig(data.data);
      } else {
        setConfig(defaultConfig);
      }
    } catch (error) {
      console.error("Failed to fetch config:", error);
      setConfig(defaultConfig);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  return (
    <ConfigContext.Provider value={{ config, loading, refresh: fetchConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const context = useContext(ConfigContext);
  if (!context) {
    throw new Error("useConfig must be used within ConfigProvider");
  }
  return context;
}

// 导出默认配置供静态使用
export { defaultConfig };
