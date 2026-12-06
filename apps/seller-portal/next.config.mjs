/** @type {import('next').NextConfig} */
const nextConfig = {
  // `standalone` = slim production Docker image (infrastructure/kubernetes).
  // basePath: the seller portal is served under /seller on the single public
  // domain (apnacee.rudicooli.com/seller/*). This makes routes AND static assets
  // resolve under that prefix. `/sell` (marketing landing) is a tunnel rewrite to
  // /seller/sell. assetPrefix follows basePath automatically.
  output: "standalone",
  basePath: "/seller",

  // API proxy: forward /v1/* from the browser to the internal API service.
  // NEXT_PUBLIC_API_BASE_URL cannot be baked at build time in a k8s standalone
  // image (the secret value is injected at runtime, after the build). Using a
  // server-side rewrite lets the client use BASE="" (relative URL) and the
  // Next.js node server forwards to the real API using the runtime env var.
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
