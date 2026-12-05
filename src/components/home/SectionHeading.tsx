/** Consistent section title + subtitle. */
export function SectionHeading({ id, title, subtitle, center = true }: { id?: string; title: string; subtitle?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <h2 id={id} className="text-4xl text-navy sm:text-5xl">
        {title}
      </h2>
      {subtitle && <p className="mt-3 text-lg text-ink/75">{subtitle}</p>}
    </div>
  );
}
