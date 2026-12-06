import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  BackupData,
  CloudSyncPayload,
  SrsRating,
  StudyLog,
  StudyMode,
  SyncTombstone,
  Word,
  WordList,
  WordStatus,
} from '../types';
import {
  DEFAULT_EASE_FACTOR,
  calculateNextSrs,
  computeNextReviewTimestamp,
} from '../utils/srs';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  theme: 'light',
  activeListId: null,
  sortOrder: 'newest',
  hideMeaningsInList: false,
  ttsRate: 1.0,
  ttsAutoSpeak: false,
  reminderEnabled: false,
  reminderTime: '20:00',
  studyDirection: 'word_to_meaning',
  studyFilter: 'all',
  studyCount: 0,
  updatedAt: 0,
};

type LocalChangeListener = () => void;
const localChangeListeners = new Set<LocalChangeListener>();
let suppressChangeNotifications = false;

export function subscribeLocalChanges(listener: LocalChangeListener): () => void {
  localChangeListeners.add(listener);
  return () => {
    localChangeListeners.delete(listener);
  };
}

function emitLocalChange(): void {
  if (suppressChangeNotifications) return;
  for (const listener of localChangeListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

class KelimeKitabiDB extends Dexie {
  lists!: Table<WordList, string>;
  words!: Table<Word, string>;
  studyLogs!: Table<StudyLog, number>;
  settings!: Table<AppSettings, string>;
  tombstones!: Table<SyncTombstone, string>;

  constructor() {
    super('KelimeKitabiDB');
    this.version(1).stores({
      lists: 'id, name, createdAt',
      words: 'id, listId, status, term, createdAt',
      studyLogs: '++id, date, listId, mode, timestamp',
      settings: 'id',
    });
    this.version(2).stores({
      lists: 'id, name, createdAt',
      words: 'id, listId, status, term, createdAt',
      studyLogs: '++id, date, listId, mode, timestamp',
      settings: 'id',
      tombstones: 'id, entityType, deletedAt',
    });
  }
}

export const db = new KelimeKitabiDB();

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function ensureInitialized(): Promise<AppSettings> {
  const existing = await db.settings.get('default');
  if (existing) {
    return existing;
  }
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const current = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
  await db.settings.put({ ...current, ...patch, id: 'default', updatedAt: Date.now() });
  emitLocalChange();
}

export async function createWordList(
  input: Omit<WordList, 'id' | 'createdAt' | 'updatedAt'>
): Promise<WordList> {
  const now = Date.now();
  const list: WordList = {
    ...input,
    id: createId(),
    createdAt: now,
    updatedAt: now,
  };
  await db.lists.add(list);
  await updateSettings({ activeListId: list.id });
  return list;
}

export async function updateWordList(
  id: string,
  patch: Partial<Omit<WordList, 'id' | 'createdAt'>>
): Promise<void> {
  await db.lists.update(id, { ...patch, updatedAt: Date.now() });
  emitLocalChange();
}

export async function deleteWordList(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', [db.lists, db.words, db.studyLogs, db.settings, db.tombstones], async () => {
    const listWords = await db.words.where('listId').equals(id).toArray();
    const tombstones: SyncTombstone[] = [
      { id, entityType: 'list', deletedAt: now },
      ...listWords.map((w) => ({ id: w.id, entityType: 'word' as const, deletedAt: now })),
    ];
    await db.tombstones.bulkPut(tombstones);

    await db.words.where('listId').equals(id).delete();
    await db.studyLogs.where('listId').equals(id).delete();
    await db.lists.delete(id);

    const remaining = await db.lists.orderBy('createdAt').toArray();
    const currentSettings = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
    if (currentSettings.activeListId === id) {
      await db.settings.put({
        ...currentSettings,
        activeListId: remaining[0]?.id ?? null,
        updatedAt: now,
      });
    }
  });
  emitLocalChange();
}

export async function createWord(
  input: Omit<
    Word,
    'id' | 'status' | 'correctStreak' | 'correctCount' | 'wrongCount' | 'createdAt' | 'updatedAt'
  > & { status?: WordStatus }
): Promise<Word> {
  const now = Date.now();
  const word: Word = {
    ...input,
    id: createId(),
    status: input.status ?? 'new',
    correctStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    srsInterval: 0,
    srsEaseFactor: DEFAULT_EASE_FACTOR,
    srsRepetitions: 0,
    nextReviewAt: now,
    createdAt: now,
    updatedAt: now,
  };
  await db.words.add(word);
  emitLocalChange();
  return word;
}

export async function updateWord(
  id: string,
  patch: Partial<Omit<Word, 'id' | 'createdAt'>>
): Promise<void> {
  await db.words.update(id, { ...patch, updatedAt: Date.now() });
  emitLocalChange();
}

export async function deleteWord(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.words, db.tombstones, async () => {
    await db.words.delete(id);
    await db.tombstones.put({ id, entityType: 'word', deletedAt: now });
  });
  emitLocalChange();
}

/**
 * Updates word progress & SM-2 Spaced Repetition schedule after a study answer or manual status change.
 */
export async function recordWordAttempt(
  wordId: string,
  isCorrect: boolean,
  explicitStatus?: WordStatus,
  rating?: SrsRating
): Promise<void> {
  const word = await db.words.get(wordId);
  if (!word) return;

  const now = Date.now();

  if (explicitStatus) {
    const ease = word.srsEaseFactor ?? DEFAULT_EASE_FACTOR;
    let nextInterval = 0;
    let nextReps = 0;
    let nextStreak = 0;
    let nextReviewAt = now;

    if (explicitStatus === 'learned') {
      nextInterval = Math.max(word.srsInterval ?? 0, 7);
      nextReps = Math.max(word.srsRepetitions ?? 0, 3);
      nextStreak = Math.max(word.correctStreak, 3);
      nextReviewAt = computeNextReviewTimestamp(now, nextInterval);
    } else if (explicitStatus === 'learning') {
      nextInterval = Math.max(word.srsInterval ?? 0, 1);
      nextReps = Math.max(word.srsRepetitions ?? 0, 1);
      nextStreak = Math.max(word.correctStreak, 1);
      nextReviewAt = computeNextReviewTimestamp(now, nextInterval);
    }

    await db.words.update(wordId, {
      status: explicitStatus,
      correctStreak: nextStreak,
      srsInterval: nextInterval,
      srsEaseFactor: ease,
      srsRepetitions: nextReps,
      nextReviewAt,
      updatedAt: now,
    });
    emitLocalChange();
    return;
  }

  const effectiveRating: SrsRating = rating ?? (isCorrect ? 'good' : 'again');
  const outcome = calculateNextSrs(word, effectiveRating, now);
  const countedAsCorrect = effectiveRating !== 'again';

  await db.words.update(wordId, {
    status: outcome.status,
    correctStreak: outcome.correctStreak,
    correctCount: word.correctCount + (countedAsCorrect ? 1 : 0),
    wrongCount: word.wrongCount + (countedAsCorrect ? 0 : 1),
    srsInterval: outcome.srsInterval,
    srsEaseFactor: outcome.srsEaseFactor,
    srsRepetitions: outcome.srsRepetitions,
    nextReviewAt: outcome.nextReviewAt,
    lastStudiedAt: now,
    updatedAt: now,
  });
  emitLocalChange();
}

export async function logStudySession(
  listId: string,
  mode: StudyMode,
  correct: number,
  wrong: number
): Promise<void> {
  if (correct === 0 && wrong === 0) return;
  await db.studyLogs.add({
    date: getLocalDateString(),
    listId,
    mode,
    correct,
    wrong,
    timestamp: Date.now(),
  });
  emitLocalChange();
}

export function calculateStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const uniqueDates = new Set(dates);
  const today = new Date();
  const todayStr = getLocalDateString(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getLocalDateString(yesterday);

  let cursor: Date;
  if (uniqueDates.has(todayStr)) {
    cursor = today;
  } else if (uniqueDates.has(yesterdayStr)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (uniqueDates.has(getLocalDateString(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function exportBackup(): Promise<BackupData> {
  const [lists, words, studyLogs, settings] = await Promise.all([
    db.lists.toArray(),
    db.words.toArray(),
    db.studyLogs.toArray(),
    db.settings.get('default'),
  ]);

  return {
    appName: 'Kelime Kitabı',
    version: '1.1.0',
    exportedAt: new Date().toISOString(),
    lists,
    words,
    studyLogs,
    settings,
  };
}

export async function importBackup(
  data: BackupData,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ listsCount: number; wordsCount: number }> {
  if (!data || !Array.isArray(data.lists) || !Array.isArray(data.words)) {
    throw new Error('Geçersiz yedek dosyası formatı.');
  }

  const now = Date.now();
  await db.transaction(
    'rw',
    [db.lists, db.words, db.studyLogs, db.settings, db.tombstones],
    async () => {
      if (mode === 'replace') {
        const [prevLists, prevWords] = await Promise.all([
          db.lists.toArray(),
          db.words.toArray(),
        ]);
        const importedListIds = new Set(data.lists.map((l) => l.id));
        const importedWordIds = new Set(data.words.map((w) => w.id));
        const removedTombstones: SyncTombstone[] = [
          ...prevLists
            .filter((l) => !importedListIds.has(l.id))
            .map((l) => ({ id: l.id, entityType: 'list' as const, deletedAt: now })),
          ...prevWords
            .filter((w) => !importedWordIds.has(w.id))
            .map((w) => ({ id: w.id, entityType: 'word' as const, deletedAt: now })),
        ];
        if (removedTombstones.length > 0) {
          await db.tombstones.bulkPut(removedTombstones);
        }

        await db.lists.clear();
        await db.words.clear();
        await db.studyLogs.clear();
      }

      const restoredIds = [
        ...data.lists.map((l) => l.id),
        ...data.words.map((w) => w.id),
      ];
      if (restoredIds.length > 0) {
        await db.tombstones.bulkDelete(restoredIds);
      }

      if (data.lists.length > 0) {
        await db.lists.bulkPut(
          data.lists.map((l) => ({ ...l, updatedAt: Math.max(l.updatedAt || 0, now) }))
        );
      }
      if (data.words.length > 0) {
        await db.words.bulkPut(
          data.words.map((w) => ({ ...w, updatedAt: Math.max(w.updatedAt || 0, now) }))
        );
      }
      if (Array.isArray(data.studyLogs) && data.studyLogs.length > 0) {
        const sanitizedLogs = data.studyLogs.map(({ id: _omit, ...rest }) => rest);
        await db.studyLogs.bulkAdd(sanitizedLogs);
      }

      const currentSettings = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
      const allLists = await db.lists.orderBy('createdAt').toArray();
      const validActive =
        data.settings?.activeListId &&
        allLists.some((l) => l.id === data.settings?.activeListId)
          ? data.settings.activeListId
          : allLists[0]?.id ?? null;

      await db.settings.put({
        ...currentSettings,
        ...(data.settings ?? {}),
        id: 'default',
        activeListId: validActive,
        updatedAt: now,
      });
    }
  );

  emitLocalChange();

  return {
    listsCount: data.lists.length,
    wordsCount: data.words.length,
  };
}

export async function exportSyncSnapshot(): Promise<CloudSyncPayload> {
  const [lists, words, studyLogs, tombstones, settings] = await Promise.all([
    db.lists.toArray(),
    db.words.toArray(),
    db.studyLogs.toArray(),
    db.tombstones.toArray(),
    db.settings.get('default'),
  ]);

  return {
    appName: 'Kelime Kitabı',
    schemaVersion: 1,
    updatedAt: Date.now(),
    lists,
    words,
    studyLogs: studyLogs.map(({ id: _omit, ...rest }) => rest),
    tombstones,
    settings,
  };
}

export async function applySyncedSnapshot(payload: CloudSyncPayload): Promise<void> {
  suppressChangeNotifications = true;
  try {
    await db.transaction(
      'rw',
      [db.lists, db.words, db.studyLogs, db.settings, db.tombstones],
      async () => {
        await db.lists.clear();
        await db.words.clear();
        await db.studyLogs.clear();
        await db.tombstones.clear();

        if (payload.lists.length > 0) {
          await db.lists.bulkPut(payload.lists);
        }
        if (payload.words.length > 0) {
          await db.words.bulkPut(payload.words);
        }
        if (payload.studyLogs.length > 0) {
          const sanitizedLogs = payload.studyLogs.map(({ id: _omit, ...rest }) => rest);
          await db.studyLogs.bulkAdd(sanitizedLogs);
        }
        if (payload.tombstones.length > 0) {
          await db.tombstones.bulkPut(payload.tombstones);
        }

        const currentSettings = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
        const incomingSettings = payload.settings ?? {};
        const mergedSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...currentSettings,
          ...incomingSettings,
          id: 'default',
        };

        const validActive =
          mergedSettings.activeListId &&
          payload.lists.some((l) => l.id === mergedSettings.activeListId)
            ? mergedSettings.activeListId
            : payload.lists[0]?.id ?? null;

        await db.settings.put({
          ...mergedSettings,
          activeListId: validActive,
        });
      }
    );
  } finally {
    suppressChangeNotifications = false;
  }
}
