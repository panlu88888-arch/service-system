import { NextResponse } from "next/server";
import { systemConfigStore } from "@/storage/database/memory-store";

// 获取邮件通知配置
export async function GET() {
  try {
    // 使用内存存储
    const configs = systemConfigStore.getAll();
    const emailConfig = configs.find((c: Record<string, unknown>) => c.id === "email_config" || c.config_key === "email_config");

    if (emailConfig && emailConfig.config_value) {
      const config = JSON.parse(emailConfig.config_value as string);
      return NextResponse.json({
        success: true,
        config: {
          enabled: config.enabled || false,
          recipients: config.recipients || (config.recipient ? [config.recipient] : []),
          smtpHost: config.smtpHost || "smtp.qq.com",
          smtpPort: config.smtpPort || 465,
          smtpUser: config.smtpUser || "",
          smtpPass: "", // 不返回密码
        },
      });
    }

    return NextResponse.json({
      success: true,
      config: {
        enabled: false,
        recipients: [],
        smtpHost: "smtp.qq.com",
        smtpPort: 465,
        smtpUser: "",
        smtpPass: "",
      },
    });
  } catch (error) {
    console.error("获取邮件配置失败:", error);
    return NextResponse.json(
      { success: false, error: "获取失败" },
      { status: 500 }
    );
  }
}

// 保存邮件通知配置
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { enabled, recipients, smtpHost, smtpPort, smtpUser, smtpPass } = body;

    const configValue = JSON.stringify({
      enabled,
      recipients: recipients || [],
      smtpHost: smtpHost || "smtp.qq.com",
      smtpPort: smtpPort || 465,
      smtpUser: smtpUser || "",
      smtpPass: smtpPass || "",
    });

    // 使用内存存储
    const existing = systemConfigStore.getAll().find((c: Record<string, unknown>) => c.id === "email_config");
    
    if (existing) {
      systemConfigStore.update("email_config", {
        config_value: configValue,
        updated_at: new Date().toISOString(),
      });
    } else {
      systemConfigStore.create({
        id: "email_config",
        config_key: "email_config",
        config_value: configValue,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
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
