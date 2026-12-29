import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep node-postgres out of the server bundle; it's required from
  // node_modules at runtime (only when DB_DRIVER=pg on the self-hosted box).
  serverExternalPackages: ["pg"],
};

export default nextConfig;
