import type { StudyDirection, Word } from '../types';

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR');
}

export function isAnswerMatch(userInput: string, expected: string): boolean {
  const normalizedInput = normalizeAnswer(userInput);
  if (!normalizedInput) return false;

  // Support comma or slash separated multiple valid meanings/answers
  const candidates = expected
    .split(/[,;/]/)
    .map((part) => normalizeAnswer(part))
    .filter(Boolean);

  if (normalizeAnswer(expected) === normalizedInput) return true;
  return candidates.includes(normalizedInput);
}

/**
 * Scrambles characters of a word while preserving spaces between multi-word phrases,
 * guaranteeing a different ordering whenever possible.
 */
export function scrambleWord(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= 1) return trimmed;

  const scrambleSegment = (segment: string): string => {
    const chars = Array.from(segment);
    if (chars.length <= 1) return segment;
    const uniqueChars = new Set(chars.map((c) => c.toLowerCase()));
    if (uniqueChars.size <= 1) return segment;

    let attempt = segment;
    for (let tries = 0; tries < 12; tries++) {
      attempt = shuffleArray(chars).join('');
      if (attempt !== segment) return attempt;
    }
    // Fallback: rotate by 1
    return [...chars.slice(1), chars[0]].join('');
  };

  return trimmed
    .split(' ')
    .map((part) => scrambleSegment(part))
    .join(' ');
}

export interface StudyPromptPair {
  prompt: string;
  answer: string;
  promptLang: string;
  answerLang: string;
  isReversed: boolean;
}

export function getStudyPair(
  word: Word,
  direction: StudyDirection,
  wordLang: string,
  meaningLang: string,
  forceReverse?: boolean
): StudyPromptPair {
  const reversed =
    forceReverse !== undefined
      ? forceReverse
      : direction === 'meaning_to_word'
        ? true
        : direction === 'mixed'
          ? Math.random() < 0.5
          : false;

  if (reversed) {
    return {
      prompt: word.meaning,
      answer: word.term,
      promptLang: meaningLang || 'tr-TR',
      answerLang: wordLang || 'en-US',
      isReversed: true,
    };
  }

  return {
    prompt: word.term,
    answer: word.meaning,
    promptLang: wordLang || 'en-US',
    answerLang: meaningLang || 'tr-TR',
    isReversed: false,
  };
}

export function buildMultipleChoiceOptions(
  targetWord: Word,
  allWords: Word[],
  isReversed: boolean,
  optionCount = 4
): string[] {
  const correctText = isReversed ? targetWord.term : targetWord.meaning;
  const pool = shuffleArray(
    allWords
      .filter((w) => w.id !== targetWord.id)
      .map((w) => (isReversed ? w.term : w.meaning))
      .filter(
        (text) =>
          text.trim() &&
          normalizeAnswer(text) !== normalizeAnswer(correctText)
      )
  );

  const uniqueDistractors: string[] = [];
  const seen = new Set<string>([normalizeAnswer(correctText)]);
  for (const item of pool) {
    const key = normalizeAnswer(item);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueDistractors.push(item);
    }
    if (uniqueDistractors.length >= optionCount - 1) break;
  }

  return shuffleArray([correctText, ...uniqueDistractors]);
}
