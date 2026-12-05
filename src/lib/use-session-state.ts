"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

/**
 * useState that survives a language switch.
 *
 * Switching EN ⇄ ខ្មែរ changes the [locale] route segment, which re-mounts the
 * whole page and would otherwise wipe in-progress forms and results. The value
 * is mirrored to sessionStorage (this tab only) and restored after mount.
 * Pass `null` as the value to clear it. `shrink` gives a smaller copy to save
 * when the full value doesn't fit (e.g. drop the photos).
 */
export function useSessionState<T>(
  key: string,
  initial: T,
  shrink?: (value: T) => T,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);
  const initialRef = useRef(initial);

  // Restore once, after mount (keeps server and client HTML identical).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved !== null) setValue(JSON.parse(saved) as T);
    } catch {
      /* corrupted or unavailable storage: keep the initial value */
    }
    setHydrated(true);
  }, [key]);

  // Mirror every change once restored.
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (value === initialRef.current || value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full (large photos): try a smaller copy, else give up quietly.
      try {
        if (shrink && value !== null) sessionStorage.setItem(key, JSON.stringify(shrink(value)));
      } catch {
        /* unavailable */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shrink is a pure helper
  }, [key, value, hydrated]);

  return [value, setValue, hydrated];
}
