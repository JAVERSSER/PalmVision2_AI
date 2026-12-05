import type { RefObject } from "react";

/**
 * Shows the top of the page (or of `ref`, if given) at once, with no scroll
 * animation. The site sets `scroll-behavior: smooth` on <html>, so it is
 * switched off for the jump. Runs on the next frame, after the new content
 * (a result, the next step) has rendered.
 */
export function jumpToTop(ref?: RefObject<HTMLElement | null>) {
  requestAnimationFrame(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    if (ref?.current) ref.current.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  });
}
