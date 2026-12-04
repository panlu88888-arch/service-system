import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import { ConfigProvider } from '@/contexts/config-context';
import { ErpCodeProvider } from '@/contexts/erp-code-context';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: '售后订单管理系统',
    template: '%s | 售后订单管理系统',
  },
  description: '智能售后订单管理系统，支持智能录入、订单管理、数据筛选和Excel导出',
  openGraph: {
    title: '售后订单管理系统',
    description: '视感科技客服数据中心',
    siteName: '视感科技',
    locale: 'zh_CN',
    type: 'website',
  },
  robots: { index: false, follow: false },
};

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
            {children}
          </ErpCodeProvider>
        </ConfigProvider>
      </body>
    </html>
  );
}
