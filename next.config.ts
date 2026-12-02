import type { NextConfig } from "next";

const basePath = "/systeme-leveling";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://kmgtbdaqoryjeerqwwdv.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImttZ3RiZGFxb3J5amVlcnF3d2R2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxODIyMzQsImV4cCI6MjExMTc1ODIzNH0.dPPaxHiT--2w2vcXl7CdtphB09YgXqF_KFNPJ-dJvTs",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
