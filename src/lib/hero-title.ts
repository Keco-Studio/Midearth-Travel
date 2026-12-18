export type HeroTitleSegment = {
  text: string;
  useChineseBrandFont: boolean;
};

const CHINESE_BRAND_NAME = "中环旅游";

export function splitHeroTitle(title: string): HeroTitleSegment[] {
  const segments: HeroTitleSegment[] = [];
  let start = 0;
  let match = title.indexOf(CHINESE_BRAND_NAME);

  while (match !== -1) {
    if (match > start) {
      segments.push({
        text: title.slice(start, match),
        useChineseBrandFont: false,
      });
    }
    segments.push({ text: CHINESE_BRAND_NAME, useChineseBrandFont: true });
    start = match + CHINESE_BRAND_NAME.length;
    match = title.indexOf(CHINESE_BRAND_NAME, start);
  }

  if (start < title.length || segments.length === 0) {
    segments.push({
      text: title.slice(start),
      useChineseBrandFont: false,
    });
  }

  return segments;
}
