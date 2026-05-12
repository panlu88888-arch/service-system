import { NextResponse } from "next/server";
import { systemConfigStore } from "@/storage/database/memory-store";
import { testEmailConnection } from "@/lib/email-sender";

// 测试邮件发送
export async function POST(request: Request) {
  try {
    const body = await request.json();
    let { smtpHost, smtpPort, smtpUser, smtpPass, recipients } = body;

    // 如果没有提供完整配置，从存储中获取
    if (!smtpUser || !smtpPass || !recipients?.length) {
      const configs = systemConfigStore.getAll();
      const emailConfig = configs.find((c: Record<string, unknown>) => c.id === "email_config" || c.config_key === "email_config");

      if (emailConfig?.config_value) {
        const savedConfig = JSON.parse(emailConfig.config_value as string);
        smtpHost = smtpHost || savedConfig.smtpHost || "smtp.qq.com";
        smtpPort = smtpPort || savedConfig.smtpPort || 465;
        smtpUser = smtpUser || savedConfig.smtpUser;
        smtpPass = smtpPass || savedConfig.smtpPass;
        recipients = recipients?.length ? recipients : (savedConfig.recipients || (savedConfig.recipient ? [savedConfig.recipient] : []));
      }
    }

    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        { success: false, error: "请先配置发件邮箱和授权码" },
        { status: 400 }
      );
    }

    if (!recipients || recipients.length === 0) {
      return NextResponse.json(
        { success: false, error: "请配置收件邮箱" },
        { status: 400 }
      );
    }

    console.log(`[邮件测试] 开始测试邮件配置: ${smtpUser} -> ${(recipients as string[]).join(", ")}`);

    // 发送测试邮件
    const result = await testEmailConnection({
      smtpHost: smtpHost || "smtp.qq.com",
      smtpPort: smtpPort || 465,
      smtpUser,
      smtpPassword: smtpPass,
      fromEmail: smtpUser,
      toEmail: recipients as string[],
    });

    if (result.success) {
      console.log(`[邮件测试] 发送成功`);
      return NextResponse.json({
        success: true,
        message: `测试邮件已发送至 ${(recipients as string[]).join(", ")}`,
      });
    } else {
      console.log(`[邮件测试] 发送失败: ${result.error}`);
      
      // 解析常见错误
      let errorMessage = result.error || "发送失败";
      if (errorMessage.includes("Invalid login")) {
        errorMessage = "邮箱账号或授权码错误，请检查SMTP用户名和密码";
      } else if (errorMessage.includes("ENOTFOUND") || errorMessage.includes("EAI_AGAIN")) {
        errorMessage = "SMTP服务器地址无法解析，请检查网络连接";
      } else if (errorMessage.includes("ECONNREFUSED")) {
        errorMessage = "SMTP服务器连接被拒绝，请检查端口号是否正确";
      } else if (errorMessage.includes("ETIMEDOUT")) {
        errorMessage = "连接超时，请检查网络或SMTP服务器地址";
      }
      
      return NextResponse.json(
        { success: false, error: errorMessage },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[邮件测试] 发送异常:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "发送失败" },
      { status: 500 }
    );
  }
}
