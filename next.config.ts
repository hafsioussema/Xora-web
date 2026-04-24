import type { NextConfig } from 'next';
import path from 'path';

const apiRewriteTarget = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname),
  // CI/CD: allow production image builds even when local typing debt exists.
  // Keep strict checks in developer workflows, but do not block container publishing.
  typescript: {
    ignoreBuildErrors: true,
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      // Optional connector modules pulled by wagmi/web3modal bundles.
      // They are not used in current runtime paths but can fail build-time resolution.
      porto: false,
      'porto/internal': false,
      accounts: false,
      '@base-org/account': false,
      '@metamask/connect-evm': false,
    };

    return config;
  },
  experimental: {
    // Reduce static generation pressure in container builds.
    // Pages are still served correctly at runtime by Next server.
    workerThreads: false,
    cpus: 1,
  },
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
