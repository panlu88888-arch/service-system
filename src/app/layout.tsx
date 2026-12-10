import type { Metadata, Viewport } from 'next';
import { KefuInstallProvider } from '@/components/install-kefu-app';
import { Inspector } from 'react-dev-inspector';
import { ConfigProvider } from '@/contexts/config-context';
import { ErpCodeProvider } from '@/contexts/erp-code-context';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '视感客服',
    template: '%s | 视感客服',
  },
  description: '智能售后订单管理系统，支持智能录入、订单管理、数据筛选和Excel导出',
  openGraph: {
    title: '售后订单管理系统',
    description: '视感科技客服数据中心',
    siteName: '视感科技',
    locale: 'zh_CN',
    type: 'website',
  },
  applicationName: '视感客服',
  appleWebApp: { capable: true, title: '视感客服', statusBarStyle: 'default' },
  icons: { apple: [{ url: '/app-icons/kefu-180.png?v=service-wordmark', sizes: '180x180' }] },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#2563eb' };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.NODE_ENV === 'development';

  return (
    <html lang="zh-CN">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        <ConfigProvider>
          <ErpCodeProvider>
            <KefuInstallProvider>{children}</KefuInstallProvider>
          </ErpCodeProvider>
        </ConfigProvider>
      </body>
    </html>
  );
}
