import type { NextConfig } from "next";

// O site público fica na Vercel, que repassa tudo para este servidor. Os formulários
// chegam com a origem do endereço público, então ele precisa estar liberado aqui.
const publico = process.env.APP_BASE_URL ? [new URL(process.env.APP_BASE_URL).host] : [];

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  experimental: { serverActions: { bodySizeLimit: "10mb", allowedOrigins: publico } },
};

export default nextConfig;
