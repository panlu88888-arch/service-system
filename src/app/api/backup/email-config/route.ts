import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 获取邮件配置
export async function GET() {
  try {
    const supabase = getSupabaseClient();
    
    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "email_config")
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    const config = data?.config_value || {
      enabled: false,
      recipient: "",
      smtpHost: "smtp.qq.com",
      smtpPort: 465,
      smtpUser: "",
      smtpPass: "",
    };

    return NextResponse.json({
      success: true,
      config: typeof config === "string" ? JSON.parse(config) : config,
    });
  } catch (error) {
    console.error("获取邮件配置失败:", error);
    return NextResponse.json(
      { success: false, error: "获取失败" },
      { status: 500 }
    );
  }
}

// 保存邮件配置
export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    
    const { enabled, recipient, smtpHost, smtpPort, smtpUser, smtpPass } = body;

    const configValue = JSON.stringify({
      enabled: enabled || false,
      recipient: recipient || "",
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
