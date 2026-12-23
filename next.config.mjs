import { IMAGE_HOSTS } from "./lib/image-hosts.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The share images read their fonts at run time.
  experimental: {
    outputFileTracingIncludes: {
      "**/opengraph-image*": ["./assets/fonts/*.ttf"],
    },
  },
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },
};

export default nextConfig;
