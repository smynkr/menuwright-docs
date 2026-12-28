const WORDS_PER_MINUTE = 220;

/** Whole minutes to read a guide's Markdown, never less than one. */
export function readingMinutes(markdown: string): number {
  const words = markdown
    .replace(/<[^>]*>/g, ' ')
    .replace(/\]\([^)]*\)/g, ' ')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
