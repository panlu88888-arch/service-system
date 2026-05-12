import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 获取邮件配置
export async function GET() {
  try {
    const supabase = getSupabaseClient();

    const defaultConfig = {
      enabled: false,
      recipients: [],
      recipient: "", // 保留兼容旧格式
      smtpHost: "smtp.qq.com",
      smtpPort: 465,
      smtpUser: "",
      smtpPass: "",
    };

    // 如果数据库不可用，返回默认配置
    if (!supabase) {
      return NextResponse.json({
        success: true,
        config: defaultConfig,
      });
    }

    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "email_config")
      .single();

    // 网络错误或找不到记录时返回默认配置
    if (error) {
      console.log("[Email Config] Error fetching config:", error.message);
      return NextResponse.json({
        success: true,
        config: defaultConfig,
      });
    }

    const config = data?.config_value || defaultConfig;
    const parsedConfig = typeof config === "string" ? JSON.parse(config) : config;

    return NextResponse.json({
      success: true,
      config: parsedConfig,
    });
  } catch (error) {
    console.error("获取邮件配置失败:", error);
    // 网络错误时返回默认配置
    return NextResponse.json({
      success: true,
      config: {
        enabled: false,
        recipients: [],
        recipient: "",
        smtpHost: "smtp.qq.com",
        smtpPort: 465,
        smtpUser: "",
        smtpPass: "",
      },
    });
  }
}

// 保存邮件配置
export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    
    // 支持新的 recipients 数组和旧的 recipient 字符串
    const { enabled, recipients, recipient, smtpHost, smtpPort, smtpUser, smtpPass } = body;

    // 如果传入了 recipients 数组则使用，否则使用旧的 recipient
    const finalRecipients = recipients || (recipient ? [recipient] : []);

    const configValue = JSON.stringify({
      enabled: enabled || false,
      recipients: finalRecipients,
      recipient: finalRecipients.join(","), // 兼容旧格式
      smtpHost: smtpHost || "smtp.qq.com",
      smtpPort: smtpPort || 465,
      smtpUser: smtpUser || "",
      smtpPass: smtpPass || "",
    });

    // 使用 upsert 保存配置
    const { error } = await supabase
      .from("system_config")
      .upsert(
        {
          id: "email_config",
          config_key: "email_config",
          config_value: configValue,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      message: enabled ? "邮件通知已启用" : "邮件通知已禁用",
    });
  } catch (error) {
    console.error("保存邮件配置失败:", error);
    return NextResponse.json(
      { success: false, error: "保存失败" },
      { status: 500 }
    );
  }
}
