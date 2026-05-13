import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 测试邮件发送
export async function POST(request: NextRequest) {
  try {
    let config: {
      smtpHost?: string;
      smtpPort?: number;
      smtpUser?: string;
      smtpPass?: string;
      recipients?: string[];
      recipient?: string;
    } = {};
    
    // 尝试从请求体获取配置
    try {
      const body = await request.json();
      if (body && Object.keys(body).length > 0) {
        config = body;
      }
    } catch {
      // 请求体为空，从数据库读取
    }
    
    // 如果请求体没有配置，从数据库读取
    if (!config.smtpHost || !config.smtpUser) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from("system_config")
        .select("config_value")
        .eq("config_key", "email_config")
        .single();
      
      if (error || !data) {
        return NextResponse.json(
          { success: false, error: "未找到邮件配置，请先保存邮件设置" },
          { status: 400 }
        );
      }
      
      config = typeof data.config_value === "string" 
        ? JSON.parse(data.config_value) 
        : data.config_value;
    }
    
    const { smtpHost, smtpPort, smtpUser, smtpPass, recipient, recipients } = config;

    // 支持多个收件人
    const toEmails = recipients && recipients.length > 0 
      ? recipients 
      : (recipient ? recipient.split(",").map((s: string) => s.trim()) : []);

    // 验证必填字段
    if (!smtpHost || !smtpUser || !smtpPass || toEmails.length === 0) {
      return NextResponse.json(
        { success: false, error: "请填写完整的邮件配置信息" },
        { status: 400 }
      );
    }

    console.log(`[邮件测试] 开始测试邮件配置: ${smtpUser} -> ${toEmails.join(", ")}`);

    // 创建邮件传输器
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort || 465,
      secure: (smtpPort || 465) === 465, // 465 为 SSL
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    // 先验证连接
    console.log("[邮件测试] 验证SMTP连接...");
    await transporter.verify();
    console.log("[邮件测试] SMTP连接成功");

    // 发送测试邮件
    const testTime = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
    const mailOptions = {
      from: `"视感科技备份系统" <${smtpUser}>`,
      to: toEmails.join(","), // 多个收件人用逗号分隔
      subject: `【测试邮件】邮件配置测试成功 - ${testTime}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #16a34a;">✅ 邮件配置测试成功</h2>
          <p>您好，这是一封测试邮件，表示您的邮件配置已正确设置。</p>
          
          <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #16a34a;">
            <h3 style="margin-top: 0; color: #16a34a;">配置信息</h3>
            <table style="width: 100%;">
              <tr><td style="width: 120px;">SMTP服务器：</td><td>${smtpHost}</td></tr>
              <tr><td>SMTP端口：</td><td>${smtpPort || 465}</td></tr>
              <tr><td>发送邮箱：</td><td>${smtpUser}</td></tr>
              <tr><td>接收邮箱：</td><td>${toEmails.join(", ")}</td></tr>
              <tr><td>测试时间：</td><td>${testTime}</td></tr>
            </table>
          </div>
          
          <p style="color: #6b7280; font-size: 14px;">
            此邮件由视感科技订单管理系统发送，表示您的邮件通知功能已配置成功。
            以后每次自动备份完成后，系统将自动发送备份通知邮件到此邮箱。
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="color: #9ca3af; font-size: 12px;">
            此邮件由视感科技订单管理系统自动发送，请勿回复。
          </p>
        </div>
      `,
    };

    console.log("[邮件测试] 发送测试邮件...");
    const info = await transporter.sendMail(mailOptions);
    console.log("[邮件测试] 邮件发送成功:", info.messageId);

    return NextResponse.json({
      success: true,
      message: "测试邮件发送成功，请检查收件箱",
      messageId: info.messageId,
    });
  } catch (error) {
    console.error("[邮件测试] 发送失败:", error);
    
    let errorMessage = "发送失败";
    if (error instanceof Error) {
      // 解析常见错误
      if (error.message.includes("Invalid login")) {
        errorMessage = "邮箱账号或授权码错误，请检查SMTP用户名和密码";
      } else if (error.message.includes("Connection timeout") || error.message.includes("ETIMEDOUT")) {
        errorMessage = "连接超时，请检查SMTP服务器地址是否正确";
      } else if (error.message.includes("self signed certificate")) {
        errorMessage = "SSL证书验证失败，请联系管理员";
      } else {
        errorMessage = error.message;
      }
    }

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
