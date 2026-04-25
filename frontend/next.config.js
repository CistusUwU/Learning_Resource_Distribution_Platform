/** @type {import('next').NextConfig} */
const backendInternal = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:3001'

const nextConfig = {
  // Tắt tạm để tránh double-mount PDF.js/react-pdf trong dev (race sendWithPromise / worker).
  // Bật lại true khi đã ổn định cleanup document.
  reactStrictMode: false,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  },
  async rewrites() {
    return [
      {
        source: '/favicon.ico',
        destination: '/icon.svg',
      },
      {
        source: '/uploads/:path*',
        destination: `${backendInternal.replace(/\/$/, '')}/uploads/:path*`,
      },
    ]
  },
}

module.exports = nextConfig
