import { useMemo, useState } from 'react';
import { Plus, X, Volume2, Eye, EyeOff, FolderPlus, Clock } from 'lucide-react';
import {
  STATUS_LABELS,
  type AppSettings,
  type StudyFilter,
  type Word,
  type WordList,
} from '../../types';
import { ListSelectorBar } from '../common/ListSelectorBar';
import { speakText } from '../../utils/tts';
import { formatNextReviewLabel, isWordDue } from '../../utils/srs';

interface WordsTabProps {
  activeList: WordList | null;
  words: Word[];
  settings: AppSettings;
  onOpenSwitcher: () => void;
  onOpenListOptions: () => void;
  onCreateList: () => void;
  onAddWord: () => void;
  onSelectWord: (word: Word) => void;
}

const FILTERS: StudyFilter[] = ['all', 'due', 'new', 'hard', 'learning', 'learned'];

export function WordsTab({
  activeList,
  words,
  settings,
  onOpenSwitcher,
  onOpenListOptions,
  onCreateList,
  onAddWord,
  onSelectWord,
}: WordsTabProps) {
  const [filter, setFilter] = useState<StudyFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const dueCount = useMemo(() => words.filter((w) => isWordDue(w)).length, [words]);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const base = words.filter((w) => {
      if (filter === 'due') {
        if (!isWordDue(w)) return false;
      } else if (filter !== 'all' && w.status !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        w.term.toLocaleLowerCase('tr-TR').includes(q) ||
        w.meaning.toLocaleLowerCase('tr-TR').includes(q) ||
        w.notes.toLocaleLowerCase('tr-TR').includes(q)
      );
    });

    const sorted = [...base];
    switch (settings.sortOrder) {
      case 'oldest':
        sorted.sort((a, b) => a.createdAt - b.createdAt);
        break;
      case 'alpha_asc':
        sorted.sort((a, b) => a.term.localeCompare(b.term, 'tr'));
        break;
      case 'alpha_desc':
        sorted.sort((a, b) => b.term.localeCompare(a.term, 'tr'));
        break;
      case 'newest':
      default:
        sorted.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }
    return sorted;
  }, [words, filter, searchQuery, settings.sortOrder]);

  const toggleReveal = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col min-h-full pb-28">
      <ListSelectorBar
        activeList={activeList}
        onOpenSwitcher={onOpenSwitcher}
        onOpenSettings={activeList ? onOpenListOptions : undefined}
        onToggleSearch={
          activeList
            ? () => {
                setSearchOpen((v) => {
                  if (v) setSearchQuery('');
                  return !v;
                });
              }
            : undefined
        }
        searchActive={searchOpen}
      />

      {/* Search Bar */}
      {searchOpen && activeList && (
        <div className="px-4 pb-3 animate-fade-in">
          <div
            className="flex items-center gap-2 h-11 px-3.5 rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kelime veya karşılık ara..."
              autoFocus
              className="flex-1 bg-transparent outline-none text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Temizle"
                onClick={() => setSearchQuery('')}
                className="p-1 opacity-60"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* No Lists State */}
      {!activeList ? (
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center py-20">
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center mb-5"
            style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
          >
            <FolderPlus className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-bold mb-2">Kelime Kitabı&apos;na Hoş Geldin</h2>
          <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Öğrenmek istediğin dil için ilk kelime listeni oluştur, kelimelerini ekle ve 6 farklı
            modda çalışmaya başla.
          </p>
          <button
            type="button"
            onClick={onCreateList}
            className="h-12 px-6 rounded-2xl font-semibold flex items-center gap-2 shadow-sm active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-fg)',
            }}
          >
            <Plus className="w-5 h-5" />
            <span>İlk Listeni Oluştur</span>
          </button>
        </div>
      ) : words.length === 0 ? (
        /* Empty List State with Curved Arrow pointing to FAB */
        <div className="flex-1 flex flex-col items-center justify-center relative px-8 py-24">
          <p
            className="text-center text-base max-w-xs leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            İlk kelimenizi eklemek için + butonuna tıklayın.
          </p>

          <svg
            viewBox="0 0 140 160"
            className="w-28 h-32 fixed right-16 bottom-36 pointer-events-none opacity-80"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: 'var(--text-secondary)' }}
            aria-hidden="true"
          >
            <path d="M55 15 C 25 50, 45 95, 85 88 C 110 83, 108 55, 80 56 C 55 57, 48 92, 68 122 C 78 136, 92 142, 108 144" />
            <path d="M90 128 L 111 145 L 90 154" />
          </svg>
        </div>
      ) : (
        /* Word List Sheet */
        <div
          className="flex-1 rounded-t-3xl border-t pt-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-4">
            {FILTERS.map((f) => {
              const active = filter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className="px-4 py-1.5 rounded-xl text-sm font-medium shrink-0 border transition-colors"
                  style={{
                    backgroundColor: active ? activeList.color : 'transparent',
                    borderColor: active ? activeList.color : 'var(--border-subtle)',
                    color: active ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {STATUS_LABELS[f]}
                  {f === 'due' && dueCount > 0 ? ` (${dueCount})` : ''}
                </button>
              );
            })}
          </div>

          {/* Words */}
          {filteredWords.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              {searchQuery
                ? 'Aramanızla eşleşen kelime bulunamadı.'
                : `"${STATUS_LABELS[filter]}" kategorisinde henüz kelime yok.`}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredWords.map((word) => {
                const meaningHidden = settings.hideMeaningsInList && !revealedIds[word.id];
                return (
                  <div
                    key={word.id}
                    onClick={() => onSelectWord(word)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelectWord(word);
                    }}
                    className="flex items-stretch pr-4 py-3 cursor-pointer transition-colors active:opacity-75"
                  >
                    {/* Left Color Accent Bar */}
                    <span
                      className="w-2.5 rounded-r-lg mr-4 shrink-0"
                      style={{ backgroundColor: word.color }}
                    />

                    <div className="flex-1 min-w-0 py-0.5">
                      <div className="font-bold text-[17px] leading-snug break-words">
                        {word.term}
                      </div>
                      <div
                        className="italic text-[15px] mt-0.5 break-words"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {meaningHidden ? '••••••••' : word.meaning}
                      </div>
                      {(() => {
                        const review = formatNextReviewLabel(word);
                        if (review.isNew) return null;
                        return (
                          <div
                            className="inline-flex items-center gap-1 text-[11px] font-medium mt-1"
                            style={{
                              color: review.isDue ? 'var(--accent-fg)' : 'var(--text-muted)',
                            }}
                          >
                            <Clock className="w-3 h-3" />
                            <span>{review.text}</span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex items-center gap-1 ml-2 shrink-0">
                      {settings.hideMeaningsInList && (
                        <button
                          type="button"
                          aria-label={meaningHidden ? 'Karşılığı göster' : 'Karşılığı gizle'}
                          onClick={(e) => toggleReveal(word.id, e)}
                          className="w-9 h-9 rounded-xl flex items-center justify-center opacity-70 active:scale-95"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {meaningHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Seslendir"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(word.term, activeList.wordLang || 'en-US', settings.ttsRate);
                        }}
                        className="w-9 h-9 rounded-xl flex items-center justify-center opacity-60 hover:opacity-100 active:scale-95"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Floating Add Button */}
      {activeList && (
        <button
          type="button"
          aria-label="Kelime Ekle"
          onClick={onAddWord}
          className="fixed right-5 bottom-24 z-20 w-14 h-14 rounded-2xl flex items-center justify-center transition-transform active:scale-90"
          style={{
            backgroundColor: 'var(--accent-bg)',
            color: 'var(--accent-fg)',
            boxShadow: 'var(--shadow-fab)',
          }}
        >
          <Plus className="w-7 h-7" strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}
