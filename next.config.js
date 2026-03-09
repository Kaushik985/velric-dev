/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: { ignoreBuildErrors: true },
  images: {
  remotePatterns: [
    {
      protocol: 'https',
      hostname: '**',
    },
  ],},
  output: 'standalone',
  // Ensure environment variables are available during build
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://yzszgcnuxpkvxueivbyx.supabase.co',
    // Do not force a default here; allow .env.local to control this explicitly
    USE_DUMMY_DATA: process.env.USE_DUMMY_DATA,
  },
  allowedDevOrigins: ['149.160.249.233'],
  // Add security headers including CSP for worker support
  headers: async () => {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://yzszgcnuxpkvxueivbyx.supabase.co; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:;",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
