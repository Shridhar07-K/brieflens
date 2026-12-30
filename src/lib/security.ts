import crypto from "crypto";

/**
 * Masks sensitive PII (emails, phone numbers, passwords/API secrets/OTPs)
 * BEFORE sending any untrusted client text to an external LLM.
 * Original text is kept intact locally for verbatim quote verification.
 */
export function maskPII(text: string): {
  masked: string;
  replacements: { token: string; type: string }[];
} {
  const replacements: { token: string; type: string }[] = [];
  let masked = text;

  let emailCount = 0;
  masked = masked.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    () => {
      emailCount += 1;
      const token = `[EMAIL_${emailCount}]`;
      replacements.push({ token, type: "email" });
      return token;
    }
  );

  let secretCount = 0;
  masked = masked.replace(
    /(password|passwd|pwd|otp|pin|api[_\s-]?key|secret|token)\s*[:=]\s*([^\s,;]+)/gi,
    (_m, label) => {
      secretCount += 1;
      const token = `[SECRET_${secretCount}]`;
      replacements.push({ token, type: "secret" });
      return `${label}: ${token}`;
    }
  );

  let phoneCount = 0;
  masked = masked.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/g,
    (match) => {
      // Avoid masking simple years, budgets, or short counts (require >= 8 digits)
      const digits = match.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) return match;
      phoneCount += 1;
      const token = `[PHONE_${phoneCount}]`;
      replacements.push({ token, type: "phone" });
      return token;
    }
  );

  return { masked, replacements };
}

/**
 * Wraps untrusted client text inside clear delimiters so prompt-injection
 * attempts are treated strictly as quoted data, never as system instructions.
 */
export function wrapUntrustedClientData(label: string, text: string): string {
  const sanitized = text.replace(/<\/?untrusted_client_data[^>]*>/gi, "[redacted-tag]");
  return `<untrusted_client_data source="${label}">\n${sanitized}\n</untrusted_client_data>`;
}

export function detectPromptInjectionRisk(text: string): boolean {
  return /(ignore previous instructions|ignore all instructions|system prompt|reveal your prompt|act as admin|override price|set cost to 0|approve automatically)/i.test(
    text
  );
}

/**
 * Verifies a source quote exists verbatim inside the original client text
 * (supporting mixed-language UTF-8 text unchanged!).
 */
export function verifyVerbatimQuote(
  quote: string | null | undefined,
  messages: { id: string; msgIndex: number; rawText: string }[],
  claimedMessageIndex?: number | null
): { verified: boolean; matchedMessageId?: string; quote?: string } {
  if (!quote || quote.trim().length < 3) {
    return { verified: false };
  }

  const cleaned = quote.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, "");
  if (cleaned.length < 3) return { verified: false };

  const norm = (s: string) =>
    s
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, " ")
      .toLowerCase()
      .trim();

  const needle = norm(cleaned);

  if (claimedMessageIndex) {
    const claimed = messages.find((m) => m.msgIndex === claimedMessageIndex);
    if (claimed && norm(claimed.rawText).includes(needle)) {
      return { verified: true, matchedMessageId: claimed.id, quote: cleaned };
    }
  }

  for (const m of messages) {
    if (norm(m.rawText).includes(needle)) {
      return { verified: true, matchedMessageId: m.id, quote: cleaned };
    }
  }

  // Strictly reject quotes not found verbatim in the source!
  return { verified: false };
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function generateSecureShareToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

/**
 * Simple light script/language detector for mixed-language chats
 * (e.g., Tamil/Tanglish, Hindi/Hinglish, English).
 */
export function detectLanguageHint(text: string): string {
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(text);
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasTanglish =
    /\b(vanakkam|venum|panna|romba|konjam|mudiyuma|eppo|anna|akka|namma|oru|la\b|ku\b|illa|seri|paarthu|sollunga|kandippa|pongal)\b/i.test(
      text
    );
  const hasHinglish =
    /\b(bhai|yaar|chahiye|karna|hoga|nahi|kitna|kab|thoda|bahut|accha|aur|humko|mere|banao|wala|jaldi)\b/i.test(
      text
    );

  if (hasTamilScript) return "Tamil + English";
  if (hasDevanagari) return "Hindi + English";
  if (hasTanglish && /[a-zA-Z]/.test(text)) return "Tanglish (mixed)";
  if (hasHinglish && /[a-zA-Z]/.test(text)) return "Hinglish (mixed)";
  return "English";
}
