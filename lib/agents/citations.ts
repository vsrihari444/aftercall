const MIN_QUOTE_LENGTH = 12;

export function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function squashPunctuation(value: string): string {
  return normalizeForMatch(value).replace(/[^a-z0-9 ]/g, "");
}

export type CitationCheck = {
  ok: boolean;
  note: string;
};

/**
 * A quote counts only when it is a continuous excerpt of the source.
 * Whitespace and straight/curly quotes are normalized. Paraphrases fail.
 */
export function quoteIsGrounded(quote: string, source: string): CitationCheck {
  const normalizedQuote = normalizeForMatch(quote);
  if (normalizedQuote.length < MIN_QUOTE_LENGTH) {
    return { ok: false, note: "Quote is too short to count as evidence." };
  }

  const normalizedSource = normalizeForMatch(source);
  if (normalizedSource.includes(normalizedQuote)) {
    return { ok: true, note: "Continuous excerpt of the source." };
  }

  const squashedQuote = squashPunctuation(quote);
  const squashedSource = squashPunctuation(source);
  if (squashedQuote.length >= MIN_QUOTE_LENGTH && squashedSource.includes(squashedQuote)) {
    return { ok: true, note: "Excerpt matches after ignoring punctuation." };
  }

  return { ok: false, note: "This quote does not appear in the source." };
}
