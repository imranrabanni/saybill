/** Script repair is voice-only; photos and typed descriptions are unchanged. */
export const hasDevanagari = (text: string) => /[\u0900-\u097f\ua8e0-\ua8ff\u1cd0-\u1cff]/u.test(text);

export const jobTextDirection = (text: string): "rtl" | "ltr" =>
  /\p{Script=Arabic}/u.test(text) ? "rtl" : "ltr";

/** Only Devanagari words go to AI. Latin names, Arabic and numeric amounts never do. */
export async function enforceVoiceScript(
  text: string,
  convert: (words: string[]) => Promise<unknown>,
): Promise<string> {
  // Devanagari digits have an exact, non-AI conversion to the same numeric value.
  const source = text.replace(/[\u0966-\u096f]/gu, (digit) =>
    String(digit.charCodeAt(0) - 0x0966),
  );
  const spans = [...source.matchAll(/[\u0900-\u0965\u0970-\u097f\ua8e0-\ua8ff\u1cd0-\u1cff]+/gu)];
  if (spans.length === 0) return source;
  const converted = await convert(spans.map((span) => span[0]));
  if (
    !Array.isArray(converted) ||
    converted.length !== spans.length ||
    !converted.every(
      (word: unknown) =>
        typeof word === "string" &&
        /\p{Script=Arabic}/u.test(word) &&
        /^[\p{Script=Arabic}\p{M} \u200c\u200d]+$/u.test(word) &&
        !/\p{N}/u.test(word) &&
        word.length <= 200,
    )
  ) {
    throw new Error("Could not safely convert the voice script");
  }
  let index = 0;
  const result = source.replace(
    /[\u0900-\u0965\u0970-\u097f\ua8e0-\ua8ff\u1cd0-\u1cff]+/gu,
    () => String(converted[index++]),
  );
  if (hasDevanagari(result)) throw new Error("Voice script still contains Devanagari");
  return result;
}