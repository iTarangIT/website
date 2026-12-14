import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The loan page was live at /connect first; keep shared links working.
      { source: "/connect", destination: "/loanonupi", permanent: false },
    ];
  },
};

export default nextConfig;
