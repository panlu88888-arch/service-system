import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord, updateRecord, deleteRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

// 默认配置数据
const defaultConfig = {
  platforms: [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ],
  afterSalesTypes: ["退款", "换货", "维修", "拒收退回"],
  // afterSalesReasons 使用二级结构
  afterSalesReasons: [
    { name: "七天无理由", children: [] },
    { name: "质量问题", children: ["损坏", "功能异常", "外观瑕疵"] },
    { name: "发错货", children: ["型号错误", "颜色错误", "数量错误"] },
    { name: "物流问题", children: ["未收到货", "物流延迟"] },
    { name: "其他", children: [] }
  ],
  // models 使用二级结构
  models: [
    { name: "单键盘", children: ["黑色", "白色"] },
    { name: "双键盘", children: ["黑色", "白色"] },
    { name: "M1系列", children: [] }
  ],
  defectives: ["是", "否"]
};

// 获取所有配置
export async function GET() {
  try {
    const { data: configs, error } = await queryTable("system_config", {});
    
    if (error || !configs || configs.length === 0) {
      // 如果表不存在或为空，返回默认配置
      return NextResponse.json({
        success: true,
        data: {
          platforms: defaultConfig.platforms,
          afterSalesTypes: defaultConfig.afterSalesTypes,
          afterSalesReasons: defaultConfig.afterSalesReasons,
          models: defaultConfig.models,
          defectives: defaultConfig.defectives
        }
      });
    }

    // 将数据库记录转换为对象
    const result: Record<string, unknown> = {
      platforms: [],
      afterSalesTypes: [],
      afterSalesReasons: [],
      models: [],
      defectives: []
    };

    // 用于存储 JSON 格式的配置
    let modelsJson: string | null = null;
    let afterSalesReasonsJson: string | null = null;

    configs?.forEach((item: Record<string, unknown>) => {
      const key = item.key as string;
      const value = item.value as string;
      
      if (key === "models_json") {
        // models 特殊处理，存储为 JSON
        modelsJson = value;
      } else if (key === "afterSalesReasons_json") {
        // afterSalesReasons 特殊处理，存储为 JSON
        afterSalesReasonsJson = value;
      } else if (result[key] !== undefined && Array.isArray(result[key])) {
        (result[key] as string[]).push(value);
      }
    });

    // 解析 models JSON
    if (modelsJson) {
      try {
        result.models = JSON.parse(modelsJson);
      } catch {
        // 解析失败，使用默认
        result.models = defaultConfig.models;
      }
    } else {
      result.models = defaultConfig.models;
    }

    // 解析 afterSalesReasons JSON
    if (afterSalesReasonsJson) {
      try {
        result.afterSalesReasons = JSON.parse(afterSalesReasonsJson);
      } catch {
        // 解析失败，使用默认
        result.afterSalesReasons = defaultConfig.afterSalesReasons;
      }
    } else {
      result.afterSalesReasons = defaultConfig.afterSalesReasons;
    }

    // 如果数据库为空，使用默认值并初始化
    if (configs?.length === 0) {
      await initDefaultConfig();
      return NextResponse.json({
        success: true,
        data: defaultConfig
      });
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Get config error:", error);
    return NextResponse.json({ success: true, data: defaultConfig });
  }
}

// 初始化默认配置
async function initDefaultConfig() {
  const now = new Date().toISOString();
  
  // 存储普通配置
  const simpleKeys = ["platforms", "afterSalesTypes", "defectives"];
  for (const key of simpleKeys) {
    const values = defaultConfig[key as keyof typeof defaultConfig] as string[];
    for (const value of values) {
      await insertRecord("system_config", {
        id: uuidv4(),
        key,
        value,
        created_at: now
      });
    }
  }
  
  // 单独存储 models 为 JSON
  await insertRecord("system_config", {
    id: uuidv4(),
    key: "models_json",
    value: JSON.stringify(defaultConfig.models),
    created_at: now
  });
  
  // 单独存储 afterSalesReasons 为 JSON
  await insertRecord("system_config", {
    id: uuidv4(),
    key: "afterSalesReasons_json",
    value: JSON.stringify(defaultConfig.afterSalesReasons),
    created_at: now
  });
}

// 保存配置
export async function POST(request: NextRequest) {
  try {
    const { config } = await request.json();
    const now = new Date().toISOString();

    // 获取现有配置
    const { data: existing } = await queryTable("system_config", {});
    
    // 解析现有配置，保留未传入的配置
    const configToSave: Record<string, unknown> = {};
    
    // 初始化所有可能的配置key
    const simpleKeys = ["platforms", "afterSalesTypes", "defectives"];
    
    // 从现有配置中读取未传入的配置
    const existingConfig: Record<string, string[]> = {
      platforms: [],
      afterSalesTypes: [],
      defectives: []
    };
    let existingModels: unknown[] | null = null;
    let existingAfterSalesReasons: unknown[] | null = null;
    
    existing?.forEach((item: Record<string, unknown>) => {
      const key = item.key as string;
      const value = item.value as string;
      if (key === "models_json") {
        try {
          existingModels = JSON.parse(value);
        } catch {
          existingModels = null;
        }
      } else if (key === "afterSalesReasons_json") {
        try {
          existingAfterSalesReasons = JSON.parse(value);
        } catch {
          existingAfterSalesReasons = null;
        }
      } else if (existingConfig[key] !== undefined) {
        existingConfig[key].push(value);
      }
    });

    // 合并配置：优先使用传入的值，否则使用现有值
    // 只有当传入的是非空数组时才使用，否则保留现有值
    for (const key of simpleKeys) {
      const incoming = config[key];
      if (Array.isArray(incoming) && incoming.length > 0) {
        configToSave[key] = incoming;
      } else if (existingConfig[key].length > 0) {
        configToSave[key] = existingConfig[key];
      } else {
        configToSave[key] = [];
      }
    }
    
    // models 特殊处理
    const incomingModels = config.models;
    if (Array.isArray(incomingModels) && incomingModels.length > 0) {
      configToSave.models = incomingModels;
    } else if (existingModels !== null) {
      configToSave.models = existingModels;
    } else {
      configToSave.models = [];
    }

    // afterSalesReasons 特殊处理
    const incomingReasons = config.afterSalesReasons;
    if (Array.isArray(incomingReasons) && incomingReasons.length > 0) {
      configToSave.afterSalesReasons = incomingReasons;
    } else if (existingAfterSalesReasons !== null) {
      configToSave.afterSalesReasons = existingAfterSalesReasons;
    } else {
      configToSave.afterSalesReasons = [];
    }

    // 先删除所有现有配置
    if (existing && existing.length > 0) {
      for (const item of existing) {
        await deleteRecord("system_config", { id: item.id });
      }
    }

    // 插入合并后的配置
    for (const [key, values] of Object.entries(configToSave)) {
      if (key === "models" || key === "afterSalesReasons") {
        // 这两个使用 JSON 格式存储
        const jsonKey = key === "models" ? "models_json" : "afterSalesReasons_json";
        if (Array.isArray(values)) {
          await insertRecord("system_config", {
            id: uuidv4(),
            key: jsonKey,
            value: JSON.stringify(values),
            created_at: now
          });
        }
      } else if (Array.isArray(values)) {
        // 其他数组配置逐条存储
        for (const value of values) {
          if (value && typeof value === 'string' && value.trim()) {
            await insertRecord("system_config", {
              id: uuidv4(),
              key,
              value: value.trim(),
              created_at: now
            });
          }
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Save config error:", error);
    return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
  }
}
