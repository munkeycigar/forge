/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Django API uses canonical trailing-slash routes (APPEND_SLASH). Match
  // that here so Next does not 308-strip the trailing slash and bounce API
  // requests into a redirect loop with Django's 301 APPEND_SLASH.
  trailingSlash: true,
  async rewrites() {
    const backendApiBase = process.env.BACKEND_API_BASE ?? "http://backend:8000";

    return [
      {
        // Forward with a trailing slash so Django's APPEND_SLASH does not 301.
        source: "/api/:path*",
        destination: `${backendApiBase}/api/:path*/`
      }
    ];
  }
};

export default nextConfig;
