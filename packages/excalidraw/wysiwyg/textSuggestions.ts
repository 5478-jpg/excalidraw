/**
 * Word completions for the text editor, drawn from the words already on the
 * canvas: a drawing tends to repeat its own vocabulary (a service's name, a
 * team, a step), and completing it keeps the labels consistent. No
 * dictionary, no network: an empty canvas suggests nothing.
 */

// a word: letters, marks and digits, joined by an apostrophe, a hyphen or an
// underscore (in any script)
const WORD_RE = /[\p{L}\p{M}\p{N}]+(?:['’_-][\p{L}\p{M}\p{N}]+)*/gu;
// the word the caret is at the end of
const TRAILING_WORD_RE = /[\p{L}\p{M}\p{N}]+(?:['’_-][\p{L}\p{M}\p{N}]+)*$/u;

/** the fewest characters typed before anything is suggested */
export const MIN_PREFIX_LENGTH = 2;
/** the shortest word worth suggesting */
const MIN_WORD_LENGTH = 4;

export type WordIndex = ReadonlyMap<string, { word: string; count: number }>;

const addWords = (
  index: Map<string, { word: string; count: number }>,
  text: string,
) => {
  for (const [word] of text.matchAll(WORD_RE)) {
    if (word.length < MIN_WORD_LENGTH) {
      continue;
    }
    const key = word.toLocaleLowerCase();
    const entry = index.get(key);
    if (entry) {
      entry.count++;
    } else {
      // the first spelling met is the one suggested
      index.set(key, { word, count: 1 });
    }
  }
  return index;
};

/** the words of the given texts, each with how often it appears */
export const buildWordIndex = (texts: readonly string[]): WordIndex => {
  const index = new Map<string, { word: string; count: number }>();
  for (const text of texts) {
    addWords(index, text);
  }
  return index;
};

export type TextSuggestion = {
  /** where the word being typed starts in the text */
  start: number;
  /** what was typed of it */
  prefix: string;
  /** the word it completes to */
  word: string;
  /** what the completion adds after the caret */
  suffix: string;
};

/**
 * The completion for the word the caret ends, if any.
 *
 * Only at the end of a line: mid-line, the completion would cover the text
 * that follows the caret. `otherWords` are the words of the rest of the
 * canvas; the text being edited adds its own words, but not the one being
 * typed (it would always complete to itself).
 */
export const getTextSuggestion = (
  text: string,
  caret: number,
  otherWords: WordIndex,
): TextSuggestion | null => {
  const next = text[caret];
  if (next !== undefined && next !== "\n") {
    return null;
  }
  const match = text.slice(0, caret).match(TRAILING_WORD_RE);
  if (!match || match[0].length < MIN_PREFIX_LENGTH) {
    return null;
  }
  const prefix = match[0];
  const start = caret - prefix.length;
  const key = prefix.toLocaleLowerCase();

  const ownWords = buildWordIndex([text.slice(0, start), text.slice(caret)]);
  const counts = new Map<string, { word: string; count: number }>();
  for (const index of [otherWords, ownWords]) {
    for (const [wordKey, { word, count }] of index) {
      if (wordKey.length > key.length && wordKey.startsWith(key)) {
        const entry = counts.get(wordKey);
        counts.set(wordKey, {
          word: entry?.word ?? word,
          count: (entry?.count ?? 0) + count,
        });
      }
    }
  }
  // the more often it's on the canvas the better, then the shorter (the
  // nearer to what's typed), then the first alphabetically: stable as you
  // type
  let best: { word: string; count: number } | null = null;
  for (const candidate of counts.values()) {
    if (
      !best ||
      candidate.count > best.count ||
      (candidate.count === best.count &&
        (candidate.word.length < best.word.length ||
          (candidate.word.length === best.word.length &&
            candidate.word < best.word)))
    ) {
      best = candidate;
    }
  }
  if (!best) {
    return null;
  }
  return {
    start,
    prefix,
    word: best.word,
    // what shows after the caret; accepted, the word as it's spelled on the
    // canvas replaces what was typed ("pos" → "PostgreSQL")
    suffix: best.word.slice(prefix.length),
  };
};

/** the text with the suggestion accepted, and the caret after the word */
export const acceptTextSuggestion = (
  text: string,
  suggestion: TextSuggestion,
) => {
  const end = suggestion.start + suggestion.prefix.length;
  return {
    text: text.slice(0, suggestion.start) + suggestion.word + text.slice(end),
    caret: suggestion.start + suggestion.word.length,
  };
};
