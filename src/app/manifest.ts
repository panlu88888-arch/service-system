import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: '视感客服',
    short_name: '视感客服',
    description: '视感科技客服数据中心',
    lang: 'zh-CN',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f3f4f6',
    theme_color: '#2563eb',
    icons: [
      { src: '/app-icons/kefu-192.png?v=service-wordmark', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/kefu-512.png?v=service-wordmark', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/kefu-maskable-512.png?v=service-wordmark', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
