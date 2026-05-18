/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client", "prisma"],
  },
  images: {
    remotePatterns: [
      // Allow any banner image source the admin might paste
      { protocol: "https", hostname: "**" },
    ],
  },
};

module.exports = nextConfig;
