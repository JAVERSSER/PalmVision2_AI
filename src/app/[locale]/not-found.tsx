import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PalmIllustration } from "@/components/art/PalmIllustration";

export default function NotFound() {
  const t = useTranslations("nav");
  return (
    <section className="bg-navy py-24 text-center text-white">
      <div className="mx-auto w-24 text-sky">
        <PalmIllustration />
      </div>
      <h1 className="mt-6 text-6xl">404</h1>
      <Link href="/" className="btn-primary mt-8">
        {t("home")}
      </Link>
    </section>
  );
}
