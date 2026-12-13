import Link from "next/link";
import "./globals.css";

/** Fallback for paths outside the locale segment (e.g. a bad /admin/... URL). */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="grid min-h-dvh place-items-center bg-navy text-white">
        <div className="text-center">
          <h1 className="text-6xl">404</h1>
          <Link href="/" className="btn-primary mt-6">
            PalmVision AI
          </Link>
        </div>
      </body>
    </html>
  );
}
