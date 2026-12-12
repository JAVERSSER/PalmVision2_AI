import { isSign, type Sign } from "./zodiac";

/** Cookie that remembers the visitor's own sign (1 year). Readable on the server and in the browser. */
export const MY_SIGN_COOKIE = "pv_sign";
const MAX_AGE = 60 * 60 * 24 * 365;

/** The saved sign from a Cookie header value or document.cookie, if any. */
export function parseMySign(cookieString: string | undefined | null): Sign | null {
  const m = cookieString?.match(new RegExp(`(?:^|;\\s*)${MY_SIGN_COOKIE}=([a-z]+)`));
  return m && isSign(m[1]) ? m[1] : null;
}

/** Browser only: save or clear the sign, and tell other components on the page. */
export function writeMySign(sign: Sign | null) {
  document.cookie = sign
    ? `${MY_SIGN_COOKIE}=${sign}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`
    : `${MY_SIGN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent("pv-sign-change"));
}
