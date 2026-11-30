/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    devtoolSegmentExplorer: false,
  },
  async rewrites() {
    return [
      { source: "/skills", destination: "/" },
      { source: "/about", destination: "/" },
      { source: "/portfolio", destination: "/" },
      { source: "/ventures", destination: "/" },
      { source: "/journey", destination: "/" },
      { source: "/contact", destination: "/" },
    ];
  },
};

export default nextConfig;
