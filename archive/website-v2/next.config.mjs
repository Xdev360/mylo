/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The site is static apart from one API route, so images are plain <img>
  // with assets committed under /public, no loader, no remote patterns.
  images: { unoptimized: true },
  // Open since launch. LAUNCHED=false brings the waitlist wording back.
  env: { LAUNCHED: process.env.LAUNCHED === 'false' ? 'false' : 'true' },
  // The stylesheet is about 16 KB: inlined, the first paint does not wait
  // for a second request.
  experimental: { inlineCss: true },
  // The site is one short page now: the old tour pages land on it.
  async redirects() {
    return ['community', 'how-it-works', 'rewards', 'playground', 'roadmap', 'questions'].map(p => ({ source: `/${p}`, destination: '/', permanent: false }));
  }
};
export default nextConfig;
