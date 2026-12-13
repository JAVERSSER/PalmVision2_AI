import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Wires next-intl's request config (src/i18n/request.ts) into the App Router.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // sweph is a native addon and react-pdf pulls in large deps: keep them out of the bundle.
  serverExternalPackages: ["sweph", "@react-pdf/renderer"],
  // Font files read from disk (PDF reports, share card, OG images) must ship with the functions.
  outputFileTracingIncludes: {
    "/**": ["./src/assets/fonts/**/*"],
  },
  images: { formats: ["image/avif", "image/webp"] },
  poweredByHeader: false,
  // This project is self-contained; don't let lockfiles in parent folders change the root.
  outputFileTracingRoot: process.cwd(),
  // There's no root layout (each locale has its own), so the 404 for paths outside
  // a locale is src/app/global-not-found.tsx, which renders its own <html>.
  experimental: { globalNotFound: true },
};

export default withNextIntl(nextConfig);
