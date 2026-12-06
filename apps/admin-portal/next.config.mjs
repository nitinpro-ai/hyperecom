/** @type {import('next').NextConfig} */
const nextConfig = {
  // `standalone` = slim production Docker image (infrastructure/kubernetes).
  output: "standalone",

  // API proxy: forward /v1/* from the browser to the internal API service.
  // Same pattern as the seller portal — the secret API_BASE_URL is injected at
  // runtime, so the Next node server forwards to the real API using the env var.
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
