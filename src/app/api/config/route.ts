import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 默认配置数据
const defaultConfig = {
  platforms: [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ],
  afterSalesTypes: ["退款", "换货", "维修", "拒收退回"],
  afterSalesReasons: [
    { name: "七天无理由", children: ["不喜欢", "效果不好", "颜色偏差"] },
    { name: "质量问题", children: ["损坏", "无法使用"] },
    { name: "错发漏发", children: [] },
    { name: "尺寸问题", children: [] },
    { name: "颜色问题", children: [] }
  ],
  models: [
    { name: "单键盘", children: ["黑色", "白色", "粉色"] },
    { name: "双键盘", children: ["黑色", "白色"] },
    { name: "耳机", children: ["黑色", "白色"] }
  ],
  defectives: ["是", "否"]
};

// 获取所有配置
export async function GET() {
  try {
    const { data: configs, error } = await supabase
      .from("system_config")
      .select("config_key, config_value");

    if (error) {
      console.error("Get config error:", error);
      return NextResponse.json({ success: true, data: defaultConfig });
    }

    if (!configs || configs.length === 0) {
      // 初始化默认配置
      await initDefaultConfig();
      return NextResponse.json({ success: true, data: defaultConfig });
    }

    // 将数据库记录转换为对象
    const result: Record<string, unknown> = {
      platforms: [],
      afterSalesTypes: [],
      afterSalesReasons: [],
      models: [],
      defectives: []
    };

    configs?.forEach((item: { config_key: string; config_value: unknown }) => {
      const { config_key, config_value } = item;
      
      if (config_key === "models") {
        result.models = config_value;
      } else if (config_key === "afterSalesReasons") {
        result.afterSalesReasons = config_value;
      } else if (Array.isArray(result[config_key])) {
        result[config_key] = config_value;
      }
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Get config error:", error);
    return NextResponse.json({ success: true, data: defaultConfig });
  }
}

// 初始化默认配置
async function initDefaultConfig() {
  try {
    // 插入所有默认配置
    await supabase.from("system_config").upsert([
      { config_key: "platforms", config_value: defaultConfig.platforms, description: "购货平台配置" },
      { config_key: "afterSalesTypes", config_value: defaultConfig.afterSalesTypes, description: "售后类型配置" },
      { config_key: "models", config_value: defaultConfig.models, description: "产品型号配置" },
      { config_key: "afterSalesReasons", config_value: defaultConfig.afterSalesReasons, description: "售后原因配置" },
      { config_key: "defectives", config_value: defaultConfig.defectives, description: "副品配置" }
    ], { onConflict: "config_key" });
  } catch (error) {
    console.error("Init default config error:", error);
  }
}

// 保存配置
export async function POST(request: NextRequest) {
  try {
    const { config } = await request.json();
    
    if (!config) {
      return NextResponse.json({ success: false, error: "配置数据不能为空" }, { status: 400 });
    }

    const updates = [];

    // 处理普通配置（数组类型）
    const simpleKeys = ["platforms", "afterSalesTypes", "defectives"];
    for (const key of simpleKeys) {
      if (config[key] !== undefined) {
        updates.push({
          config_key: key,
          config_value: config[key]
        });
      }
    }

    // 处理 models（二级结构）
    if (config.models !== undefined) {
      updates.push({
        config_key: "models",
        config_value: config.models
      });
    }

    // 处理 afterSalesReasons（二级结构）
    if (config.afterSalesReasons !== undefined) {
      updates.push({
        config_key: "afterSalesReasons",
        config_value: config.afterSalesReasons
      });
    }

    // 批量更新配置
    if (updates.length > 0) {
      for (const update of updates) {
        const { error } = await supabase
          .from("system_config")
          .update({ 
            config_value: update.config_value,
            updated_at: new Date().toISOString()
          })
          .eq("config_key", update.config_key);

        if (error) {
          console.error(`Update config ${update.config_key} error:`, error);
        }
      }
    }

    return NextResponse.json({ success: true, message: "配置保存成功" });
  } catch (error) {
    console.error("Save config error:", error);
    return NextResponse.json({ success: false, error: "保存配置失败" }, { status: 500 });
  }
}
