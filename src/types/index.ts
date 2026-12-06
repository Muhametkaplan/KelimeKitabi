export type WordStatus = 'new' | 'hard' | 'learning' | 'learned';

export type StudyFilter = WordStatus | 'all' | 'due';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export type ThemeMode = 'light' | 'dark' | 'system';

export type SortOrder = 'newest' | 'oldest' | 'alpha_asc' | 'alpha_desc';

export type StudyMode =
  | 'flashcards'
  | 'multiple_choice'
  | 'writing'
  | 'matching'
  | 'scrambled'
  | 'speed_cards';

export type StudyDirection = 'word_to_meaning' | 'meaning_to_word' | 'mixed';

export interface WordList {
  id: string;
  name: string;
  color: string;
  wordLang: string;
  meaningLang: string;
  icon: string;
  hideIcon: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Word {
  id: string;
  listId: string;
  term: string;
  meaning: string;
  example: string;
  color: string;
  wordType: string;
  notes: string;
  synonym: string;
  antonym: string;
  status: WordStatus;
  correctStreak: number;
  correctCount: number;
  wrongCount: number;
  lastStudiedAt?: number;
  srsInterval?: number; // days until next review (0 = learning / due soon)
  srsEaseFactor?: number; // SM-2 ease factor (default 2.5, min 1.3)
  srsRepetitions?: number; // consecutive successful SRS reviews
  nextReviewAt?: number; // epoch ms when word becomes due
  createdAt: number;
  updatedAt: number;
}

export interface StudyLog {
  id?: number;
  date: string; // YYYY-MM-DD local date
  listId: string;
  mode: StudyMode;
  correct: number;
  wrong: number;
  timestamp: number;
}

export interface AppSettings {
  id: string; // singleton 'default'
  theme: ThemeMode;
  activeListId: string | null;
  sortOrder: SortOrder;
  hideMeaningsInList: boolean;
  ttsRate: number;
  ttsAutoSpeak: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // HH:mm
  studyDirection: StudyDirection;
  studyFilter: StudyFilter;
  studyCount: number; // 0 = all words in filter
  updatedAt?: number;
}

export interface SyncTombstone {
  id: string;
  entityType: 'list' | 'word';
  deletedAt: number;
}

export interface CloudSyncPayload {
  appName: 'Kelime Kitabı';
  schemaVersion: number;
  updatedAt: number;
  lists: WordList[];
  words: Word[];
  studyLogs: StudyLog[];
  tombstones: SyncTombstone[];
  settings?: Partial<AppSettings>;
}

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
}

export type SyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'needs_reconnect'
  | 'error';

export interface StudySessionResult {
  mode: StudyMode;
  listId: string;
  total: number;
  correct: number;
  wrong: number;
  wrongWordIds: string[];
  correctWordIds: string[];
  durationSec: number;
}

export interface BackupData {
  appName: 'Kelime Kitabı';
  version: string;
  exportedAt: string;
  lists: WordList[];
  words: Word[];
  studyLogs: StudyLog[];
  settings?: Partial<AppSettings>;
}

export const PALETTE_COLORS = [
  { id: 'gray', hex: '#B8BCC2', name: 'Gri' },
  { id: 'slate', hex: '#738A98', name: 'Mavi Gri' },
  { id: 'coral', hex: '#FF706E', name: 'Mercan' },
  { id: 'yellow', hex: '#FFCE45', name: 'Sarı' },
  { id: 'green', hex: '#76C776', name: 'Yeşil' },
  { id: 'sky', hex: '#64B5F6', name: 'Gök Mavisi' },
  { id: 'purple', hex: '#B669D0', name: 'Mor' },
  { id: 'pink', hex: '#FF6B9D', name: 'Pembe' },
  { id: 'orange', hex: '#FF8C5A', name: 'Turuncu' },
] as const;

export const LANGUAGES = [
  { code: '', label: 'Seçilmedi' },
  { code: 'en-US', label: 'İngilizce (ABD)' },
  { code: 'en-GB', label: 'İngilizce (BK)' },
  { code: 'tr-TR', label: 'Türkçe' },
  { code: 'de-DE', label: 'Almanca' },
  { code: 'fr-FR', label: 'Fransızca' },
  { code: 'es-ES', label: 'İspanyolca' },
  { code: 'it-IT', label: 'İtalyanca' },
  { code: 'ru-RU', label: 'Rusça' },
  { code: 'ar-SA', label: 'Arapça' },
  { code: 'ja-JP', label: 'Japonca' },
  { code: 'ko-KR', label: 'Korece' },
  { code: 'zh-CN', label: 'Çince' },
  { code: 'pt-BR', label: 'Portekizce' },
  { code: 'nl-NL', label: 'Felemenkçe' },
] as const;

export const WORD_TYPES = [
  '',
  'İsim (Noun)',
  'Fiil (Verb)',
  'Sıfat (Adjective)',
  'Zarf (Adverb)',
  'Edat (Preposition)',
  'Bağlaç (Conjunction)',
  'Zamir (Pronoun)',
  'Deyim / Kalıp (Idiom)',
  'Öbek Fiil (Phrasal Verb)',
] as const;

export const LIST_EMOJIS = [
  '🎯', '📚', '🇬🇧', '🇺🇸', '🇩🇪', '🇫🇷', '🇪🇸', '🇮🇹',
  '🇯🇵', '🇰🇷', '🇷🇺', '🇸🇦', '🇹🇷', '🧠', '✨', '🔥',
  '🎓', '💼', '✈️', '🎬', '🎵', '📖', '💡', '🌟',
] as const;

export const STATUS_LABELS: Record<StudyFilter, string> = {
  all: 'Tümü',
  due: 'Tekrar Zamanı',
  new: 'Yeni',
  hard: 'Zor',
  learning: 'Öğreniyorum',
  learned: 'Öğrendim',
};
