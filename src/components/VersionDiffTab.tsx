"use client";

import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  GitCompareArrows,
  MessageSquarePlus,
  PlusCircle,
  RefreshCw,
  TrendingDown,
} from "lucide-react";
import { CATEGORY_LABEL_MAP } from "@/lib/rubrics";
import { VersionDiff } from "@/lib/types";

interface VersionDiffTabProps {
  diff?: VersionDiff;
  currentVersion: number;
  onOpenReplyModal: () => void;
}

const STATUS_BADGE = {
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  unclear: "bg-amber-50 text-amber-800 border-amber-200",
  missing: "bg-rose-50 text-rose-700 border-rose-200",
};

export function VersionDiffTab({
  diff,
  currentVersion,
  onOpenReplyModal,
}: VersionDiffTabProps) {
  if (!diff) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <GitCompareArrows className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Currently viewing v{currentVersion} (Initial Request)
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            When your client responds to the clarification questions, paste their reply to generate a new brief version and inspect an automatic requirement-by-requirement diff.
          </p>
        </div>
        <button
          onClick={onOpenReplyModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Paste Client Reply (Generate v{currentVersion + 1})
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Diff KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Readiness Delta</div>
          <div
            className={`mt-1 text-xl font-bold ${
              diff.scoreDelta >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {diff.scoreDelta > 0 ? `+${diff.scoreDelta}%` : `${diff.scoreDelta}%`}
          </div>
          <div className="text-[11px] text-slate-400">
            v{diff.fromVersion} → v{diff.toVersion}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Clarified Items</div>
          <div className="mt-1 text-xl font-bold text-indigo-600">
            {diff.resolvedCount}
          </div>
          <div className="text-[11px] text-slate-400">Promoted status</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">New Scope Items</div>
          <div className="mt-1 text-xl font-bold text-slate-800">
            {diff.newlyAddedCount}
          </div>
          <div className="text-[11px] text-slate-400">Added in reply</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Blockers Left</div>
          <div
            className={`mt-1 text-xl font-bold ${
              diff.remainingBlockers === 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {diff.remainingBlockers}
          </div>
          <div className="text-[11px] text-slate-400">Open blockers</div>
        </div>
      </div>

      {/* Transition Timeline */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Changes from v{diff.fromVersion} to v{diff.toVersion}
            </h3>
            <p className="text-xs text-slate-500">{diff.summary}</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {diff.entries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No requirement status transitions detected between these two versions.
            </div>
          ) : (
            diff.entries.map((entry, idx) => (
              <div
                key={`${entry.requirementId}_${idx}`}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {entry.changeType === "promoted" && (
                    <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {entry.changeType === "added" && (
                    <PlusCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                  )}
                  {entry.changeType === "downgraded" && (
                    <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  {entry.changeType === "updated" && (
                    <RefreshCw className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {CATEGORY_LABEL_MAP[entry.category]}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {entry.previousStatus && (
                    <>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          STATUS_BADGE[entry.previousStatus]
                        }`}
                      >
                        {entry.previousStatus}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </>
                  )}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                      STATUS_BADGE[entry.newStatus]
                    }`}
                  >
                    {entry.newStatus}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
