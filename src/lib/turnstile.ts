import "server-only";
import { env } from "./env";

/** Verifies a Cloudflare Turnstile token server-side. */
export async function verifyCaptcha(token: string | undefined, ip?: string): Promise<boolean> {
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.turnstileSecret(), response: token });
  if (ip && ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success: boolean };
    return data.success === true;
  } catch (err) {
    console.error("Turnstile verification failed", err);
    return false;
  }
}
