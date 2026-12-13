import { notFound } from "next/navigation";
import { AccuracyTest } from "@/components/dev/AccuracyTest";

/** Developer tool: measures how accurately palm lines are traced. Not available in production. */
export default function AccuracyPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AccuracyTest />;
}
