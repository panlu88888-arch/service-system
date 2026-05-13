import nodemailer from "nodemailer";

export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  recipients: string[];
  downloadUrl?: string;
  stats?: Record<string, number>;
  backupTime?: string;
}

/**
 * 创建邮件传输器
 */
export function createTransporter(config: EmailConfig) {
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465, // 465 为 SSL
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
  });
}

/**
 * 发送备份邮件
 */
export async function sendBackupEmail(config: EmailConfig): Promise<{ success: boolean; error?: string }> {
  try {
    console.log(`[邮件] 准备发送邮件到: ${config.recipients.join(', ')}`);
    
    const transporter = createTransporter(config);

    // 生成统计表格
    const stats = config.stats || {};
    const statsHtml = Object.entries(stats)
      .map(([key, value]) => {
        const labelMap: Record<string, string> = {
          salesStats: '销售订单',
          afterSales: '售后订单',
          returnOrders: '退货订单',
          replaceOrders: '补发订单',
          cashbackOrders: '返现订单',
          invoiceOrders: '发票订单',
        };
        return `<tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${labelMap[key] || key}</td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">${value}</td></tr>`;
      })
      .join("");

    const mailOptions = {
      from: `"视感科技备份系统" <${config.smtpUser}>`,
      to: config.recipients.join(","),
      subject: `【自动备份】订单数据备份完成 - ${config.backupTime}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">📦 订单数据备份完成</h2>
          <p>您好，系统已完成自动备份，详细信息如下：</p>
          
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">备份信息</h3>
            <table style="width: 100%;">
              <tr><td style="width: 120px;">备份时间：</td><td>${config.backupTime}</td></tr>
            </table>
          </div>
          
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">数据统计</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr style="background: #e5e7eb;"><th style="padding: 8px; text-align: left;">数据模块</th><th style="padding: 8px; text-align: right;">记录数</th></tr>
              ${statsHtml}
            </table>
          </div>
          
          ${config.downloadUrl ? `
          <div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #2563eb;">📥 下载备份文件</h3>
            <p>点击下方链接下载备份文件：</p>
            <a href="${config.downloadUrl}" style="display: inline-block; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none;">下载文件</a>
          </div>
          ` : ''}
          
          <p style="color: #6b7280; font-size: 14px;">
            备份文件已上传至云端对象存储，可在系统设置 > 备份设置 > 备份历史中下载。
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="color: #9ca3af; font-size: 12px;">
            此邮件由视感科技订单管理系统自动发送，请勿回复。
          </p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`[邮件] 发送成功: ${info.messageId}`);

    return { success: true };
  } catch (error) {
    console.error("[邮件] 发送失败:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "发送失败",
    };
  }
}

/**
 * 测试邮件配置
 */
export async function testEmailConnection(
  config: EmailConfig
): Promise<{ success: boolean; error?: string }> {
  try {
    const transporter = createTransporter(config);
    await transporter.verify();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "连接失败",
    };
  }
}

/**
 * 发送测试邮件
 */
export async function sendTestEmail(config: EmailConfig): Promise<{ success: boolean; error?: string; messageId?: string }> {
  try {
    console.log(`[邮件测试] 开始测试邮件配置: ${config.smtpUser} -> ${config.recipients.join(', ')}`);
    
    const transporter = createTransporter(config);
    
    console.log('[邮件测试] 验证SMTP连接...');
    await transporter.verify();
    console.log('[邮件测试] SMTP连接成功');

    const mailOptions = {
      from: `"视感科技备份系统" <${config.smtpUser}>`,
      to: config.recipients.join(","),
      subject: "【测试邮件】视感科技备份系统 - 测试成功",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #16a34a;">✅ 邮件配置测试成功</h2>
          <p>您好，这是一封测试邮件，说明您的邮件配置已正确设置。</p>
          
          <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #16a34a;">
            <h3 style="margin-top: 0; color: #16a34a;">配置信息</h3>
            <table style="width: 100%;">
              <tr><td style="width: 120px;">SMTP服务器：</td><td>${config.smtpHost}:${config.smtpPort}</td></tr>
              <tr><td>发件邮箱：</td><td>${config.smtpUser}</td></tr>
              <tr><td>收件邮箱：</td><td>${config.recipients.join(', ')}</td></tr>
            </table>
          </div>
          
          <p style="color: #6b7280; font-size: 14px;">
            系统将在此时间自动备份并发送邮件通知。
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="color: #9ca3af; font-size: 12px;">
            此邮件由视感科技订单管理系统自动发送，请勿回复。
          </p>
        </div>
      `,
    };

    console.log('[邮件测试] 发送测试邮件...');
    const info = await transporter.sendMail(mailOptions);
    console.log(`[邮件测试] 邮件发送成功: ${info.messageId}`);

    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("[邮件测试] 发送失败:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "发送失败",
    };
  }
}
