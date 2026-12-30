import { detectLanguageHint, sha256 } from "./security";

export interface RawParsedMessage {
  msgIndex: number;
  sender: string;
  channel: "whatsapp" | "email" | "paste";
  timestamp?: string;
  rawText: string;
  contentHash: string;
  language: string;
}

/**
 * Parses WhatsApp .txt exports:
 * - "[25/12/26, 10:15:02 AM] Maya: Need a bakery website"
 * - "25/12/2026, 10:15 am - Maya: Need a bakery website"
 */
export function parseWhatsAppExport(content: string, startIndex = 1): RawParsedMessage[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const waBracket = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APMapm]{2})?)\]\s+([^:]+):\s*(.*)$/;
  const waDash = /^(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s?[APMapm]{2})?)\s*[-–]\s*([^:]+):\s*(.*)$/;

  const messages: RawParsedMessage[] = [];
  let cur: { sender: string; timestamp?: string; lines: string[] } | null = null;

  const flush = () => {
    if (!cur) return;
    const rawText = cur.lines.join("\n").trim();
    if (!rawText || /Messages and calls are end-to-end encrypted/i.test(rawText)) {
      cur = null;
      return;
    }
    const idx = startIndex + messages.length;
    messages.push({
      msgIndex: idx,
      sender: cur.sender.trim(),
      channel: "whatsapp",
      timestamp: cur.timestamp,
      rawText,
      contentHash: sha256(`whatsapp:${cur.sender.trim()}:${rawText}`),
      language: detectLanguageHint(rawText),
    });
    cur = null;
  };

  for (const line of lines) {
    const m = line.match(waBracket) || line.match(waDash);
    if (m) {
      flush();
      cur = { timestamp: m[1].trim(), sender: m[2].trim(), lines: [m[3]] };
    } else if (cur) {
      cur.lines.push(line);
    } else if (line.trim()) {
      cur = { sender: "Client", lines: [line] };
    }
  }
  flush();

  return messages;
}

/**
 * Parses basic RFC 822 .eml email files (extracts From, Subject, Date, plain body).
 */
export function parseEmlFile(content: string, startIndex = 1): RawParsedMessage[] {
  const normalized = content.replace(/\r\n/g, "\n");
  const sepIdx = normalized.indexOf("\n\n");
  const headerPart = sepIdx >= 0 ? normalized.slice(0, sepIdx) : "";
  let bodyPart = sepIdx >= 0 ? normalized.slice(sepIdx + 2) : normalized;

  const getHeader = (name: string) => {
    const re = new RegExp(`^${name}:\\s*(.+)$`, "im");
    return headerPart.match(re)?.[1]?.trim();
  };

  const from = (getHeader("From") || "Client").replace(/<[^>]+>/g, "").trim();
  const subject = getHeader("Subject");
  const date = getHeader("Date");

  // If multipart, extract first text/plain section
  const boundaryMatch = headerPart.match(/boundary="?([^";\s]+)"?/i);
  if (boundaryMatch) {
    const parts = bodyPart.split(`--${boundaryMatch[1]}`);
    const plain = parts.find((p) => /Content-Type:\s*text\/plain/i.test(p));
    if (plain) {
      const pSep = plain.indexOf("\n\n");
      bodyPart = pSep >= 0 ? plain.slice(pSep + 2).trim() : plain;
    }
  }

  // Decode simple quoted-printable soft line breaks
  bodyPart = bodyPart
    .replace(/=\n/g, "")
    .replace(/=3D/gi, "=")
    .replace(/=20/gi, " ")
    .replace(/--[^\n]*--$/, "")
    .trim();

  // Strip quoted history after "On ... wrote:" only if there is real content above
  const quotedIdx = bodyPart.search(/\nOn .+ wrote:\n/i);
  if (quotedIdx > 40) {
    bodyPart = bodyPart.slice(0, quotedIdx).trim();
  }

  const fullText = subject ? `Subject: ${subject}\n\n${bodyPart}` : bodyPart;
  if (!fullText.trim()) return [];

  return [
    {
      msgIndex: startIndex,
      sender: from || "Client",
      channel: "email",
      timestamp: date,
      rawText: fullText,
      contentHash: sha256(`email:${from}:${fullText}`),
      language: detectLanguageHint(fullText),
    },
  ];
}

/**
 * Auto-detects WhatsApp export, .eml email, or plain pasted text.
 */
export function parseClientInput(
  rawText: string,
  channelHint: "auto" | "whatsapp" | "email" | "paste" = "auto",
  startIndex = 1
): RawParsedMessage[] {
  const trimmed = rawText.replace(/\r\n/g, "\n").trim();
  if (!trimmed) return [];

  if (
    channelHint === "email" ||
    (channelHint === "auto" &&
      /(^|\n)(From:|MIME-Version:|Content-Type:)/im.test(trimmed) &&
      trimmed.includes("\n\n"))
  ) {
    return parseEmlFile(trimmed, startIndex);
  }

  if (
    channelHint === "whatsapp" ||
    (channelHint === "auto" &&
      /(^|\n)(\[\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}\s?(?:[APMapm]{2})?\s*[-–]\s*[^:]+:)/m.test(
        trimmed
      ))
  ) {
    return parseWhatsAppExport(trimmed, startIndex);
  }

  // Split plain chat lines with "Name:" or double newlines
  const chunks = trimmed
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length === 1) {
    return [
      {
        msgIndex: startIndex,
        sender: "Client",
        channel: "paste",
        rawText: trimmed,
        contentHash: sha256(`paste:${trimmed}`),
        language: detectLanguageHint(trimmed),
      },
    ];
  }

  return chunks.map((chunk, i) => {
    const speakerMatch = chunk.match(/^([A-Z][a-zA-Z0-9 .'\-()]{1,28}):\s*([\s\S]+)$/);
    const sender = speakerMatch ? speakerMatch[1].trim() : "Client";
    const text = speakerMatch ? speakerMatch[2].trim() : chunk;
    return {
      msgIndex: startIndex + i,
      sender,
      channel: "paste",
      rawText: text,
      contentHash: sha256(`paste:${sender}:${text}`),
      language: detectLanguageHint(text),
    };
  });
}
