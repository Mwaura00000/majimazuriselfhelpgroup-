import React from "react";

interface BrandLogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

/**
 * Majimazuri Chama geometric brand emblem — abstract flowing water crests
 * ("Maji Mazuri" = Clear Waters) paired with an understated gold horizon bar.
 */
export function BrandMark({ size = 36, variant = "light" }: { size?: number; variant?: "light" | "dark" }) {
  const bg = variant === "light" ? "#0b4d3c" : "#11614c";
  const ring = variant === "light" ? "rgba(212, 171, 72, 0.35)" : "rgba(212, 171, 72, 0.5)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="11" fill={bg} />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke={ring} strokeWidth="1.2" />
      <path
        d="M8.5 19.2C11.4 15.8 14.3 15.8 17.2 19.2C20.1 22.6 23 22.6 25.9 19.2C27.9 16.9 29.9 16.4 31.5 17.4"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M8.5 25.2C11.4 21.8 14.3 21.8 17.2 25.2C20.1 28.6 23 28.6 25.9 25.2C27.9 22.9 29.9 22.4 31.5 23.4"
        stroke="#D4AB48"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="20" cy="11.2" r="1.9" fill="#D4AB48" />
    </svg>
  );
}

export function BrandLogo({ variant = "dark", size = "md", subtitle }: BrandLogoProps) {
  const iconSize = size === "sm" ? 32 : size === "lg" ? 44 : 38;
  const titleCls =
    variant === "dark"
      ? "text-white font-semibold tracking-tight"
      : "text-brand-950 font-semibold tracking-tight";
  const subCls =
    variant === "dark"
      ? "text-gold-200/90 uppercase tracking-[0.12em] font-medium"
      : "text-slate-500 uppercase tracking-[0.12em] font-medium";

  const titleSize = size === "sm" ? "text-sm" : size === "lg" ? "text-lg" : "text-[15px]";
  const subSize = size === "sm" ? "text-[9px]" : "text-[10px]";

  return (
    <div className="flex items-center gap-3 min-w-0">
      <BrandMark size={iconSize} variant={variant} />
      <div className="min-w-0 leading-tight">
        <div className={`${titleCls} ${titleSize} truncate`}>Majimazuri</div>
        <div className={`${subCls} ${subSize} truncate mt-0.5`}>
          {subtitle ?? "Chama Treasury"}
        </div>
      </div>
    </div>
  );
}
