/** @type {import('next').NextConfig} */
const nextConfig = {
  // `standalone` = slim production Docker images (infrastructure/kubernetes).
  // One build serves: apnacity.com (marketplace) · {city}.apnacity.com ·
  // {shop}.apnacity.com (storefronts) — host-based tenant resolution middleware
  // arrives in Step 4 (COMPLETE-BUILD-GUIDE M06). All hosts allowed for now.
  output: "standalone",

  // API proxy: forward /v1/* from the browser to the internal API service.
  // NEXT_PUBLIC_API_BASE_URL cannot be baked at build time in a k8s standalone
  // image. Using a server-side rewrite lets client-side code use BASE="" (relative
  // URL) and the Next.js node server forwards using the runtime API_BASE_URL env.
  async rewrites() {
    const apiBase =
      process.env.API_BASE_URL ?? "http://api.apnacity.svc.cluster.local";
    return [
      {
        source: "/v1/:path*",
        destination: `${apiBase}/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
