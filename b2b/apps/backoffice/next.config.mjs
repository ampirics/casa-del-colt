import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: raiz,
  turbopack: { root: raiz },
  devIndicators: false,
  agentRules: false,
  poweredByHeader: false,
};

export default nextConfig;
