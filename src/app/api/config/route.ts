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
  afterSalesReasons: [
    "七天无理由", "质量问题", "发错货", "损坏", "不想要了",
    "未收到货", "功能异常", "其他"
  ],
  models: [
    "单键盘-黑色", "单键盘-白色", "单键盘+音箱-黑色", "单键盘+音箱-白色",
    "双键盘-黑色", "双键盘-白色", "双键盘+音箱-黑色", "双键盘+音箱-白色",
    "一代基础款", "一代全家福", "M1系列"
  ],
  defectives: ["是", "否"]
};

// 获取所有配置
export async function GET() {
  try {
    const { data: configs, error } = await queryTable("system_config", {});
    
    if (error) {
      // 如果表不存在或出错，返回默认配置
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
    const result: Record<string, string[]> = {
      platforms: [],
      afterSalesTypes: [],
      afterSalesReasons: [],
      models: [],
      defectives: []
    };

    configs?.forEach((item: Record<string, unknown>) => {
      const key = item.key as string;
      const value = item.value as string;
      if (result[key] !== undefined) {
        result[key].push(value);
      }
    });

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
  
  for (const [key, values] of Object.entries(defaultConfig)) {
    for (const value of values) {
      await insertRecord("system_config", {
        id: uuidv4(),
        key,
        value,
        created_at: now
      });
    }
  }
}

// 保存配置
export async function POST(request: NextRequest) {
  try {
    const { config } = await request.json();
    const now = new Date().toISOString();

    // 获取现有配置
    const { data: existing } = await queryTable("system_config", {});

    // 删除现有配置
    if (existing && existing.length > 0) {
      for (const item of existing) {
        await deleteRecord("system_config", item.id);
      }
    }

    // 插入新配置
    for (const [key, values] of Object.entries(config)) {
      if (Array.isArray(values)) {
        for (const value of values) {
          if (value && value.trim()) {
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
