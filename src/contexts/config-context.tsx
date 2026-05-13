"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface ModelItem {
  name: string;
  children: string[];
}

// 售后原因：产品类型 -> 具体原因列表
interface ReasonItem {
  name: string;  // 产品类型：键盘、音箱、鼓棒、麦克风、其他
  children: string[];  // 具体售后原因
}

interface ConfigData {
  platforms: string[];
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
    { 
      name: "键盘", 
      children: ["无法开关机", "按键异响", "按键不亮灯", "充不进电", "无法连接", "失灵", "其他"]
    },
    { 
      name: "音箱", 
      children: ["无法连接", "没有声音", "充电问题", "杂音", "无法开机", "其他"]
    },
    { 
      name: "鼓棒", 
      children: ["无法连接", "失灵", "充电问题", "其他"]
    },
    { 
      name: "麦克风", 
      children: ["无法连接", "没有声音", "充电问题", "其他"]
    },
    { 
      name: "其他", 
      children: ["不喜欢", "效果不好", "颜色偏差", "损坏", "瑕疵", "外观问题", "发错货", "物流问题", "其他"]
    }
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
