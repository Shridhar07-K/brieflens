"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Mail, MessageCircle, Send, X } from "lucide-react";
import { HydratedProject } from "@/lib/domain";
import {
  buildProjectFollowUpMessage,
  FollowUpChannel,
  FollowUpTone,
} from "@/lib/future-utils";

interface FollowUpModalProps {
  project: HydratedProject;
  onClose: () => void;
  onLogged: (channel: FollowUpChannel, tone: FollowUpTone) => Promise<void>;
}

export function FollowUpModal({ project, onClose, onLogged }: FollowUpModalProps) {
  const [channel, setChannel] = useState<FollowUpChannel>("whatsapp");
  const [tone, setTone] = useState<FollowUpTone>("friendly");
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const composed = useMemo(
    () => buildProjectFollowUpMessage({ project, channel, tone, origin }),
    [project, channel, tone, origin]
  );

  const handleCopy = async () => {
    const full = composed.subject
      ? `Subject: ${composed.subject}\n\n${composed.body}`
      : composed.body;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      await onLogged(channel, tone);
    } catch {
      // ignore
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(composed.body)}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(
    composed.subject || `Quick confirmations for ${project.title}`
  )}&body=${encodeURIComponent(composed.body)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Client Follow-Up Composer
            </h2>
            <p className="text-xs text-slate-500">
              Auto-pulls open forks, conflicts, pending assets, and your live client link.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close composer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: "whatsapp" as const, label: "WhatsApp" },
                  { id: "email" as const, label: "Email" },
                  { id: "dm" as const, label: "Slack / DM" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChannel(c.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    channel === c.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(["friendly", "professional", "concise"] as FollowUpTone[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    tone === t
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {composed.subject && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs">
              <span className="font-semibold text-slate-500 mr-2">Subject:</span>
              <span className="font-semibold text-slate-900">{composed.subject}</span>
            </div>
          )}

          <textarea
            readOnly
            rows={12}
            value={composed.body}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed font-mono text-slate-800 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              {channel === "whatsapp" && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => onLogged(channel, tone)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Open in WhatsApp
                </a>
              )}
              {channel === "email" && (
                <a
                  href={emailHref}
                  onClick={() => onLogged(channel, tone)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open in Mail App
                </a>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied & Logged!" : "Copy Message"}
                {!copied && <Send className="w-3 h-3 opacity-80" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
