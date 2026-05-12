import nodemailer from "nodemailer";

export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  fromEmail: string;
  toEmail: string | string[]; // 支持单个或多个收件人
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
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
      pass: config.smtpPassword,
    },
  });
}

/**
 * 发送备份邮件
 */
export async function sendBackupEmail(
  config: EmailConfig,
  backupInfo: {
    fileName: string;
    fileSize: number;
    backupTime: string;
    stats: Record<string, number>;
    downloadUrl?: string;
  },
  attachment?: {
    filename: string;
    content: Buffer;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const transporter = createTransporter(config);

    // 格式化文件大小
    const formatFileSize = (bytes: number): string => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    // 生成统计表格
    const statsHtml = Object.entries(backupInfo.stats)
      .map(([key, value]) => `<tr><td>${key}</td><td>${value}</td></tr>`)
      .join("");

    // 支持多个收件人
    const toEmails = Array.isArray(config.toEmail) 
      ? config.toEmail.join(",") 
      : config.toEmail;

    const mailOptions = {
      from: `"视感科技备份系统" <${config.fromEmail}>`,
      to: toEmails,
      subject: `【自动备份】订单数据备份完成 - ${backupInfo.backupTime}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">📦 订单数据备份完成</h2>
          <p>您好，系统已完成自动备份，详细信息如下：</p>
          
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">备份信息</h3>
            <table style="width: 100%;">
              <tr><td style="width: 120px;">备份时间：</td><td>${backupInfo.backupTime}</td></tr>
              <tr><td>文件名称：</td><td>${backupInfo.fileName}</td></tr>
              <tr><td>文件大小：</td><td>${formatFileSize(backupInfo.fileSize)}</td></tr>
            </table>
          </div>
          
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">数据统计</h3>
            <table style="width: 100%;">
              <tr style="background: #e5e7eb;"><th style="padding: 8px; text-align: left;">数据模块</th><th style="padding: 8px; text-align: right;">记录数</th></tr>
              ${statsHtml}
            </table>
          </div>
          
          ${backupInfo.downloadUrl ? `
          <div style="background: #dbeafe; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #2563eb;">📥 下载备份文件</h3>
            <p>点击下方链接下载备份文件（链接有效期7天）：</p>
            <a href="${backupInfo.downloadUrl}" style="display: inline-block; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none;">下载文件</a>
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
      attachments: attachment
        ? [
            {
              filename: attachment.filename,
              content: attachment.content,
              contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            },
          ]
        : [],
    };

    await transporter.sendMail(mailOptions);

    return { success: true };
  } catch (error) {
    console.error("发送邮件失败:", error);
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
