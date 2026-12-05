import { LegalPage, legalMetadata } from "@/components/legal/LegalPage";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return legalMetadata((await params).locale, "terms");
}

export default async function TermsPage({ params }: Props) {
  return <LegalPage locale={(await params).locale} page="terms" />;
}
