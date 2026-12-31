import sanitizeHtml from "sanitize-html";

const lineBreakTextTags = new Set(["p", "h2", "h3", "li", "strong", "em", "u", "a"]);

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "h2", "h3", "strong", "em", "u", "ul", "ol", "li", "a"],
  allowedAttributes: { a: ["href"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesAppliedToAttributes: ["href"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  textFilter: (text, tagName) =>
    tagName && lineBreakTextTags.has(tagName)
      ? text.replace(/\r\n?|\n/g, "<br />")
      : text,
  transformTags: {
    a: (_tagName, attributes) => {
      const attribs: sanitizeHtml.Attributes = {};
      if (attributes.href && isSafeRichTextHref(attributes.href)) {
        attribs.href = attributes.href;
      }

      return { tagName: "a", attribs };
    },
  },
};

export function isSafeRichTextHref(href: string): boolean {
  const value = href.trim();
  if (!value || value.startsWith("//")) return false;
  if (value.startsWith("/") || value.startsWith("#") || value.startsWith("?")) return true;

  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export function normalizeRichText(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const candidate = looksLikeMarkup(trimmed) ? trimmed : plainTextToMarkup(trimmed);
  const cleaned = sanitizeHtml(candidate, sanitizeOptions);
  return hasVisibleContent(cleaned) ? cleaned : "";
}

export function richTextToPlainText(value: string): string {
  const withBreaks = normalizeRichText(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(h2|h3|p|li)>/gi, "\n");

  return sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function sliceRichText(value: string, start: number, end: number): string {
  if (start >= end) return "";

  const markup = normalizeRichText(value);
  const rawText = sanitizeHtml(
    markup.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(h2|h3|p|li)>/gi, "\n"),
    { allowedTags: [], allowedAttributes: {} },
  );
  const collapsedText = rawText.replace(/\n{3,}/g, "\n\n");
  let plainOffset = -(collapsedText.length - collapsedText.trimStart().length);
  let consecutiveBreaks = 0;
  let rawStart = rawText.length;
  let rawEnd = rawText.length;

  for (let rawOffset = 0; rawOffset < rawText.length; rawOffset += 1) {
    consecutiveBreaks = rawText[rawOffset] === "\n" ? consecutiveBreaks + 1 : 0;
    if (consecutiveBreaks > 2) continue;
    if (plainOffset === start) rawStart = rawOffset;
    if (plainOffset === end) {
      rawEnd = rawOffset;
      break;
    }
    plainOffset += 1;
  }

  if (rawStart >= rawEnd) return "";

  const frames: { included: boolean }[] = [];
  let closedFrame: { included: boolean } | undefined;
  let textOffset = 0;

  function includeFrames() {
    for (const frame of frames) frame.included = true;
  }

  return sanitizeHtml(markup, {
    ...sanitizeOptions,
    onOpenTag: (name) => {
      const structural = ["br", "p", "h2", "h3", "ul", "ol", "li"].includes(name);
      const included = structural && textOffset >= rawStart && textOffset < rawEnd;
      frames.push({ included });
      if (included) includeFrames();
      if (name === "br") textOffset += 1;
    },
    onCloseTag: (name) => {
      closedFrame = frames.pop();
      if (["h2", "h3", "p", "li"].includes(name)) textOffset += 1;
    },
    textFilter: (text) => {
      const selected = text.slice(
        Math.max(0, rawStart - textOffset),
        Math.max(0, rawEnd - textOffset),
      );
      textOffset += text.length;
      if (selected) includeFrames();
      return selected;
    },
    exclusiveFilter: () => !closedFrame?.included,
  });
}

function looksLikeMarkup(value: string): boolean {
  return /<\/?[a-z][^>]*>/i.test(value);
}

function plainTextToMarkup(value: string): string {
  return value
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeText(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function hasVisibleContent(value: string): boolean {
  return (
    sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
      .replace(/&nbsp;/g, " ")
      .trim().length > 0
  );
}
