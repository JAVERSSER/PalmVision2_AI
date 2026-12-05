import { LegalPage, legalMetadata } from "@/components/legal/LegalPage";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return legalMetadata((await params).locale, "privacy");
}

export default async function PrivacyPage({ params }: Props) {
  return <LegalPage locale={(await params).locale} page="privacy" />;
}
