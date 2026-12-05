import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Locale detection and routing for every page. API routes,
// Next internals and static files are excluded.
export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
