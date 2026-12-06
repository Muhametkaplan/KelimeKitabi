import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  DEFAULT_SETTINGS,
  createWord,
  createWordList,
  db,
  deleteWord,
  deleteWordList,
  ensureInitialized,
  recordWordAttempt,
  updateSettings,
  updateWord,
  updateWordList,
} from './db/database';
import type { StudyMode, Word, WordList, WordStatus } from './types';
import { BottomNav, type MainTab } from './components/common/BottomNav';
import { WordsTab } from './components/words/WordsTab';
import { ListSwitcherModal } from './components/lists/ListSwitcherModal';
import { ListFormScreen } from './components/lists/ListFormScreen';
import { WordFormScreen } from './components/words/WordFormScreen';
import { WordDetailModal } from './components/words/WordDetailModal';
import { StudyTab } from './components/study/StudyTab';
import { StudySettingsModal } from './components/study/StudySettingsModal';
import { StudySession } from './components/study/StudySession';
import { StatsTab } from './components/stats/StatsTab';
import { ProfileTab } from './components/profile/ProfileTab';
import { shuffleArray } from './utils/study';
import { getDueWords } from './utils/srs';
import { useCloudSync } from './sync/useCloudSync';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('words');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [listFormState, setListFormState] = useState<{
    open: boolean;
    editing: WordList | null;
  }>({ open: false, editing: null });
  const [wordFormState, setWordFormState] = useState<{
    open: boolean;
    editing: Word | null;
  }>({ open: false, editing: null });
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [studySettingsOpen, setStudySettingsOpen] = useState(false);
  const [activeStudy, setActiveStudy] = useState<{
    mode: StudyMode;
    words: Word[];
    preserveOrder?: boolean;
  } | null>(null);
  const [profileQuickModal, setProfileQuickModal] = useState<'list_options' | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void ensureInitialized();
  }, []);

  const settings = useLiveQuery(() => db.settings.get('default'), [], DEFAULT_SETTINGS) ?? DEFAULT_SETTINGS;
  const lists = useLiveQuery(() => db.lists.orderBy('createdAt').toArray(), [], []) ?? [];
  const allWords = useLiveQuery(() => db.words.toArray(), [], []) ?? [];
  const studyLogs = useLiveQuery(() => db.studyLogs.toArray(), [], []) ?? [];

  // Apply theme (Light default / Dark / System) + update meta theme-color
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);

      document.documentElement.classList.toggle('dark', isDark);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#111318' : '#F3F4F8');
      }
    };

    applyTheme();

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme]);

  // Show temporary toast
  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const cloudSync = useCloudSync(notify);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Active list resolution
  const activeList = useMemo(() => {
    if (lists.length === 0) return null;
    return lists.find((l) => l.id === settings.activeListId) ?? lists[0];
  }, [lists, settings.activeListId]);

  const activeListWords = useMemo(() => {
    if (!activeList) return [];
    return allWords.filter((w) => w.listId === activeList.id);
  }, [allWords, activeList]);

  const wordCountsByList = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const w of allWords) {
      counts[w.listId] = (counts[w.listId] ?? 0) + 1;
    }
    return counts;
  }, [allWords]);

  const selectedWord = useMemo(
    () => (selectedWordId ? allWords.find((w) => w.id === selectedWordId) ?? null : null),
    [allWords, selectedWordId]
  );

  // Handlers
  const handleSelectList = async (listId: string) => {
    await updateSettings({ activeListId: listId });
  };

  const handleSaveList = async (data: {
    name: string;
    color: string;
    wordLang: string;
    meaningLang: string;
    icon: string;
    hideIcon: boolean;
  }) => {
    if (listFormState.editing) {
      await updateWordList(listFormState.editing.id, data);
      notify('Liste güncellendi.');
    } else {
      await createWordList(data);
      notify('Yeni liste oluşturuldu.');
    }
    setListFormState({ open: false, editing: null });
  };

  const handleDeleteList = async (id: string) => {
    await deleteWordList(id);
    setListFormState({ open: false, editing: null });
    notify('Liste silindi.');
  };

  const handleSaveWord = async (data: {
    listId: string;
    term: string;
    meaning: string;
    example: string;
    color: string;
    wordType: string;
    notes: string;
    synonym: string;
    antonym: string;
  }) => {
    if (wordFormState.editing) {
      await updateWord(wordFormState.editing.id, data);
      notify('Kelime güncellendi.');
    } else {
      await createWord(data);
      await updateSettings({ activeListId: data.listId });
      notify('Kelime eklendi.');
    }
    setWordFormState({ open: false, editing: null });
  };

  const handleDeleteWord = async (wordId: string) => {
    await deleteWord(wordId);
    notify('Kelime silindi.');
  };

  const handleChangeWordStatus = async (wordId: string, status: WordStatus) => {
    await recordWordAttempt(wordId, status === 'learned' || status === 'learning', status);
  };

  const handleStartStudy = (mode: StudyMode) => {
    if (!activeList) return;
    if (settings.studyFilter === 'due') {
      const due = getDueWords(activeListWords);
      if (due.length === 0) return;
      const limited = settings.studyCount > 0 ? due.slice(0, settings.studyCount) : due;
      setActiveStudy({ mode, words: limited, preserveOrder: true });
      return;
    }

    const pool =
      settings.studyFilter === 'all'
        ? activeListWords
        : activeListWords.filter((w) => w.status === settings.studyFilter);

    if (pool.length === 0) return;

    const shuffled = shuffleArray(pool);
    const limited = settings.studyCount > 0 ? shuffled.slice(0, settings.studyCount) : shuffled;
    setActiveStudy({ mode, words: limited, preserveOrder: false });
  };

  const handleStartSrsReview = (mode: StudyMode) => {
    if (!activeList) return;
    const due = getDueWords(activeListWords);
    if (due.length === 0) return;
    const limited = settings.studyCount > 0 ? due.slice(0, settings.studyCount) : due;
    setActiveStudy({ mode, words: limited, preserveOrder: true });
  };

  return (
    <div
      className="min-h-full flex flex-col safe-top"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <main className="max-w-lg w-full mx-auto flex-1 flex flex-col">
        {activeTab === 'words' && (
          <WordsTab
            activeList={activeList}
            words={activeListWords}
            settings={settings}
            onOpenSwitcher={() => setSwitcherOpen(true)}
            onOpenListOptions={() => {
              setActiveTab('profile');
              setProfileQuickModal('list_options');
            }}
            onCreateList={() => setListFormState({ open: true, editing: null })}
            onAddWord={() => setWordFormState({ open: true, editing: null })}
            onSelectWord={(w) => setSelectedWordId(w.id)}
          />
        )}

        {activeTab === 'study' && (
          <StudyTab
            activeList={activeList}
            words={activeListWords}
            settings={settings}
            onOpenSwitcher={() => setSwitcherOpen(true)}
            onOpenStudySettings={() => setStudySettingsOpen(true)}
            onStartMode={handleStartStudy}
            onStartSrsReview={handleStartSrsReview}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            activeList={activeList}
            words={activeListWords}
            studyLogs={studyLogs}
            onOpenSwitcher={() => setSwitcherOpen(true)}
            onStartSrsReview={() => handleStartSrsReview('flashcards')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            settings={settings}
            cloudSync={cloudSync}
            onUpdateSettings={updateSettings}
            onNotify={notify}
            externalOpenModal={profileQuickModal}
            onClearExternalModal={() => setProfileQuickModal(null)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        profileAlert={
          cloudSync.isConnected &&
          (cloudSync.status === 'needs_reconnect' || cloudSync.status === 'error')
        }
      />

      {/* List Switcher Sheet */}
      {switcherOpen && (
        <ListSwitcherModal
          lists={lists}
          wordCounts={wordCountsByList}
          activeListId={activeList?.id ?? null}
          onSelect={(id) => void handleSelectList(id)}
          onCreateNew={() => setListFormState({ open: true, editing: null })}
          onEdit={(list) => setListFormState({ open: true, editing: list })}
          onClose={() => setSwitcherOpen(false)}
        />
      )}

      {/* List Create / Edit Fullscreen */}
      {listFormState.open && (
        <ListFormScreen
          initialList={listFormState.editing}
          onSave={handleSaveList}
          onDelete={listFormState.editing ? handleDeleteList : undefined}
          onCancel={() => setListFormState({ open: false, editing: null })}
        />
      )}

      {/* Word Create / Edit Fullscreen */}
      {wordFormState.open && activeList && (
        <WordFormScreen
          lists={lists}
          defaultListId={activeList.id}
          initialWord={wordFormState.editing}
          onSave={handleSaveWord}
          onCancel={() => setWordFormState({ open: false, editing: null })}
        />
      )}

      {/* Word Detail Sheet */}
      {selectedWord && activeList && (
        <WordDetailModal
          word={selectedWord}
          list={activeList}
          ttsRate={settings.ttsRate}
          onChangeStatus={(id, st) => void handleChangeWordStatus(id, st)}
          onEdit={(w) => setWordFormState({ open: true, editing: w })}
          onDelete={(id) => void handleDeleteWord(id)}
          onClose={() => setSelectedWordId(null)}
        />
      )}

      {/* Study Settings Sheet */}
      {studySettingsOpen && (
        <StudySettingsModal
          settings={settings}
          onUpdate={(patch) => void updateSettings(patch)}
          onClose={() => setStudySettingsOpen(false)}
        />
      )}

      {/* Active Study Mode Fullscreen */}
      {activeStudy && activeList && (
        <StudySession
          mode={activeStudy.mode}
          list={activeList}
          allListWords={activeListWords}
          initialWords={activeStudy.words}
          settings={settings}
          preserveOrder={activeStudy.preserveOrder}
          onExit={() => setActiveStudy(null)}
        />
      )}

      {/* Toast Banner */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[calc(100%-32px)] animate-fade-in">
          <div
            className="px-4 py-3 rounded-2xl text-sm font-medium text-center shadow-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
