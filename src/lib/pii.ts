import type { FreshnessTier } from "@/types/bidsight";

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const CARD_RE = /\b(?:\d[ -]*?){13,16}\b/g;

export interface PiiScanResult {
  redactedText: string;
  findingsCount: number;
  categories: string[];
}

export function scanAndRedactPii(
  input: string,
  applyRedaction = true
): PiiScanResult {
  const categories = new Set<string>();
  let findingsCount = 0;

  const countMatches = (re: RegExp, label: string) => {
    const matches = input.match(re);
    if (matches && matches.length > 0) {
      findingsCount += matches.length;
      categories.add(label);
    }
  };

  countMatches(EMAIL_RE, "email");
  countMatches(PHONE_RE, "phone");
  countMatches(SSN_RE, "ssn");
  countMatches(CARD_RE, "payment_card");

  if (!applyRedaction) {
    return {
      redactedText: input,
      findingsCount,
      categories: Array.from(categories),
    };
  }

  const redactedText = input
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(SSN_RE, "[REDACTED_SSN]")
    .replace(CARD_RE, "[REDACTED_NUMBER]")
    .replace(PHONE_RE, "[REDACTED_PHONE]");

  return {
    redactedText,
    findingsCount,
    categories: Array.from(categories),
  };
}

export function computeFreshnessTier(effectiveDateIso: string): FreshnessTier {
  const parsed = Date.parse(effectiveDateIso);
  if (Number.isNaN(parsed)) return "ACTIVE";
  const ageDays = (Date.now() - parsed) / (1000 * 60 * 60 * 24);
  if (ageDays <= 365) return "ACTIVE";
  if (ageDays <= 730) return "AGING";
  return "ARCHIVED";
}
