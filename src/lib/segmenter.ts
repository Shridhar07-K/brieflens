import { ParsedMessage } from "./types";

/**
 * Splits messy pasted chat logs, email threads, or plain paragraphs
 * into indexed messages so requirements can cite exact message IDs.
 */
export function segmentThread(rawText: string, isFollowUp = false, startIndex = 1): ParsedMessage[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  // Pattern 1: WhatsApp / Slack style timestamps or "Name:" lines
  // e.g. "[10:12 AM] Sarah: ..." or "Sarah (Client):" or "From: sarah@acme.com"
  const lines = normalized.split("\n");
  const messages: ParsedMessage[] = [];

  const headerRegex =
    /^(?:\[?(\d{1,2}[:.]\d{2}(?:\s?[APMapm]{2})?(?:,\s?[\d/\-]+)?)\]?\s*[-–]?\s*)?(From:|Subject:|To:|Date:|([A-Z][a-zA-Z0-9 .'\-()]{1,30}):)\s*(.*)$/;
  const dashSeparatorRegex = /^-{3,}|^={3,}|^On .+ wrote:$/;

  let currentSender = isFollowUp ? "Client (Reply)" : "Client";
  let currentTimestamp: string | undefined;
  let currentChannel: "email" | "chat" | "note" = "note";
  let buffer: string[] = [];
  let msgNum = startIndex;

  const hasEmailHeaders = /(^|\n)(From:|Subject:|Dear |Hi .*,|Best,|Regards,|Thanks,)/im.test(normalized);
  const hasChatHints = /(^|\n)(\[?\d{1,2}:\d{2}|[A-Z][a-z]+(\s\([A-Za-z]+\))?:)/m.test(normalized);
  const defaultChannel: "email" | "chat" | "note" = hasEmailHeaders
    ? "email"
    : hasChatHints
    ? "chat"
    : "note";

  const flush = () => {
    const text = buffer.join("\n").trim();
    if (!text) return;
    messages.push({
      id: `msg_${msgNum}`,
      index: msgNum,
      sender: currentSender,
      timestamp: currentTimestamp,
      channel: currentChannel,
      text,
      isFollowUp,
    });
    msgNum += 1;
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (dashSeparatorRegex.test(trimmed)) {
      flush();
      currentTimestamp = undefined;
      continue;
    }

    const match = trimmed.match(headerRegex);
    if (match) {
      const [, ts, labelToken, namedSender, rest] = match;
      if (labelToken === "From:") {
        flush();
        currentSender = rest.replace(/<[^>]+>/g, "").trim() || "Client";
        currentChannel = "email";
        continue;
      }
      if (labelToken === "Date:") {
        currentTimestamp = rest.trim();
        continue;
      }
      if (labelToken === "To:") {
        continue;
      }
      if (labelToken === "Subject:") {
        flush();
        currentChannel = "email";
        if (rest.trim()) buffer.push(`Subject: ${rest.trim()}`);
        continue;
      }
      if (namedSender && !/^(http|https|note|todo|ps|p\.s|update|deadline|budget|pages|features)$/i.test(namedSender.trim())) {
        flush();
        currentSender = namedSender.trim();
        currentTimestamp = ts?.trim();
        currentChannel = defaultChannel === "email" ? "email" : "chat";
        if (rest.trim()) buffer.push(rest.trim());
        continue;
      }
    }

    // Blank line splits standalone paragraphs when no explicit sender headers exist
    if (trimmed === "" && defaultChannel === "note" && buffer.length > 0) {
      flush();
      currentChannel = "note";
      continue;
    }

    if (trimmed !== "" || buffer.length > 0) {
      buffer.push(line);
    }
  }

  flush();

  // If the parser ended up with one huge block of an email or notes, keep it clean
  if (messages.length === 0) {
    return [
      {
        id: `msg_${startIndex}`,
        index: startIndex,
        sender: isFollowUp ? "Client (Reply)" : "Client",
        channel: defaultChannel,
        text: normalized,
        isFollowUp,
      },
    ];
  }

  // Merge tiny email-subject-only chunks into the next message if same sender
  const merged: ParsedMessage[] = [];
  for (let i = 0; i < messages.length; i++) {
    const cur = messages[i];
    if (cur.text.startsWith("Subject:") && cur.text.split("\n").length === 1 && messages[i + 1]) {
      messages[i + 1] = {
        ...messages[i + 1],
        text: `${cur.text}\n${messages[i + 1].text}`,
      };
      continue;
    }
    merged.push({
      ...cur,
      id: `msg_${startIndex + merged.length}`,
      index: startIndex + merged.length,
    });
  }

  return merged;
}
