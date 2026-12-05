/** Browser/device checks. Call only in the browser (event handlers, effects). */

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isMobile = () => isIOS() || /Android|Mobi/i.test(navigator.userAgent);

/** Facebook, Messenger, Instagram, TikTok… in-app browsers often can't save files at all. */
export const isInAppBrowser = () =>
  /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Telegram|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent);
