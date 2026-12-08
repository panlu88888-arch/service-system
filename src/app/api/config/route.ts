import { NextRequest, NextResponse } from "next/server";
import { maxReturnRateCodes, parseReturnRateScope, qualityReportScopeKey, returnRateScopeKey } from "@/lib/return-rate-scope";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { startScheduledBackup, stopScheduledBackup } from "@/lib/backup-scheduler";
import { readPlatformMappings, type PlatformMapping } from "@/lib/platform-mappings";

// 默认配置数据（数组格式，前端期望的格式）
const defaultConfig = {
  platformMappings: [] as PlatformMapping[],
  platforms: [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ],
  afterSalesTypes: ["退款", "换货", "维修", "召回"],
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
  defectives: ["是", "否"],
  backupConfig: {
    enabled: false,
    backupTime: "03:00",
    retentionDays: 30
  }
};

defaultConfig.platformMappings = readPlatformMappings(undefined, defaultConfig.platforms);

// 对象转数组格式（数据库存储的是对象，前端需要数组格式）
function convertReasonsToArray(obj: Record<string, unknown>): Array<{ name: string; children: string[] }> {
  if (Array.isArray(obj)) return obj;
  return Object.entries(obj).map(([name, children]) => ({
    name,
    children: Array.isArray(children) ? children as string[] : []
  }));
}

function convertModelsToArray(obj: Record<string, unknown>): Array<{ name: string; children: string[] }> {
  if (Array.isArray(obj)) return obj;
  return Object.entries(obj).map(([name, children]) => ({
    name,
    children: Array.isArray(children) ? children as string[] : []
  }));
}

// 获取所有配置
export async function GET(request: NextRequest) {
  const strict = request.nextUrl.searchParams.get("strict") === "1";
  try {
    const supabase = getSupabaseClient();
    console.log("[Config GET] supabase:", supabase ? "exists" : "null");
    
    if (!supabase) {
      console.log("[Config GET] Using default config (supabase not available)");
      return strict ? NextResponse.json({ success: false, error: "配置读取失败" }, { status: 503 }) : NextResponse.json({ success: true, data: defaultConfig });
    }
    
    const { data: configs, error } = await supabase
      .from("system_config")
      .select("config_key, config_value")
      .in("config_key", ["platforms", "platformMappings", "afterSalesTypes", "afterSalesReasons", "models", "defectives", "backupConfig"])
      .abortSignal(AbortSignal.timeout(5000)); // 5秒超时
    
    console.log("[Config GET] query result - data:", configs?.length, "error:", error);

    if (error) {
      console.error("Get config error:", error);
      // 网络错误时返回默认配置
      return strict ? NextResponse.json({ success: false, error: "配置读取失败" }, { status: 503 }) : NextResponse.json({ success: true, data: defaultConfig });
    }

    if (!configs || configs.length === 0) {
      console.log("[Config GET] No configs in database, using defaults");
      return strict ? NextResponse.json({ success: false, error: "配置读取失败" }, { status: 503 }) : NextResponse.json({ success: true, data: defaultConfig });
    }

    // 合并数据库配置，并转换格式
    const mergedConfig = { ...defaultConfig };
    for (const item of configs) {
      if (item.config_key === "platforms") {
        mergedConfig.platforms = item.config_value || defaultConfig.platforms;
      } else if (item.config_key === "platformMappings") {
        // Platform mappings are normalized after the other config keys are read.
      } else if (item.config_key === "afterSalesTypes") {
        mergedConfig.afterSalesTypes = item.config_value || defaultConfig.afterSalesTypes;
      } else if (item.config_key === "afterSalesReasons") {
        // 转换售后原因格式：对象 -> 数组
        mergedConfig.afterSalesReasons = convertReasonsToArray(item.config_value as Record<string, unknown>);
      } else if (item.config_key === "models") {
        // 转换型号格式：对象 -> 数组
        mergedConfig.models = convertModelsToArray(item.config_value as Record<string, unknown>);
      } else if (item.config_key === "defectives") {
        mergedConfig.defectives = item.config_value || defaultConfig.defectives;
      } else if (item.config_key === "backupConfig") {
        mergedConfig.backupConfig = item.config_value || defaultConfig.backupConfig;
      }
    }

    mergedConfig.platformMappings = readPlatformMappings(configs.find(item => item.config_key === "platformMappings")?.config_value, mergedConfig.platforms);
    return NextResponse.json({ success: true, data: mergedConfig });
  } catch (error) {
    console.error("Get config error:", error);
    return strict ? NextResponse.json({ success: false, error: "配置读取失败" }, { status: 503 }) : NextResponse.json({ success: true, data: defaultConfig });
  }
}

// 保存配置
export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const { config } = body;

    console.log("[Config POST] Received config:", JSON.stringify(config));

    if (!supabase) {
      console.error("[Config POST] Supabase not initialized");
      return NextResponse.json(
        { success: false, error: "Database not initialized" },
        { status: 500 }
      );
    }

    for (const scopeKey of [returnRateScopeKey, qualityReportScopeKey]) {
      if (config[scopeKey] === undefined) continue;
      const scope = parseReturnRateScope(config[scopeKey]);
      if (!scope) {
        return NextResponse.json({ success: false, error: `请选择 1 至 ${maxReturnRateCodes} 个 ERP 编码` }, { status: 400 });
      }
      if (scope.erpCodes) {
        const { data: codes, error } = await supabase.from("erp_codes").select("erp_code").in("erp_code", scope.erpCodes);
        if (error) throw error;
        const existingCodes = new Set(codes.map(row => row.erp_code));
        const missingCodes = scope.erpCodes.filter(code => !existingCodes.has(code));
        if (missingCodes.length) {
          return NextResponse.json({ success: false, error: `以下编码不在 ERP 编码库中：${missingCodes.join("、")}` }, { status: 400 });
        }
      }
      config[scopeKey] = scope;
    }

    if (config.platformMappings !== undefined) {
      if (!Array.isArray(config.platformMappings)) return NextResponse.json({ success: false, error: "平台配置格式错误" }, { status: 400 });
      const mappings = readPlatformMappings(config.platformMappings, []).map(row => ({ shopName: row.shopName.trim(), shortName: row.shortName.trim() }));
      const names = mappings.map(row => row.shopName.toLowerCase()).filter(Boolean);
      if (mappings.length !== config.platformMappings.length || mappings.some(row => !row.shortName || row.shopName.length > 200 || row.shortName.length > 50) || new Set(names).size !== names.length) {
        return NextResponse.json({ success: false, error: "请填写平台简称，店铺名称不能重复" }, { status: 400 });
      }
      config.platformMappings = mappings;
      config.platforms = [...new Set(mappings.map(row => row.shortName))];
    }
    // 保存各个配置项
    const configKeys = [
      "platforms",
      "platformMappings",
      "afterSalesTypes",
      "afterSalesReasons",
      "models",
      "defectives",
      "backupConfig",
      returnRateScopeKey,
      qualityReportScopeKey
    ];

    for (const key of configKeys) {
      if (config[key] !== undefined) {
        if (key === returnRateScopeKey || key === qualityReportScopeKey) {
          const { error } = await supabase.from("system_config").upsert({
            config_key: key,
            config_value: config[key],
            updated_at: new Date().toISOString(),
          }, { onConflict: "config_key" });
          if (error) throw error;
          continue;
        }
        if (key === "models" || key === "platformMappings" || key === "platforms") {
          const { data: updated, error: updateError } = await supabase.from("system_config").update({ config_value: config[key] }).eq("config_key", key).select("config_key");
          if (updateError) throw updateError;
          if (!updated?.length) {
            const { error: insertError } = await supabase.from("system_config").insert({ config_key: key, config_value: config[key] });
            if (insertError) throw insertError;
          }
          continue;
        }
        // 先删除旧记录
        await supabase
          .from("system_config")
          .delete()
          .eq("config_key", key);

        // 插入新记录
        const { error } = await supabase
          .from("system_config")
          .insert({
            config_key: key,
            config_value: config[key]
          });

        if (error) {
          console.error(`[Config POST] Error saving ${key}:`, error);
        } else {
          console.log(`[Config POST] ${key} saved successfully`);
        }
      }
    }

    if (Array.isArray(config.platformMappings)) {
      // Fill missing platform abbreviations for previously synchronized records using saved exact mappings.
      for (const row of config.platformMappings as PlatformMapping[]) {
        if (!row.shopName) continue;
        for (const missing of [null, ""]) {
          let query = supabase.from("after_sales_orders").update({ platform: row.shortName }).eq("shipping_source_shop", row.shopName).in("recorder", ["旺店通自动导入", "旺店通手动同步"]);
          query = missing === null ? query.is("platform", null) : query.eq("platform", missing);
          const { error } = await query;
          if (error) throw error;
        }
      }
    }
    // 如果备份配置有变化，重启定时任务
    if (config.backupConfig) {
      console.log("[Config POST] Restarting backup scheduler with new config");
      stopScheduledBackup();
      if (config.backupConfig.enabled) {
        startScheduledBackup(config.backupConfig);
      }
    }

    return NextResponse.json({ success: true, message: "配置保存成功" });
  } catch (error) {
    console.error("Save config error:", error);
    return NextResponse.json(
      { success: false, error: "保存失败" },
      { status: 500 }
    );
  }
}
