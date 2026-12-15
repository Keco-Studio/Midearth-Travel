import type { TourDay } from "../data/tours.ts";
import { richTextToPlainText } from "./rich-text-content.ts";

const DAY_HEADING_SEPARATOR_SOURCE = "[：:｜|、.．–—-]";
const CHINESE_DAY_NUMBER_SOURCE = "(?:\\d+|[零〇一二两三四五六七八九十]+)";
const ENGLISH_DAY_HEADING_SOURCE =
  `Day\\s+\\d+(?:\\s*\\([^)]*\\))?\\s*${DAY_HEADING_SEPARATOR_SOURCE}`;
const CHINESE_DAY_HEADING_SOURCE =
  `第\\s*${CHINESE_DAY_NUMBER_SOURCE}\\s*天\\s*${DAY_HEADING_SEPARATOR_SOURCE}`;

/** Matches common English and Chinese day headings, including ':' and '｜'. */
export const DAY_HEADING_PATTERN = new RegExp(
  `${ENGLISH_DAY_HEADING_SOURCE}|${CHINESE_DAY_HEADING_SOURCE}`,
  "i",
);

const DAY_HEADING_SPLIT_PATTERN = new RegExp(
  `(?=${ENGLISH_DAY_HEADING_SOURCE}|${CHINESE_DAY_HEADING_SOURCE})`,
  "i",
);
const ENGLISH_DAY_SEGMENT_PATTERN = new RegExp(
  `^Day\\s+(\\d+)(?:\\s*\\(([^)]*)\\))?\\s*${DAY_HEADING_SEPARATOR_SOURCE}\\s*([\\s\\S]*)$`,
  "i",
);
const CHINESE_DAY_SEGMENT_PATTERN = new RegExp(
  `^第\\s*(${CHINESE_DAY_NUMBER_SOURCE})\\s*天\\s*${DAY_HEADING_SEPARATOR_SOURCE}\\s*([\\s\\S]*)$`,
);

const chineseDigitValues: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

const narrativeStartPattern =
  /(?:\b(?:Depart|Arrive|Visit|Continue|Transfer|Overnight|Today|After|In the|This morning|We |Our |Upon |Enjoy |Pick )\b|我们|今天|今日|早餐后|午餐后|晚餐后|抵达后?|到达后?|随后|之后|接着|上午|下午|晚上)/;

export function hasDayByDayHeading(text: string): boolean {
  return DAY_HEADING_PATTERN.test(text);
}

export function parseItineraryFromRichText(description: string): TourDay[] {
  // CMS day headings are normally bold. Preserve the boundary after the heading
  // so the route title and narrative can be separated after stripping markup.
  const plain = richTextToPlainText(
    description.replace(/<\/strong>\s*/gi, "</strong><br />"),
  );
  if (!plain || !hasDayByDayHeading(plain)) {
    return [];
  }

  const segments = plain.split(DAY_HEADING_SPLIT_PATTERN).filter(Boolean);
  const days: TourDay[] = [];

  for (const segment of segments) {
    const trimmedSegment = segment.trim();
    const englishMatch = ENGLISH_DAY_SEGMENT_PATTERN.exec(trimmedSegment);
    const chineseMatch = CHINESE_DAY_SEGMENT_PATTERN.exec(trimmedSegment);
    if (!englishMatch && !chineseMatch) continue;

    const day = parseDayNumber(englishMatch?.[1] ?? chineseMatch?.[1] ?? "");
    if (!Number.isFinite(day)) continue;

    const note = englishMatch?.[2]?.trim() || undefined;
    const bodySource = englishMatch?.[3] ?? chineseMatch?.[2] ?? "";
    const { title, description: body } = splitDayTitleAndBody(bodySource);
    if (!title && !body) continue;

    const dayEntry: TourDay = {
      day,
      title: title || `Day ${day}`,
      description: body || undefined,
    };
    if (note) dayEntry.note = note;
    days.push(dayEntry);
  }

  return days;
}

function parseDayNumber(value: string): number {
  if (/^\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }

  const [tensText, onesText, extra] = value.split("十");
  if (extra !== undefined) return Number.NaN;

  if (onesText === undefined) {
    return chineseDigitValues[tensText] ?? Number.NaN;
  }

  const tens = tensText ? chineseDigitValues[tensText] : 1;
  const ones = onesText ? chineseDigitValues[onesText] : 0;
  return tens === undefined || ones === undefined
    ? Number.NaN
    : tens * 10 + ones;
}

export function splitDayTitleAndBody(afterColon: string): {
  title: string;
  description: string;
} {
  const trimmed = afterColon.trim();
  if (!trimmed) {
    return { title: "", description: "" };
  }

  const newlineIndex = trimmed.indexOf("\n");
  if (newlineIndex !== -1) {
    const firstLine = trimmed.slice(0, newlineIndex).trim();
    const rest = trimmed.slice(newlineIndex + 1).trim();

    if (firstLine && isCompactDayTitle(firstLine)) {
      return { title: firstLine, description: rest };
    }
  }

  const narrative = narrativeStartPattern.exec(trimmed);
  if (narrative?.index && narrative.index > 0 && narrative.index <= 160) {
    const title = trimmed.slice(0, narrative.index).trim().replace(/[.,;:\s]+$/u, "");
    const description = trimmed.slice(narrative.index).trim();
    if (title) {
      return { title, description };
    }
  }

  if (newlineIndex === -1 && isCompactDayTitle(trimmed)) {
    return { title: trimmed, description: "" };
  }

  return {
    title: compactFallbackTitle(trimmed),
    description: trimmed,
  };
}

function isCompactDayTitle(value: string): boolean {
  return value.length <= 120 && !narrativeStartPattern.test(value);
}

function compactFallbackTitle(value: string): string {
  const firstSentence = value.split(/(?<=\.)\s+/)[0]?.trim() ?? "";
  if (firstSentence && firstSentence.length <= 100) {
    return firstSentence;
  }

  return value.length > 80 ? `${value.slice(0, 80).trim()}…` : value;
}
