import "server-only";

/**
 * Typed access to server environment variables.
 * `required` throws a clear error the first time a missing variable is used,
 * so the app can still boot locally with only some services configured.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  siteUrl: () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  isProd: process.env.NODE_ENV === "production",
  mockAi: process.env.MOCK_AI === "1",
  claudeModel: () => process.env.CLAUDE_MODEL || "claude-opus-5-5",
  turnstileSecret: () => required("TURNSTILE_SECRET_KEY"),
  upstashUrl: () => process.env.UPSTASH_REDIS_REST_URL,
  upstashToken: () => process.env.UPSTASH_REDIS_REST_TOKEN,
};
