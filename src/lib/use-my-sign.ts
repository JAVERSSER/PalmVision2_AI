"use client";

import { useSyncExternalStore } from "react";
import { parseMySign } from "./my-sign";
import type { Sign } from "./zodiac";

function subscribe(onChange: () => void) {
  window.addEventListener("pv-sign-change", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    window.removeEventListener("pv-sign-change", onChange);
    window.removeEventListener("focus", onChange);
  };
}

/** The visitor's saved sign; null on the server and until the browser has read the cookie. */
export function useMySign(): Sign | null {
  return useSyncExternalStore(subscribe, () => parseMySign(document.cookie), () => null);
}
