// Deterministic due-date reading. Everything is relative to the meeting date (UTC maths, no time zones).
// Anything that cannot be read to one calendar day is returned as `vague`, never guessed.

export type DueResult =
  | { kind: "date"; iso: string; phrase: string; note?: string }
  | { kind: "vague"; phrase: string }
  | { kind: "none" };

const DAY = 86_400_000;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WD_PREFIX = "(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat|sun)[a-z]*\\.?,?\\s+)?";
const MON_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

export const isIso = (s: string) => /^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && toIso(parseIso(s)) === s;
export function parseIso(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
export function toIso(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}
const monthIndex = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.slice(0, 3).toLowerCase()));

/** "Fri 4 Dec 2026" */
export function formatDate(iso: string): string {
  const t = parseIso(iso);
  const d = new Date(t);
  return `${WEEKDAYS[d.getUTCDay()].slice(0, 3).replace(/^./, (c) => c.toUpperCase())} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3).replace(/^./, (c) => c.toUpperCase())} ${d.getUTCFullYear()}`;
}

/** "Thu 3 Dec" */
export const shortDate = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

const VAGUE = /\b(soon|asap|as soon as (?:possible|you can)|shortly|when (?:you|we) (?:can|get a chance)|at some point|sometime|some time|in a bit|in due course|before long|later on|eventually|next week sometime)\b/i;

/** Find a due phrase in one sentence. */
export function resolveDue(text: string, meetingIso: string): DueResult {
  const base = parseIso(meetingIso);
  const dow = new Date(base).getUTCDay();
  const t = text;

  // Explicit ISO date.
  let m = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (m && isIso(m[1])) return { kind: "date", iso: m[1], phrase: m[0] };

  // "Dec 5", "December 5th", "5 Dec", "the 5th of December"
  m = t.match(new RegExp(`\\b${WD_PREFIX}${MON_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"));
  let day: number | undefined, mon: number | undefined, phrase = "";
  if (m) { mon = monthIndex(m[1]); day = Number(m[2]); phrase = m[0]; }
  else {
    m = t.match(new RegExp(`\\b${WD_PREFIX}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON_RE}\\b`, "i"));
    if (m) { mon = monthIndex(m[2]); day = Number(m[1]); phrase = m[0]; }
  }
  if (day !== undefined && mon !== undefined && mon >= 0 && day >= 1 && day <= 31) {
    const y = new Date(base).getUTCFullYear();
    for (const yy of [y, y + 1]) {
      const iso = toIso(Date.UTC(yy, mon, day));
      if (new Date(parseIso(iso)).getUTCMonth() === mon && parseIso(iso) >= base) return { kind: "date", iso, phrase };
    }
  }

  // "the 14th" (next occurrence of that day-of-month)
  m = t.match(/\b(?:by|on|before|until)\s+the\s+(\d{1,2})(?:st|nd|rd|th)\b/i);
  if (m) {
    const dd = Number(m[1]);
    const b = new Date(base);
    for (let k = 0; k < 3; k++) {
      const cand = Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + k, dd);
      if (new Date(cand).getUTCDate() === dd && cand >= base) {
        return { kind: "date", iso: toIso(cand), phrase: m[0], note: `read "the ${dd}th" as the next ${dd}th on or after the meeting` };
      }
    }
  }

  if (/\b(end of (?:the )?month|eom)\b/i.test(t)) {
    const b = new Date(base);
    const last = Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0);
    return { kind: "date", iso: toIso(last), phrase: t.match(/\b(end of (?:the )?month|eom)\b/i)![0] };
  }
  m = t.match(/\b(end of (?:the )?week|eow)\b/i);
  if (m) {
    const toFri = dow <= 5 ? 5 - dow : 6; // Sat -> next Fri
    return { kind: "date", iso: toIso(base + toFri * DAY), phrase: m[0], note: "read as that week's Friday" };
  }
  m = t.match(/\b(by )?(tomorrow)\b/i);
  if (m) return { kind: "date", iso: toIso(base + DAY), phrase: m[0] };
  m = t.match(/\b(?:by )?(today|tonight|(?:by )?(?:end of (?:the )?day|eod|close of business|cob))\b/i);
  if (m) return { kind: "date", iso: meetingIso, phrase: m[0], note: "read as the meeting day" };

  m = t.match(/\bin (\d{1,2}|a|one|two|three|four|five) (day|week)s?\b/i);
  if (m) {
    const words: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
    const n = words[m[1].toLowerCase()] ?? Number(m[1]);
    return { kind: "date", iso: toIso(base + n * (m[2].toLowerCase() === "week" ? 7 : 1) * DAY), phrase: m[0] };
  }

  // Weekdays. "Friday"/"this Friday" = the next such day after the meeting. "next Friday" = that day in the following calendar week.
  m = t.match(new RegExp(`\\b(?:(next|this|coming)\\s+)?(${WEEKDAYS.join("|")})\\b`, "i"));
  if (m) {
    const target = WEEKDAYS.indexOf(m[2].toLowerCase());
    const qual = (m[1] || "").toLowerCase();
    let delta = (target - dow + 7) % 7;
    if (delta === 0) delta = 7;
    let note: string | undefined;
    if (qual === "next") {
      const monday = base - ((dow + 6) % 7) * DAY;
      delta = Math.round((monday + 7 * DAY + ((target + 6) % 7) * DAY - base) / DAY);
      note = `read "next ${WEEKDAYS[target]}" as ${WEEKDAYS[target]} of the following calendar week`;
    } else if (!qual) {
      note = `read "${WEEKDAYS[target]}" as the first one after the meeting`;
    }
    return { kind: "date", iso: toIso(base + delta * DAY), phrase: m[0], note };
  }

  m = t.match(/\bnext week\b/i);
  if (m) return { kind: "vague", phrase: m[0] };
  m = t.match(VAGUE);
  if (m) return { kind: "vague", phrase: m[0] };
  return { kind: "none" };
}
