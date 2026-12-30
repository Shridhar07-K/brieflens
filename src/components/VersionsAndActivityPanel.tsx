"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookmarkPlus,
  GitCompare,
  Lock,
} from "lucide-react";
import { HydratedProject } from "@/lib/domain";
import { diffProjectSnapshots } from "@/lib/future-utils";
import { formatMoney, formatShortDate } from "@/lib/pricing";

interface VersionsAndActivityPanelProps {
  project: HydratedProject;
  busy: string | null;
  onCreateSnapshot: (label: string) => Promise<void>;
}

export function VersionsAndActivityPanel({
  project,
  busy,
  onCreateSnapshot,
}: VersionsAndActivityPanelProps) {
  const [label, setLabel] = useState("");
  const [fromId, setFromId] = useState<string>(project.briefVersions[0]?.id || "");
  const [toId, setToId] = useState<string>("__live__");

  const effectiveFromId =
    project.briefVersions.some((v) => v.id === fromId)
      ? fromId
      : project.briefVersions[0]?.id || "";

  const diff = useMemo(() => {
    if (!effectiveFromId) return null;
    const fromVersion = project.briefVersions.find((v) => v.id === effectiveFromId);
    if (!fromVersion) return null;
    const toVersion =
      toId === "__live__"
        ? undefined
        : project.briefVersions.find((v) => v.id === toId);
    return diffProjectSnapshots({
      fromVersion,
      toVersion,
      liveProject: toVersion ? undefined : project,
    });
  }, [effectiveFromId, toId, project]);

  return (
    <div className="space-y-4">
      {/* Manual Checkpoint Creator */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onCreateSnapshot(label.trim());
          setLabel("");
        }}
        className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold text-slate-900">
            Save Negotiation Checkpoint Snapshot
          </div>
          <p className="text-[11px] text-slate-500">
            Freeze current scope &amp; quote anytime to compare before/after changes during client calls.
          </p>
        </div>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Pre-Pongal Draft)"
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:w-52"
        />
        <button
          type="submit"
          disabled={busy === "snapshot"}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <BookmarkPlus className="w-3.5 h-3.5" />
          Save Snapshot
        </button>
      </form>

      {/* Version List */}
      <div className="space-y-2.5">
        {project.briefVersions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
            <Lock className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-xs text-slate-600">
              No snapshots yet. Save a checkpoint above or share the Client Link for an immutable approved version.
            </p>
          </div>
        ) : (
          project.briefVersions.map((ver) => (
            <div
              key={ver.id}
              className={`rounded-2xl border p-4 space-y-1.5 ${
                ver.locked
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {ver.locked ? (
                    <Lock className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4 text-indigo-600" />
                  )}
                  <span className="text-sm font-bold text-slate-900">{ver.label}</span>
                  <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {ver.locked ? "Client Locked" : "Draft Checkpoint"}
                  </span>
                  <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                    #{ver.fingerprint}
                  </span>
                </div>
                <span className="text-sm font-bold text-indigo-700">
                  {formatMoney(ver.totalCost, ver.currency)} · {ver.totalHours}h
                </span>
              </div>
              <div className="text-xs text-slate-600">
                {ver.locked ? "Approved by " : "Saved by "}
                <strong>{ver.approvedBy || "Developer"}</strong>
                {ver.approvedEmail ? ` (${ver.approvedEmail})` : ""} on{" "}
                {new Date(ver.approvedAt || ver.createdAt).toLocaleString()} · Delivery ETA:{" "}
                <strong>{formatShortDate(ver.deliveryDate)}</strong>
              </div>
              {ver.clientNote && (
                <div className="rounded-lg bg-white border border-emerald-200 px-3 py-1.5 text-xs italic text-slate-700">
                  Client note: &ldquo;{ver.clientNote}&rdquo;
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Snapshot Diff Comparator */}
      {project.briefVersions.length >= 1 && diff && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <GitCompare className="w-4 h-4 text-indigo-600" />
              Side-by-Side Scope Diff
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Compare from version"
                value={effectiveFromId}
                onChange={(e) => setFromId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
              >
                {project.briefVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Compare to version"
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
              >
                <option value="__live__">Current Live Draft</option>
                {project.briefVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <span
              className={`rounded-lg px-2.5 py-1 font-bold ${
                diff.costDelta === 0
                  ? "bg-slate-100 text-slate-700"
                  : diff.costDelta > 0
                  ? "bg-rose-50 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              Cost delta: {diff.costDelta > 0 ? "+" : ""}
              {formatMoney(diff.costDelta, project.currency)}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-700">
              Effort delta: {diff.hoursDelta > 0 ? "+" : ""}
              {diff.hoursDelta}h
            </span>
          </div>

          {diff.changes.length === 0 ? (
            <div className="text-xs text-slate-500">
              No scope differences between {diff.fromLabel} and {diff.toLabel}.
            </div>
          ) : (
            <div className="space-y-1.5">
              {diff.changes.map((ch) => (
                <div
                  key={ch.forkKey}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs flex flex-wrap items-center gap-2"
                >
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      ch.kind === "added"
                        ? "bg-emerald-100 text-emerald-800"
                        : ch.kind === "removed"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {ch.kind}
                  </span>
                  <strong className="text-slate-900">{ch.title}:</strong>
                  {ch.fromValue && (
                    <span className="line-through text-slate-500">{ch.fromValue}</span>
                  )}
                  {ch.fromValue && ch.toValue && (
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                  )}
                  {ch.toValue && (
                    <span className="font-semibold text-indigo-700">{ch.toValue}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chronological Activity & Audit Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Activity &amp; Audit Timeline ({project.activityEvents.length})
          </h3>
        </div>
        {project.activityEvents.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 text-center">No activity logged yet.</div>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {project.activityEvents.map((ev) => (
              <li key={ev.id} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">{ev.actor}</span>{" "}
                  <span className="text-slate-600">{ev.message}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                  {new Date(ev.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
