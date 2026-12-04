import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Keep the development inspector out of production builds.
  experimental: { forceSwcTransforms: process.env.NODE_ENV === 'production' },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
