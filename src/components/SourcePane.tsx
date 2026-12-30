"use client";

import React, { useEffect, useRef } from "react";
import { Mail, MessageSquare, MessageSquarePlus, StickyNote, X } from "lucide-react";
import { ParsedMessage } from "@/lib/types";

interface SourcePaneProps {
  messages: ParsedMessage[];
  activeMessageId?: string;
  activeQuote?: string;
  activeLabel?: string;
  onClearHighlight: () => void;
  onOpenReplyModal: () => void;
}

function renderHighlightedText(text: string, quote?: string): React.ReactNode {
  if (!quote || quote.trim().length < 4) return text;
  const cleanQuote = quote.trim().replace(/^["']|["']$/g, "");
  const lowerText = text.toLowerCase();
  const lowerQuote = cleanQuote.toLowerCase();
  const idx = lowerText.indexOf(lowerQuote);

  if (idx !== -1) {
    return (
      <>
        {text.slice(0, idx)}
        <mark className="quote-highlight">
          {text.slice(idx, idx + cleanQuote.length)}
        </mark>
        {text.slice(idx + cleanQuote.length)}
      </>
    );
  }

  // Fallback: try first 5 words match
  const prefix = lowerQuote.split(/\s+/).slice(0, 5).join(" ");
  if (prefix.length >= 10) {
    const pIdx = lowerText.indexOf(prefix);
    if (pIdx !== -1) {
      const end = Math.min(text.length, pIdx + cleanQuote.length);
      return (
        <>
          {text.slice(0, pIdx)}
          <mark className="quote-highlight">{text.slice(pIdx, end)}</mark>
          {text.slice(end)}
        </>
      );
    }
  }

  return text;
}

export function SourcePane({
  messages,
  activeMessageId,
  activeQuote,
  activeLabel,
  onClearHighlight,
  onOpenReplyModal,
}: SourcePaneProps) {
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (activeMessageId && cardRefs.current[activeMessageId]) {
      cardRefs.current[activeMessageId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeMessageId, activeQuote]);

  const channelIcon = (channel: ParsedMessage["channel"]) => {
    if (channel === "email") return <Mail className="w-3.5 h-3.5 text-sky-600" />;
    if (channel === "chat")
      return <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />;
    return <StickyNote className="w-3.5 h-3.5 text-amber-600" />;
  };

  return (
    <aside className="flex flex-col h-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Source Thread</h2>
          <p className="text-xs text-slate-500">
            {messages.length} indexed message{messages.length === 1 ? "" : "s"} · click any quote to highlight
          </p>
        </div>
        <button
          onClick={onOpenReplyModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer shrink-0"
          title="Paste client reply to generate v2 brief & diff"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          Add Reply
        </button>
      </div>

      {activeMessageId && activeLabel && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2">
          <div className="text-xs text-amber-900 truncate">
            <span className="font-semibold">Highlighting evidence:</span> {activeLabel}
          </div>
          <button
            onClick={onClearHighlight}
            className="text-amber-700 hover:text-amber-900 p-0.5 rounded cursor-pointer"
            aria-label="Clear highlight"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.map((msg) => {
          const isActive = activeMessageId === msg.id;
          return (
            <div
              key={msg.id}
              ref={(el) => {
                cardRefs.current[msg.id] = el;
              }}
              className={`rounded-xl border p-3.5 transition-all duration-200 ${
                isActive
                  ? "border-amber-400 bg-amber-50/40 ring-2 ring-amber-200/70 shadow-sm"
                  : msg.isFollowUp
                  ? "border-indigo-200 bg-indigo-50/30"
                  : "border-slate-200 bg-slate-50/40 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-white border border-slate-200 shrink-0">
                    {channelIcon(msg.channel)}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {msg.sender}
                  </span>
                  {msg.isFollowUp && (
                    <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 shrink-0">
                      Follow-up
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {msg.timestamp && (
                    <span className="text-[11px] text-slate-400">{msg.timestamp}</span>
                  )}
                  <span className="font-mono text-[10px] text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                    {msg.id}
                  </span>
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap break-words">
                {isActive ? renderHighlightedText(msg.text, activeQuote) : msg.text}
              </p>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
