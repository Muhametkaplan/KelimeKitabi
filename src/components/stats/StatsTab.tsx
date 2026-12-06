import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Zap, Brain } from 'lucide-react';
import type { StudyLog, Word, WordList } from '../../types';
import { calculateStreak, getLocalDateString } from '../../db/database';
import { ListSelectorBar } from '../common/ListSelectorBar';
import { getSrsSummary } from '../../utils/srs';

interface StatsTabProps {
  activeList: WordList | null;
  words: Word[];
  studyLogs: StudyLog[];
  onOpenSwitcher: () => void;
  onStartSrsReview?: () => void;
}

const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const WEEKDAYS = ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'];

export function StatsTab({
  activeList,
  words,
  studyLogs,
  onOpenSwitcher,
  onStartSrsReview,
}: StatsTabProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const srs = useMemo(() => getSrsSummary(words), [words]);

  const learnedCount = useMemo(
    () => words.filter((w) => w.status === 'learned').length,
    [words]
  );

  const learningRate = useMemo(() => {
    if (words.length === 0) return 0;
    return Math.round((learnedCount / words.length) * 100);
  }, [learnedCount, words.length]);

  const listLogs = useMemo(() => {
    if (!activeList) return studyLogs;
    return studyLogs.filter((l) => l.listId === activeList.id);
  }, [studyLogs, activeList]);

  const studiedDateSet = useMemo(
    () => new Set(listLogs.map((l) => l.date)),
    [listLogs]
  );

  const dailyStreak = useMemo(
    () => calculateStreak(listLogs.map((l) => l.date)),
    [listLogs]
  );

  const todayStr = getLocalDateString(now);

  // Build Monday-first 6-week (42 cell) calendar grid
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Mon = 0, Sun = 6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { dateStr: string; day: number; inCurrentMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({
        dateStr: getLocalDateString(d),
        day: prevMonthDays - i,
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({
        dateStr: getLocalDateString(d),
        day,
        inCurrentMonth: true,
      });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(viewYear, viewMonth + 1, day);
      cells.push({
        dateStr: getLocalDateString(d),
        day,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Horseshoe arc gauge geometry (250 deg arc)
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 250 / 360;
  const arcLength = circumference * arcFraction;
  const filledLength = arcLength * (learningRate / 100);

  return (
    <div className="flex flex-col min-h-full pb-28">
      <ListSelectorBar activeList={activeList} onOpenSwitcher={onOpenSwitcher} />

      <div className="px-4 pt-1 space-y-4">
        {/* Bento Metric Cards */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Left Tall Green Card: Öğrenme Oranı */}
          <div
            className="row-span-2 rounded-3xl p-4 flex flex-col justify-between min-h-[235px]"
            style={{
              backgroundColor: 'var(--stat-green-bg)',
              color: 'var(--stat-green-fg)',
            }}
          >
            <div className="text-center font-semibold text-sm pt-1">
              Öğrenme Oranı
            </div>

            <div className="relative w-36 h-36 mx-auto my-auto flex items-center justify-center">
              <svg
                viewBox="0 0 130 130"
                className="w-full h-full"
                style={{ transform: 'rotate(145deg)' }}
              >
                <circle
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke="var(--stat-green-track)"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={`${arcLength} ${circumference}`}
                />
                {learningRate > 0 && (
                  <circle
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="13"
                    strokeLinecap="round"
                    strokeDasharray={`${filledLength} ${circumference}`}
                    className="transition-all duration-700"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex items-center justify-center pt-2">
                <span className="text-sm font-bold mr-0.5">%</span>
                <span className="text-3xl font-extrabold leading-none">
                  {learningRate}
                </span>
              </div>
            </div>
          </div>

          {/* Right Top Blue Card: Günlük Seri */}
          <div
            className="rounded-3xl p-4 flex flex-col items-center justify-between min-h-[110px]"
            style={{
              backgroundColor: 'var(--stat-blue-bg)',
              color: 'var(--stat-blue-fg)',
            }}
          >
            <div className="font-semibold text-sm">Günlük Seri</div>
            <div className="flex items-center gap-3 pb-1">
              <Zap className="w-7 h-7" strokeWidth={2} />
              <span className="text-3xl font-extrabold leading-none">
                {dailyStreak}
              </span>
            </div>
          </div>

          {/* Right Bottom Neutral Card: Öğrenilen Kelime */}
          <div
            className="rounded-3xl p-4 flex flex-col items-center justify-between min-h-[110px] border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="font-semibold text-sm">Öğrenilen Kelime</div>
            <div className="flex items-center gap-3 pb-1">
              <Layers className="w-7 h-7 opacity-85" strokeWidth={1.9} />
              <span className="text-3xl font-extrabold leading-none">
                {learnedCount}
              </span>
            </div>
          </div>
        </div>

        {/* Spaced Repetition (SRS) Overview Card */}
        {activeList && words.length > 0 && (
          <div
            className="rounded-3xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4" style={{ color: 'var(--accent-fg)' }} />
                <span className="font-semibold text-sm">Aralıklı Tekrar (SRS)</span>
              </div>
              {srs.dueTotal > 0 && onStartSrsReview && (
                <button
                  type="button"
                  onClick={onStartSrsReview}
                  className="px-3 py-1 rounded-full text-xs font-semibold active:scale-95 transition-transform"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  Tekrar Et ({srs.dueTotal})
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div
                className="rounded-2xl py-2.5 px-1"
                style={{ backgroundColor: 'var(--bg-app)' }}
              >
                <div
                  className="text-lg font-extrabold leading-tight"
                  style={{ color: srs.dueTotal > 0 ? 'var(--accent-fg)' : 'var(--text-primary)' }}
                >
                  {srs.dueTotal}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Bugün
                </div>
              </div>

              <div
                className="rounded-2xl py-2.5 px-1"
                style={{ backgroundColor: 'var(--bg-app)' }}
              >
                <div className="text-lg font-extrabold leading-tight">{srs.tomorrowCount}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Yarın
                </div>
              </div>

              <div
                className="rounded-2xl py-2.5 px-1"
                style={{ backgroundColor: 'var(--bg-app)' }}
              >
                <div className="text-lg font-extrabold leading-tight">{srs.thisWeekCount}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  7 Gün
                </div>
              </div>

              <div
                className="rounded-2xl py-2.5 px-1"
                style={{ backgroundColor: 'var(--bg-app)' }}
              >
                <div className="text-lg font-extrabold leading-tight text-emerald-600 dark:text-emerald-400">
                  {srs.masteredCount}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Kalıcı
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Monthly Activity Calendar */}
        <div
          className="rounded-3xl p-5 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-5 px-1">
            <button
              type="button"
              aria-label="Önceki ay"
              onClick={prevMonth}
              className="w-9 h-9 rounded-xl flex items-center justify-center active:scale-95"
              style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <h2 className="font-semibold text-base">
              {TURKISH_MONTHS[viewMonth]} {viewYear}
            </h2>

            <button
              type="button"
              aria-label="Sonraki ay"
              onClick={nextMonth}
              className="w-9 h-9 rounded-xl flex items-center justify-center active:scale-95"
              style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-y-3 text-center mb-2">
            {WEEKDAYS.map((d, idx) => (
              <div
                key={`${d}-${idx}`}
                className="text-xs font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-y-2 text-center">
            {calendarCells.map((cell) => {
              const studied = studiedDateSet.has(cell.dateStr);
              const isToday = cell.dateStr === todayStr;

              return (
                <div
                  key={cell.dateStr}
                  className="flex items-center justify-center h-9"
                >
                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: studied
                        ? activeList?.color ?? 'var(--btn-primary-bg)'
                        : 'transparent',
                      color: studied
                        ? '#FFFFFF'
                        : cell.inCurrentMonth
                          ? 'var(--text-primary)'
                          : 'var(--text-muted)',
                      opacity: cell.inCurrentMonth || studied ? 1 : 0.45,
                      border:
                        isToday && !studied
                          ? `2px solid ${activeList?.color ?? 'var(--accent-fg)'}`
                          : undefined,
                    }}
                  >
                    {cell.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
