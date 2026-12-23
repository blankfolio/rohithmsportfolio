const ITEMS = [
  'GRAPHIC DESIGN',
  'POSTER ART',
  'BRAND IDENTITY',
  'LOGO SYSTEMS',
  'VISUAL DIRECTION',
  'TYPOGRAPHY',
];

function FourPointStar() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className="h-3 w-3 shrink-0 text-[#DC2626]"
    >
      <path d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z" />
    </svg>
  );
}

export function EditorialRibbon() {
  const repeated = [...ITEMS, ...ITEMS];

  return (
    <div
      aria-hidden="true"
      className="relative z-10 w-full overflow-hidden border-y border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 py-2.5 sm:py-3 select-none"
    >
      <div className="animate-editorial-marquee flex w-max items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-6 sm:gap-9 pr-6 sm:pr-9">
            {repeated.map((label, idx) => (
              <div key={`${dup}-${idx}`} className="flex items-center gap-6 sm:gap-9">
                <span className="text-[11px] sm:text-xs font-extrabold tracking-[0.18em] text-[var(--ink-primary)] whitespace-nowrap">
                  {label}
                </span>
                <FourPointStar />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
