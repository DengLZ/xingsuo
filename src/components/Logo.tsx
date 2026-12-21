import Link from "next/link";

export function BrandMark({ size = 38, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`brand-mark-ui ${className}`} style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}>
      <svg viewBox="0 0 32 32" width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} aria-hidden="true">
        <path
          d="M16 2.6c1.8 7.3 6.1 11.6 13.4 13.4-7.3 1.8-11.6 6.1-13.4 13.4C14.2 22.1 9.9 17.8 2.6 16 9.9 14.2 14.2 9.9 16 2.6Z"
          fill="currentColor"
        />
        <circle cx="24.6" cy="7.2" r="2.6" fill="currentColor" opacity=".55" />
      </svg>
    </span>
  );
}

export function Logo({ href = "/", compact = false, light = false }: { href?: string; compact?: boolean; light?: boolean }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${light ? "text-[#FAF6EE]" : "text-ink"}`} aria-label="形所 MORPH 首页">
      <BrandMark />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-extrabold tracking-[0.02em] text-[19px]">形所</span>
          <span className={`font-mono text-[8.5px] tracking-[0.24em] mt-1 ${light ? "text-white/45" : "text-muted/75"}`}>MORPH STUDIO</span>
        </span>
      )}
    </Link>
  );
}
