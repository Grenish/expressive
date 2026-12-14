import { canvas, frame } from "@/components/landing/tokens";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export function Collection({ children, index }: { children: React.ReactNode; index?: boolean }) {
  return (
    <div className={canvas}>
      <SiteHeader />
      <main className={`${frame} flex flex-col gap-7 pt-2 pb-20 sm:gap-10 sm:pt-4`} data-pagefind-body={index ? "" : undefined}>
        {children}
      </main>
      <div className={frame}>
        <SiteFooter className="border-t border-on-surface/10" />
      </div>
    </div>
  );
}

/** Shared artwork for the docs shortcut and the blocks collection. */
export function BlockStack({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 480 300" className={className}>
      <path d="M40 300V195a100 100 0 0 1 200 0v105Z" fill="#7045e8" />
      <path d="M106 300v-99a34 34 0 0 1 68 0v99Z" fill="#ffbad6" />
      <g className="origin-[313px_85px] motion-safe:transition-transform motion-safe:duration-700 motion-safe:hover:rotate-45">
        {[0, 45, 90, 135].map((angle) => (
          <rect key={angle} x="287" y="0" width="52" height="170" rx="26" fill="#fc628e" transform={`rotate(${angle} 313 85)`} />
        ))}
        <circle cx="313" cy="85" r="22" fill="#8a104b" />
      </g>
      <path d="M240 170h220v130H240Z" fill="#006957" />
      <path d="M240 170h110v110A110 110 0 0 1 240 170m110 110V170h110a110 110 0 0 1-110 110" fill="#55e7b0" />
      <g transform="rotate(-18 119 50)">
        <rect x="47" y="9" width="144" height="80" rx="40" fill="#ff8a28" />
        <circle cx="148" cy="49" r="29" fill="#fff3ca" />
      </g>
    </svg>
  );
}
