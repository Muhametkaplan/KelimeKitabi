import { Layers, Zap, Volume2, FileText } from 'lucide-react';

interface StudyTopBarProps {
  count: number;
  isStreakIcon?: boolean;
  onSpeak?: () => void;
  speakDisabled?: boolean;
  onOpenDetail?: () => void;
  detailDisabled?: boolean;
  onFinish: () => void;
  canShowResult?: boolean;
}

export function StudyTopBar({
  count,
  isStreakIcon = false,
  onSpeak,
  speakDisabled = false,
  onOpenDetail,
  detailDisabled = false,
  onFinish,
  canShowResult = true,
}: StudyTopBarProps) {
  const pillStyle = {
    backgroundColor: 'var(--bg-surface-elevated)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="grid grid-cols-4 gap-2.5 px-4 pt-3 pb-2">
      <div
        className="h-12 rounded-2xl flex items-center justify-center gap-2 font-semibold text-sm"
        style={pillStyle}
      >
        {isStreakIcon ? (
          <Zap className="w-4 h-4" />
        ) : (
          <Layers className="w-4 h-4" />
        )}
        <span>{count}</span>
      </div>

      <button
        type="button"
        aria-label="Seslendir"
        disabled={speakDisabled || !onSpeak}
        onClick={onSpeak}
        className="h-12 rounded-2xl flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40"
        style={pillStyle}
      >
        <Volume2 className="w-5 h-5" />
      </button>

      <button
        type="button"
        aria-label="Kelime detayı"
        disabled={detailDisabled || !onOpenDetail}
        onClick={onOpenDetail}
        className="h-12 rounded-2xl flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40"
        style={pillStyle}
      >
        <FileText className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onFinish}
        className="h-12 rounded-2xl flex items-center justify-center font-semibold text-sm transition-transform active:scale-95"
        style={{
          ...pillStyle,
          color: canShowResult ? 'var(--text-primary)' : 'var(--text-muted)',
        }}
      >
        Sonuç
      </button>
    </div>
  );
}
