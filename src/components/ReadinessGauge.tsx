"use client";

import React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

interface ReadinessGaugeProps {
  score: number;
  label: string;
  delta?: number;
  size?: number;
}

export function ReadinessGauge({
  score,
  label,
  delta,
  size = 112,
}: ReadinessGaugeProps) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 85
      ? "#059669" // emerald-600
      : clamped >= 65
      ? "#4f46e5" // indigo-600
      : clamped >= 45
      ? "#d97706" // amber-600
      : "#e11d48"; // rose-600

  const badgeClass =
    clamped >= 85
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : clamped >= 65
      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
      : clamped >= 45
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-rose-50 text-rose-700 border-rose-200";

  return (
    <div className="flex items-center gap-4">
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tracking-tight text-slate-900">
            {clamped}%
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
            Ready
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">
          Scope Readiness
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
          >
            {label}
          </span>
          {typeof delta === "number" && delta !== 0 && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                delta > 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {delta > 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" />
              )}
              {delta > 0 ? `+${delta}%` : `${delta}%`}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-slate-500 leading-relaxed max-w-[240px]">
          Weighted deterministically from confirmed and unclear rubric items.
        </p>
      </div>
    </div>
  );
}
