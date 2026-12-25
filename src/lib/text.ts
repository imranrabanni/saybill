// The PDF is in English: its font covers Latin characters only.
const REPLACEMENTS: [RegExp, string][] = [
  [/[\u2018\u2019\u02BC]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/[\u2013\u2014\u2212]/g, "-"],
  [/\u2026/g, "..."],
  [/[\u00A0\u2009\u202F]/g, " "],
  [/[\u200B-\u200F\u2066-\u2069\uFEFF]/g, ""],
  [/\u2022/g, "-"],
];

export function toLatin(text: string): string {
  return REPLACEMENTS.reduce((s, [from, to]) => s.replace(from, to), text);
}

export function isEnglishText(text: string): boolean {
  return /^[\n\r\t\x20-\x7E\u00A1-\u00FF]*$/.test(toLatin(text));
}

export const ENGLISH_HINT = "Please type this in English letters.";
