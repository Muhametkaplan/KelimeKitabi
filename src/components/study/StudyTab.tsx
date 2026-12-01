import {
  FileText,
  ListChecks,
  FilePenLine,
  Puzzle,
  Shuffle,
  Zap,
  AlertCircle,
} from 'lucide-react';
import type { AppSettings, StudyMode, Word, WordList } from '../../types';
import { ListSelectorBar } from '../common/ListSelectorBar';

interface StudyTabProps {
  activeList: WordList | null;
  words: Word[];
  settings: AppSettings;
  onOpenSwitcher: () => void;
  onOpenStudySettings: () => void;
  onStartMode: (mode: StudyMode) => void;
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
}: StudyTabProps) {
  const eligibleCount =
    settings.studyFilter === 'all'
      ? words.length
      : words.filter((w) => w.status === settings.studyFilter).length;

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
