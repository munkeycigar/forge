/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const backendApiBase = process.env.BACKEND_API_BASE ?? "http://backend:8000";

    return [
      {
        source: "/api/:path*",
        destination: `${backendApiBase}/api/:path*`
      }
    ];
  }
};

export default nextConfig;
