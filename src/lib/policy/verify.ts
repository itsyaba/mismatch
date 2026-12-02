const MIN_QUOTE_CHARS = 15;

/** Lower-cases, straightens quotes and collapses whitespace, remembering where each character came from. */
function normalise(text: string): { value: string; origin: number[] } {
  let value = "";
  const origin: number[] = [];
  let lastWasSpace = true;
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (/\s/.test(ch)) {
      if (lastWasSpace) continue;
      ch = " ";
      lastWasSpace = true;
    } else {
      lastWasSpace = false;
      if (ch === "‘" || ch === "’") ch = "'";
      else if (ch === "“" || ch === "”" || ch === "«" || ch === "»") ch = '"';
      const lower = ch.toLowerCase();
      if (lower.length === 1) ch = lower;
    }
    value += ch;
    origin.push(i);
  }
  return { value, origin };
}

/**
 * Finds a quote in the policy text. Returns offsets into the original text, or null when the
 * words are not there. This is the only gate between model output and what the founder sees:
 * a quote that cannot be located is discarded, never shown.
 */
export function locateQuote(text: string, quote: string): { start: number; end: number } | null {
  const needle = normalise(quote).value.trim();
  if (needle.length < MIN_QUOTE_CHARS) return null;
  const haystack = normalise(text);
  const at = haystack.value.indexOf(needle);
  if (at === -1) return null;
  return { start: haystack.origin[at], end: haystack.origin[at + needle.length - 1] + 1 };
}
