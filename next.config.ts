import type { NextConfig } from 'next';
import path from 'path';

const apiRewriteTarget = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  rewrites: async () => {
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${apiRewriteTarget}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
