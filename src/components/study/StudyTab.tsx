import { useMemo } from 'react';
import {
  FileText,
  ListChecks,
  FilePenLine,
  Puzzle,
  Shuffle,
  Zap,
  AlertCircle,
  Brain,
  CheckCircle2,
  Play,
} from 'lucide-react';
import type { AppSettings, StudyMode, Word, WordList } from '../../types';
import { ListSelectorBar } from '../common/ListSelectorBar';
import { formatUpcomingTimestamp, getDueWords, getSrsSummary } from '../../utils/srs';

interface StudyTabProps {
  activeList: WordList | null;
  words: Word[];
  settings: AppSettings;
  onOpenSwitcher: () => void;
  onOpenStudySettings: () => void;
  onStartMode: (mode: StudyMode) => void;
  onStartSrsReview: (mode: StudyMode) => void;
}

interface ModeCardConfig {
  id: StudyMode;
  title: string;
  bg: string;
  accentCircle: string;
  iconColor: string;
  minWords: number;
  icon: typeof FileText;
}

export const STUDY_MODES: ModeCardConfig[] = [
  {
    id: 'flashcards',
    title: 'Kelime\nKartları',
    bg: '#0D5489',
    accentCircle: 'rgba(255,255,255,0.12)',
    iconColor: '#E1F2FF',
    minWords: 1,
    icon: FileText,
  },
  {
    id: 'multiple_choice',
    title: 'Çoktan\nSeçmeli',
    bg: '#9E0D2E',
    accentCircle: 'rgba(255,255,255,0.12)',
    iconColor: '#FFE1E8',
    minWords: 2,
    icon: ListChecks,
  },
  {
    id: 'writing',
    title: 'Yazma\nÇalışması',
    bg: '#2A5B09',
    accentCircle: 'rgba(255,255,255,0.12)',
    iconColor: '#DCFFB8',
    minWords: 1,
    icon: FilePenLine,
  },
  {
    id: 'matching',
    title: 'Kelime\nEşleştirme',
    bg: '#7A6108',
    accentCircle: 'rgba(255,255,255,0.13)',
    iconColor: '#FFF1B3',
    minWords: 2,
    icon: Puzzle,
  },
  {
    id: 'scrambled',
    title: 'Karışık\nKelimeler',
    bg: '#7E2B4B',
    accentCircle: 'rgba(255,255,255,0.12)',
    iconColor: '#FFE0EC',
    minWords: 1,
    icon: Shuffle,
  },
  {
    id: 'speed_cards',
    title: 'Hızlı\nKartlar',
    bg: '#5B2896',
    accentCircle: 'rgba(255,255,255,0.12)',
    iconColor: '#F1E2FF',
    minWords: 1,
    icon: Zap,
  },
];

export function StudyTab({
  activeList,
  words,
  settings,
  onOpenSwitcher,
  onOpenStudySettings,
  onStartMode,
  onStartSrsReview,
}: StudyTabProps) {
  const srs = useMemo(() => getSrsSummary(words), [words]);

  const eligibleCount = useMemo(() => {
    if (settings.studyFilter === 'all') return words.length;
    if (settings.studyFilter === 'due') return getDueWords(words).length;
    return words.filter((w) => w.status === settings.studyFilter).length;
  }, [words, settings.studyFilter]);

  const dueSubtitle = useMemo(() => {
    const parts: string[] = [];
    if (srs.dueReviewCount > 0) parts.push(`${srs.dueReviewCount} tekrar`);
    if (srs.dueNewCount > 0) parts.push(`${srs.dueNewCount} yeni`);
    return parts.join(' · ') + ' kelime seni bekliyor';
  }, [srs.dueReviewCount, srs.dueNewCount]);

  return (
    <div className="flex flex-col min-h-full pb-28">
      <ListSelectorBar
        activeList={activeList}
        onOpenSwitcher={onOpenSwitcher}
        onOpenSettings={activeList ? onOpenStudySettings : undefined}
      />

      {!activeList ? (
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center py-20">
          <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
            Çalışmaya başlamak için önce bir kelime listesi oluşturun.
          </p>
        </div>
      ) : (
        <div className="px-4 pt-2 flex-1 flex flex-col">
          {/* Smart Spaced Repetition (SRS) Daily Card */}
          {words.length > 0 && (
            <div
              className="mb-4 rounded-3xl p-4 border shadow-sm"
              style={{
                backgroundColor: srs.dueTotal > 0 ? 'var(--bg-surface)' : 'var(--success-bg)',
                borderColor: srs.dueTotal > 0 ? 'var(--border-subtle)' : 'var(--success-border)',
              }}
            >
              {srs.dueTotal > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-bg)',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        <Brain className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[15px] leading-tight">
                          Bugünkü Akıllı Tekrar
                        </div>
                        <div
                          className="text-xs mt-0.5 truncate"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {dueSubtitle}
                        </div>
                      </div>
                    </div>

                    <span
                      className="px-2.5 py-1 rounded-full text-xs font-bold shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-bg)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      {srs.dueTotal}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartSrsReview('flashcards')}
                      className="flex-1 h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                      style={{
                        backgroundColor: 'var(--btn-primary-bg)',
                        color: 'var(--btn-primary-fg)',
                      }}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Kartlarla Tekrar Et</span>
                    </button>

                    {srs.dueTotal >= 2 && (
                      <button
                        type="button"
                        onClick={() => onStartSrsReview('multiple_choice')}
                        className="h-11 px-3.5 rounded-2xl font-semibold text-xs border active:scale-[0.98] transition-transform shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        Test
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onStartSrsReview('writing')}
                      className="h-11 px-3.5 rounded-2xl font-semibold text-xs border active:scale-[0.98] transition-transform shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Yaz
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className="w-9 h-9 shrink-0"
                    style={{ color: 'var(--success-fg)' }}
                  />
                  <div className="min-w-0">
                    <div
                      className="font-bold text-sm"
                      style={{ color: 'var(--success-fg)' }}
                    >
                      Bugünkü tekrarlar tamamlandı!
                    </div>
                    <div
                      className="text-xs mt-0.5 opacity-90"
                      style={{ color: 'var(--success-fg)' }}
                    >
                      {srs.nextUpcomingAt
                        ? `Sonraki tekrar: ${formatUpcomingTimestamp(srs.nextUpcomingAt)} (${srs.nextUpcomingCount} kelime)`
                        : 'Tüm kelimelerin planlı durumda.'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {eligibleCount === 0 && (
            <div
              className="mb-4 p-3.5 rounded-2xl border flex items-center gap-3 text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <AlertCircle className="w-5 h-5 shrink-0 text-amber-500" />
              <span>
                {words.length === 0
                  ? 'Bu listede henüz kelime yok. Önce Kelimelerim sekmesinden kelime ekleyin.'
                  : settings.studyFilter === 'due'
                    ? 'Şu an tekrar zamanı gelen kelime yok. İstersen sağ üstteki ayarlardan filtreyi "Tümü" yapıp serbest çalışabilirsin.'
                    : 'Seçili çalışma filtresinde kelime yok. Sağ üstteki ayarlardan filtreyi "Tümü" yapabilirsiniz.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            {STUDY_MODES.map((mode) => {
              const Icon = mode.icon;
              const disabled = eligibleCount < mode.minWords;
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onStartMode(mode.id)}
                  className="relative overflow-hidden rounded-3xl p-4 h-44 text-left flex flex-col justify-between transition-transform active:scale-[0.97] disabled:opacity-45 disabled:active:scale-100 shadow-sm"
                  style={{ backgroundColor: mode.bg }}
                >
                  {/* Top-right decorative circle */}
                  <span
                    className="absolute -top-6 -right-6 w-20 h-20 rounded-full pointer-events-none"
                    style={{ backgroundColor: mode.accentCircle }}
                  />
                  {/* Bottom-left icon halo */}
                  <span
                    className="absolute -bottom-8 -left-6 w-32 h-32 rounded-full pointer-events-none"
                    style={{ backgroundColor: mode.accentCircle }}
                  />

                  <span className="relative z-10 text-white font-semibold text-lg leading-tight whitespace-pre-line">
                    {mode.title}
                  </span>

                  <div className="relative z-10 flex items-end justify-between">
                    <Icon
                      className="w-12 h-12"
                      strokeWidth={1.9}
                      style={{ color: mode.iconColor }}
                    />
                    {disabled && eligibleCount > 0 && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/25 text-white/90">
                        En az {mode.minWords}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
