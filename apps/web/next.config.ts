import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 15 streams metadata into <body> for non-bot user agents on dynamic routes; crawlers and Lighthouse then miss
  // the <meta name="description">. Our metadata is static, so emit it in <head> for every user agent (D-019).
  htmlLimitedBots: /.*/,
};

export default nextConfig;
