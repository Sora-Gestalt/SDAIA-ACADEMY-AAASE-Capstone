/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // NOTE: We intentionally do NOT use rewrites() to proxy /api requests.
  // The Next.js dev proxy times out on long-running agent requests (1-3 min).
  // Instead, the browser calls the FastAPI backend directly via
  // NEXT_PUBLIC_API_URL (see lib/api.ts). CORS is set to allow all origins.
};

module.exports = nextConfig;
