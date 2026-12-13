/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // Icons and pictures are drawn as CSS masks; with no cache the phone asks
  // for each one again on every screen and they blink in. Keep them a day and
  // refresh quietly behind.
  async headers() {
    const cache = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return [{ source: '/figma/:path*', headers: cache }, { source: '/brand/:path*', headers: cache }];
  }
};
export default nextConfig;
