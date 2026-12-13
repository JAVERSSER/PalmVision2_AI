import "server-only";

/**
 * Typed access to server environment variables.
 * `required` throws a clear error the first time a missing variable is used,
 * so the app can still boot locally with only some services configured.
 */
/** Reads a variable, dropping spaces and quotes pasted around it in a hosting dashboard. */
function read(name: string): string | undefined {
  const value = process.env[name]?.trim().replace(/^["']|["']$/g, "").trim();
  return value || undefined;
}

function required(name: string): string {
  const value = read(name);
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  siteUrl: () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  isProd: process.env.NODE_ENV === "production",
  /** A getter, so flipping MOCK_AI in .env.local takes effect without restarting the dev server. */
  get mockAi() {
    return read("MOCK_AI") === "1";
  },
  claudeModel: () => read("CLAUDE_MODEL") || "claude-opus-5-5",
  anthropicKey: () => required("ANTHROPIC_API_KEY"),
  upstashUrl: () => read("UPSTASH_REDIS_REST_URL"),
  upstashToken: () => read("UPSTASH_REDIS_REST_TOKEN"),
};
