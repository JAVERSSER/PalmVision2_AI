/** Dark cosmic page background shared by the palm scanner, result and history (like the zodiac sign pages). */
export function DarkPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0b1530] bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_55%,#070e22_100%)] pb-16 text-white">
      <div className="container-page max-w-7xl pt-8 sm:pt-10">{children}</div>
    </div>
  );
}
