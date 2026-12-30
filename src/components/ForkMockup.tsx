"use client";

import React from "react";
import { HelpCircle, MessageSquareText } from "lucide-react";
import { ForkOption } from "@/lib/domain";

const ACCENT_MAP: Record<string, { bar: string; cta: string; badge: string; bg: string }> = {
  emerald: {
    bar: "bg-emerald-500",
    cta: "bg-emerald-600 text-white",
    badge: "bg-emerald-100 text-emerald-800",
    bg: "bg-emerald-50/60 border-emerald-200",
  },
  indigo: {
    bar: "bg-indigo-500",
    cta: "bg-indigo-600 text-white",
    badge: "bg-indigo-100 text-indigo-800",
    bg: "bg-indigo-50/60 border-indigo-200",
  },
  amber: {
    bar: "bg-amber-500",
    cta: "bg-amber-600 text-white",
    badge: "bg-amber-100 text-amber-800",
    bg: "bg-amber-50/60 border-amber-200",
  },
  slate: {
    bar: "bg-slate-700",
    cta: "bg-slate-900 text-white",
    badge: "bg-slate-200 text-slate-800",
    bg: "bg-slate-50 border-slate-200",
  },
  rose: {
    bar: "bg-rose-500",
    cta: "bg-rose-600 text-white",
    badge: "bg-rose-100 text-rose-800",
    bg: "bg-rose-50/60 border-rose-200",
  },
  violet: {
    bar: "bg-violet-500",
    cta: "bg-violet-600 text-white",
    badge: "bg-violet-100 text-violet-800",
    bg: "bg-violet-50/60 border-violet-200",
  },
};

/**
 * Renders a simple, safe HTML/CSS mini-mockup preview for each fork option
 * (zero raw innerHTML injection!).
 */
export function ForkMockup({ option }: { option: ForkOption }) {
  if (option.isUnsure) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 flex items-center gap-2.5 text-slate-500 min-h-[112px]">
        <HelpCircle className="w-5 h-5 shrink-0 text-slate-400" />
        <div className="text-[11px] leading-snug">
          Flagged as <strong className="text-slate-700">Unresolved</strong> — we&apos;ll align on a quick call before locking scope.
        </div>
      </div>
    );
  }

  if (option.isCustom) {
    return (
      <div className="rounded-lg border border-dashed border-indigo-300 bg-indigo-50/40 p-3 flex items-center gap-2.5 text-indigo-700 min-h-[112px]">
        <MessageSquareText className="w-5 h-5 shrink-0 text-indigo-500" />
        <div className="text-[11px] leading-snug">
          Share your custom requirement below. Developer will estimate effort &amp; cost before approval.
        </div>
      </div>
    );
  }

  const spec = option.mockupSpec;
  const theme = ACCENT_MAP[spec?.accent || "indigo"] || ACCENT_MAP.indigo;

  return (
    <div
      className={`rounded-lg border ${theme.bg} overflow-hidden min-h-[112px] flex flex-col justify-between`}
      aria-hidden="true"
    >
      {/* Mini browser top chrome */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-white/80 border-b border-black/5">
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-300" />
          <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
        </div>
        {spec?.badge && (
          <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${theme.badge}`}>
            {spec.badge}
          </span>
        )}
      </div>

      <div className="p-2.5 space-y-1.5 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-3.5 rounded-full ${theme.bar}`} />
          <span className="text-[11px] font-bold text-slate-800 truncate">
            {spec?.title || option.label}
          </span>
        </div>
        {spec?.subtitle && (
          <div className="text-[10px] text-slate-500 truncate">{spec.subtitle}</div>
        )}
        <div className="space-y-1 pt-0.5">
          {(spec?.items || []).slice(0, 3).map((line, i) => (
            <div
              key={i}
              className="rounded bg-white/90 border border-black/5 px-2 py-0.5 text-[10px] text-slate-700 truncate"
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {spec?.ctaLabel && (
        <div className="px-2.5 pb-2">
          <div
            className={`rounded-md text-center py-1 text-[10px] font-semibold ${theme.cta}`}
          >
            {spec.ctaLabel}
          </div>
        </div>
      )}
    </div>
  );
}
