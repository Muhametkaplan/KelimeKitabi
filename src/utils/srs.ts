import type { SrsRating, Word, WordStatus } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const AGAIN_DELAY_MS = 10 * 60 * 1000; // 10 minutes
export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;
export const MAX_EASE_FACTOR = 3.0;
export const MAX_INTERVAL_DAYS = 365;
const DAY_ROLLOVER_HOUR = 4; // Like Anki: new study day starts at 04:00 local time

export interface SrsOutcome {
  srsInterval: number;
  srsEaseFactor: number;
  srsRepetitions: number;
  nextReviewAt: number;
  status: WordStatus;
  correctStreak: number;
  previewLabel: string;
}

export interface SrsWordState {
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number | null;
}

/**
 * Computes the timestamp for N calendar days from now, anchored at 04:00 local time
 * so reviews scheduled "1 day later" at 23:00 are ready the next morning.
 */
export function computeNextReviewTimestamp(now: number, intervalDays: number): number {
  if (intervalDays <= 0) {
    return now + AGAIN_DELAY_MS;
  }

  const base = new Date(now);
  // If studying between 00:00 and 03:59, treat it as part of the previous study day
  if (base.getHours() < DAY_ROLLOVER_HOUR) {
    base.setDate(base.getDate() - 1);
  }
  base.setHours(DAY_ROLLOVER_HOUR, 0, 0, 0);
  base.setDate(base.getDate() + intervalDays);
  return base.getTime();
}

export function getWordSrsState(word: Word): SrsWordState {
  const easeFactor =
    typeof word.srsEaseFactor === 'number' && Number.isFinite(word.srsEaseFactor)
      ? Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, word.srsEaseFactor))
      : DEFAULT_EASE_FACTOR;

  const repetitions =
    typeof word.srsRepetitions === 'number'
      ? Math.max(0, word.srsRepetitions)
      : word.status === 'learned'
        ? Math.max(word.correctStreak, 3)
        : word.status === 'learning'
          ? Math.max(word.correctStreak, 1)
          : 0;

  const interval =
    typeof word.srsInterval === 'number'
      ? Math.max(0, word.srsInterval)
      : word.status === 'learned'
        ? 7
        : word.status === 'learning'
          ? 1
          : 0;

  let nextReviewAt: number | null =
    typeof word.nextReviewAt === 'number' ? word.nextReviewAt : null;

  // Backward compatibility for words created before v1.2.0
  if (nextReviewAt === null && word.status === 'learned' && word.lastStudiedAt) {
    nextReviewAt = computeNextReviewTimestamp(word.lastStudiedAt, 7);
  }

  return {
    interval,
    easeFactor,
    repetitions,
    nextReviewAt,
  };
}

export function formatIntervalDays(days: number): string {
  if (days <= 0) return '10 dk';
  if (days === 1) return '1 gün';
  if (days < 30) return `${days} gün`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} ay`;
  return '1 yıl';
}

/**
 * SM-2 inspired Spaced Repetition calculation supporting 4 Anki-style ratings:
 * - again: failed, reset repetitions, review again in 10 min
 * - hard:  recalled with difficulty, slight ease penalty, conservative interval
 * - good:  recalled normally, 1d -> 3d -> 7d -> interval * ease
 * - easy:  instant recall, ease boost, accelerated interval (4d -> 7d -> interval * ease * 1.3)
 */
export function calculateNextSrs(
  word: Word,
  rating: SrsRating,
  now: number = Date.now()
): SrsOutcome {
  const prev = getWordSrsState(word);

  if (rating === 'again') {
    const nextEase = Math.max(MIN_EASE_FACTOR, Number((prev.easeFactor - 0.2).toFixed(2)));
    return {
      srsInterval: 0,
      srsEaseFactor: nextEase,
      srsRepetitions: 0,
      nextReviewAt: now + AGAIN_DELAY_MS,
      status: 'hard',
      correctStreak: 0,
      previewLabel: formatIntervalDays(0),
    };
  }

  let nextInterval: number;
  let nextEase = prev.easeFactor;
  const nextReps = prev.repetitions + 1;
  const nextStreak = word.correctStreak + 1;

  if (rating === 'hard') {
    nextEase = Math.max(MIN_EASE_FACTOR, Number((prev.easeFactor - 0.15).toFixed(2)));
    if (prev.repetitions === 0 || prev.interval <= 0) {
      nextInterval = 1;
    } else if (prev.interval === 1) {
      nextInterval = 2;
    } else {
      nextInterval = Math.min(MAX_INTERVAL_DAYS, Math.max(prev.interval + 1, Math.round(prev.interval * 1.2)));
    }
  } else if (rating === 'good') {
    if (prev.repetitions === 0) {
      nextInterval = 1;
    } else if (prev.repetitions === 1) {
      nextInterval = 3;
    } else if (prev.repetitions === 2) {
      nextInterval = 7;
    } else {
      const base = Math.max(prev.interval, 7);
      nextInterval = Math.min(MAX_INTERVAL_DAYS, Math.max(base + 1, Math.round(base * prev.easeFactor)));
    }
  } else {
    // 'easy'
    nextEase = Math.min(MAX_EASE_FACTOR, Number((prev.easeFactor + 0.15).toFixed(2)));
    if (prev.repetitions === 0) {
      nextInterval = 4;
    } else if (prev.repetitions === 1) {
      nextInterval = 7;
    } else {
      const base = Math.max(prev.interval, 7);
      nextInterval = Math.min(
        MAX_INTERVAL_DAYS,
        Math.max(base + 2, Math.round(base * nextEase * 1.3))
      );
    }
  }

  const status: WordStatus =
    nextReps >= 3 || nextInterval >= 7 ? 'learned' : 'learning';

  return {
    srsInterval: nextInterval,
    srsEaseFactor: nextEase,
    srsRepetitions: nextReps,
    nextReviewAt: computeNextReviewTimestamp(now, nextInterval),
    status,
    correctStreak: status === 'learned' ? Math.max(nextStreak, 3) : nextStreak,
    previewLabel: formatIntervalDays(nextInterval),
  };
}

export function isWordDue(word: Word, now: number = Date.now()): boolean {
  const srs = getWordSrsState(word);
  if (srs.nextReviewAt !== null) {
    return srs.nextReviewAt <= now;
  }
  // Never scheduled yet: new, hard, and learning words are due right away
  return word.status !== 'learned';
}

export function isWordNew(word: Word): boolean {
  return word.status === 'new' && word.correctCount === 0 && word.wrongCount === 0;
}

/**
 * Returns words that are due right now, ordered by study priority:
 * 1. Overdue previously-studied words (most overdue first)
 * 2. Hard words
 * 3. Learning words
 * 4. Brand-new words (oldest created first)
 */
export function getDueWords(words: Word[], now: number = Date.now()): Word[] {
  const due = words.filter((w) => isWordDue(w, now));
  return due.sort((a, b) => {
    const aNew = isWordNew(a);
    const bNew = isWordNew(b);
    if (aNew !== bNew) return aNew ? 1 : -1;

    if (!aNew && !bNew) {
      const aNext = getWordSrsState(a).nextReviewAt ?? 0;
      const bNext = getWordSrsState(b).nextReviewAt ?? 0;
      if (aNext !== bNext) return aNext - bNext;
    }

    return a.createdAt - b.createdAt;
  });
}

export interface SrsSummary {
  dueTotal: number;
  dueReviewCount: number; // previously studied & now due
  dueNewCount: number; // never studied yet
  tomorrowCount: number;
  thisWeekCount: number;
  masteredCount: number; // srsInterval >= 14 days
  nextUpcomingAt: number | null;
  nextUpcomingCount: number;
}

export function getSrsSummary(words: Word[], now: number = Date.now()): SrsSummary {
  let dueReviewCount = 0;
  let dueNewCount = 0;
  let tomorrowCount = 0;
  let thisWeekCount = 0;
  let masteredCount = 0;

  const tomorrowStart = computeNextReviewTimestamp(now, 1);
  const dayAfterTomorrowStart = computeNextReviewTimestamp(now, 2);
  const weekEnd = computeNextReviewTimestamp(now, 7);

  let nextUpcomingAt: number | null = null;
  const futureTimestamps: number[] = [];

  for (const w of words) {
    const srs = getWordSrsState(w);
    if (srs.interval >= 14) {
      masteredCount++;
    }

    if (isWordDue(w, now)) {
      if (isWordNew(w)) {
        dueNewCount++;
      } else {
        dueReviewCount++;
      }
      continue;
    }

    if (srs.nextReviewAt !== null && srs.nextReviewAt > now) {
      futureTimestamps.push(srs.nextReviewAt);
      if (nextUpcomingAt === null || srs.nextReviewAt < nextUpcomingAt) {
        nextUpcomingAt = srs.nextReviewAt;
      }
      if (srs.nextReviewAt >= tomorrowStart && srs.nextReviewAt < dayAfterTomorrowStart) {
        tomorrowCount++;
      }
      if (srs.nextReviewAt < weekEnd) {
        thisWeekCount++;
      }
    }
  }

  let nextUpcomingCount = 0;
  if (nextUpcomingAt !== null) {
    const sameBucketEnd = nextUpcomingAt + DAY_MS;
    nextUpcomingCount = futureTimestamps.filter(
      (ts) => ts >= nextUpcomingAt! && ts < sameBucketEnd
    ).length;
  }

  return {
    dueTotal: dueReviewCount + dueNewCount,
    dueReviewCount,
    dueNewCount,
    tomorrowCount,
    thisWeekCount,
    masteredCount,
    nextUpcomingAt,
    nextUpcomingCount,
  };
}

export function formatNextReviewLabel(
  word: Word,
  now: number = Date.now()
): { text: string; isDue: boolean; isNew: boolean } {
  if (isWordNew(word)) {
    return { text: 'Yeni', isDue: true, isNew: true };
  }

  const srs = getWordSrsState(word);
  if (isWordDue(word, now)) {
    return { text: 'Tekrar zamanı', isDue: true, isNew: false };
  }

  if (srs.nextReviewAt === null) {
    return { text: 'Planlandı', isDue: false, isNew: false };
  }

  const diffMs = srs.nextReviewAt - now;
  const tomorrowStart = computeNextReviewTimestamp(now, 1);
  const dayAfterTomorrowStart = computeNextReviewTimestamp(now, 2);

  if (srs.nextReviewAt < tomorrowStart) {
    const mins = Math.max(1, Math.round(diffMs / 60_000));
    if (mins < 60) return { text: `${mins} dk sonra`, isDue: false, isNew: false };
    return { text: 'Bugün', isDue: false, isNew: false };
  }
  if (srs.nextReviewAt < dayAfterTomorrowStart) {
    return { text: 'Yarın', isDue: false, isNew: false };
  }

  const days = Math.max(2, Math.ceil((srs.nextReviewAt - tomorrowStart) / DAY_MS) + 1);
  if (days < 30) {
    return { text: `${days} gün sonra`, isDue: false, isNew: false };
  }
  const months = Math.round(days / 30);
  return { text: `${months} ay sonra`, isDue: false, isNew: false };
}

export function formatUpcomingTimestamp(ts: number, now: number = Date.now()): string {
  const tomorrowStart = computeNextReviewTimestamp(now, 1);
  const dayAfterTomorrowStart = computeNextReviewTimestamp(now, 2);
  if (ts < tomorrowStart) {
    const mins = Math.max(1, Math.round((ts - now) / 60_000));
    return mins < 60 ? `${mins} dakika sonra` : 'Bugün';
  }
  if (ts < dayAfterTomorrowStart) {
    return 'Yarın';
  }
  const days = Math.max(2, Math.ceil((ts - tomorrowStart) / DAY_MS) + 1);
  if (days < 30) return `${days} gün sonra`;
  return `${Math.round(days / 30)} ay sonra`;
}
