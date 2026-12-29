import React from "react";

const TONES = [
  "bg-brand-100 text-brand-800 border-brand-200/70",
  "bg-gold-100 text-gold-700 border-gold-200/80",
  "bg-slate-100 text-slate-700 border-slate-200",
  "bg-emerald-50 text-emerald-800 border-emerald-200/70",
  "bg-sky-50 text-sky-800 border-sky-200/70",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function hashTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % TONES.length;
  }
  return TONES[Math.abs(hash)];
}

export function MemberAvatar({
  name,
  size = "sm",
  dark = false,
}: {
  name: string;
  size?: "xs" | "sm" | "md";
  dark?: boolean;
}) {
  const sizeCls =
    size === "xs"
      ? "h-7 w-7 text-[10px]"
      : size === "md"
      ? "h-10 w-10 text-xs"
      : "h-8 w-8 text-[11px]";
  const colorCls = dark
    ? "bg-white/15 text-gold-100 border-white/20"
    : hashTone(name);

  return (
    <div
      className={`${sizeCls} ${colorCls} inline-flex items-center justify-center rounded-full border font-semibold shrink-0 select-none`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
