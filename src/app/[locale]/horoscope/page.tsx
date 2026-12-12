import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";
import { MY_SIGN_COOKIE, parseMySign } from "@/lib/my-sign";
import { signFromDate } from "@/lib/zodiac";

// "Zodiac signs" menu item: open the visitor's saved sign, or else the sign for today's date.
export const dynamic = "force-dynamic";

export default async function HoroscopeIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const saved = (await cookies()).get(MY_SIGN_COOKIE)?.value;
  const sign = parseMySign(saved ? `${MY_SIGN_COOKIE}=${saved}` : null) ?? signFromDate(new Date().toISOString().slice(0, 10));
  redirect({ href: `/horoscope/${sign}`, locale });
}
