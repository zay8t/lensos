import type { NextConfig } from "next";

// On Vercel, use the project's production domain unless the variables are set by hand.
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const appUrl =
  process.env.NEXT_PUBLIC_APP_URL || (vercelDomain ? `https://${vercelDomain}` : undefined);
const widgetOrigin = process.env.NEXT_PUBLIC_WIDGET_ORIGIN || appUrl;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    ...(appUrl ? { NEXT_PUBLIC_APP_URL: appUrl } : {}),
    ...(widgetOrigin ? { NEXT_PUBLIC_WIDGET_ORIGIN: widgetOrigin } : {}),
  },
};

export default nextConfig;
