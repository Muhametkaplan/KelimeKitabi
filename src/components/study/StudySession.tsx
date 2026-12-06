import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Shuffle, Pause, Play } from 'lucide-react';
import type {
  AppSettings,
  SrsRating,
  StudyMode,
  StudySessionResult,
  Word,
  WordList,
} from '../../types';
import { logStudySession, recordWordAttempt } from '../../db/database';
import { calculateNextSrs } from '../../utils/srs';
import {
  buildMultipleChoiceOptions,
  getStudyPair,
  isAnswerMatch,
  normalizeAnswer,
  scrambleWord,
  shuffleArray,
} from '../../utils/study';
import { speakText, stopSpeaking } from '../../utils/tts';
import { StudyTopBar } from './StudyTopBar';
import { StudyResultScreen } from './StudyResultScreen';
import { STUDY_MODES } from './StudyTab';
import { WordDetailModal } from '../words/WordDetailModal';

interface StudySessionProps {
  mode: StudyMode;
  list: WordList;
  allListWords: Word[];
  initialWords: Word[];
  settings: AppSettings;
  preserveOrder?: boolean;
  onExit: () => void;
}

const SPEED_OPTIONS = [0.5, 1.0, 1.5, 2.0];

export function StudySession({
  mode,
  list,
  allListWords,
  initialWords,
  settings,
  preserveOrder = false,
  onExit,
}: StudySessionProps) {
  const [showSplash, setShowSplash] = useState(true);
  const [sessionWords, setSessionWords] = useState<Word[]>(() =>
    preserveOrder ? [...initialWords] : shuffleArray(initialWords)
  );
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [detailWord, setDetailWord] = useState<Word | null>(null);
  const [result, setResult] = useState<StudySessionResult | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const sessionLoggedRef = useRef<boolean>(false);
  const requeuedIdsRef = useRef<Set<string>>(new Set());

  // Flashcards state
  const [revealed, setRevealed] = useState(false);

  // Multiple choice state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  // Writing & Scrambled state
  const [typedAnswer, setTypedAnswer] = useState('');
  const [answerFeedback, setAnswerFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [scrambledText, setScrambledText] = useState('');

  // Speed cards state
  const [speedPaused, setSpeedPaused] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [speedShowingMeaning, setSpeedShowingMeaning] = useState(false);

  // Matching state
  const [matchBatchIndex, setMatchBatchIndex] = useState(0);
  const [matchStreak, setMatchStreak] = useState(0);
  const [matchLeftSelected, setMatchLeftSelected] = useState<string | null>(null);
  const [matchRightSelected, setMatchRightSelected] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [recentMatchPair, setRecentMatchPair] = useState<string | null>(null);
  const [mismatchPair, setMismatchPair] = useState<{ left: string; right: string } | null>(null);

  const modeMeta = STUDY_MODES.find((m) => m.id === mode)!;
  const wordsById = useMemo(
    () => Object.fromEntries(allListWords.map((w) => [w.id, w])),
    [allListWords]
  );

  const currentWord = sessionWords[index] ?? null;

  // Brief transition splash matching app screenshots
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 380);
    return () => {
      window.clearTimeout(t);
      stopSpeaking();
    };
  }, []);

  // Build prompt/answer pair for current card
  const currentPair = useMemo(() => {
    if (!currentWord) return null;
    if (mode === 'writing') {
      // Writing defaults to showing meaning and typing the target word unless user explicitly forced reverse
      const forceRev =
        settings.studyDirection === 'word_to_meaning'
          ? true
          : settings.studyDirection === 'meaning_to_word'
            ? false
            : undefined;
      return getStudyPair(currentWord, settings.studyDirection, list.wordLang, list.meaningLang, forceRev);
    }
    if (mode === 'scrambled') {
      return getStudyPair(currentWord, 'word_to_meaning', list.wordLang, list.meaningLang, false);
    }
    return getStudyPair(currentWord, settings.studyDirection, list.wordLang, list.meaningLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWord?.id, index, mode, settings.studyDirection, list.wordLang, list.meaningLang]);

  // Scramble letters whenever word changes in scrambled mode
  useEffect(() => {
    if (mode === 'scrambled' && currentWord) {
      setScrambledText(scrambleWord(currentWord.term));
    }
  }, [mode, currentWord, index]);

  // Multiple choice options
  const mcOptions = useMemo(() => {
    if (mode !== 'multiple_choice' || !currentWord || !currentPair) return [];
    return buildMultipleChoiceOptions(currentWord, allListWords, currentPair.isReversed, 4);
  }, [mode, currentWord, currentPair, allListWords]);

  // Matching batches (5 per board)
  const matchBatches = useMemo(() => {
    const batches: Word[][] = [];
    for (let i = 0; i < sessionWords.length; i += 5) {
      batches.push(sessionWords.slice(i, i + 5));
    }
    return batches;
  }, [sessionWords]);

  const currentMatchBatch = matchBatches[matchBatchIndex] ?? [];
  const shuffledRightMatchBatch = useMemo(
    () => shuffleArray(currentMatchBatch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matchBatchIndex, sessionWords]
  );

  // Auto-speak when card changes
  useEffect(() => {
    if (showSplash || result || !settings.ttsAutoSpeak || !currentWord || !currentPair) return;
    if (mode === 'matching') return;
    if (mode === 'scrambled') {
      speakText(currentWord.term, list.wordLang || 'en-US', settings.ttsRate);
    } else {
      speakText(currentPair.prompt, currentPair.promptLang, settings.ttsRate);
    }
  }, [showSplash, result, index, mode, settings.ttsAutoSpeak, settings.ttsRate, currentWord, currentPair, list.wordLang]);

  const finalizeSession = useCallback(
    async (
      finalCorrect = correctCount,
      finalWrong = wrongCount,
      finalCorrectIds = correctIds,
      finalWrongIds = wrongIds
    ) => {
      stopSpeaking();
      if (finalCorrect === 0 && finalWrong === 0 && mode !== 'speed_cards') {
        onExit();
        return;
      }

      if (!sessionLoggedRef.current) {
        sessionLoggedRef.current = true;
        const c = mode === 'speed_cards' ? Math.max(finalCorrect, index + 1) : finalCorrect;
        await logStudySession(list.id, mode, c, finalWrong);
      }

      const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      setResult({
        mode,
        listId: list.id,
        total: sessionWords.length,
        correct: mode === 'speed_cards' ? Math.max(finalCorrect, index + 1) : finalCorrect,
        wrong: finalWrong,
        correctWordIds: finalCorrectIds,
        wrongWordIds: finalWrongIds,
        durationSec,
      });
    },
    [correctCount, wrongCount, correctIds, wrongIds, mode, index, list.id, sessionWords.length, onExit]
  );

  const resetForNextCard = () => {
    setRevealed(false);
    setSelectedOption(null);
    setTypedAnswer('');
    setAnswerFeedback('idle');
    setSpeedShowingMeaning(false);
  };

  const advanceCard = useCallback(
    (nextCorrect = correctCount, nextWrong = wrongCount, nextCIds = correctIds, nextWIds = wrongIds) => {
      if (index + 1 >= sessionWords.length) {
        void finalizeSession(nextCorrect, nextWrong, nextCIds, nextWIds);
      } else {
        setIndex((i) => i + 1);
        resetForNextCard();
      }
    },
    [index, sessionWords.length, finalizeSession, correctCount, wrongCount, correctIds, wrongIds]
  );

  const registerOutcome = useCallback(
    async (wordId: string, isCorrect: boolean, rating?: SrsRating) => {
      await recordWordAttempt(wordId, isCorrect, undefined, rating);
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextWrong = wrongCount + (isCorrect ? 0 : 1);
      const nextCIds = isCorrect ? [...correctIds, wordId] : correctIds;
      const nextWIds = isCorrect ? wrongIds : [...wrongIds, wordId];
      setCorrectCount(nextCorrect);
      setWrongCount(nextWrong);
      setCorrectIds(nextCIds);
      setWrongIds(nextWIds);
      return { nextCorrect, nextWrong, nextCIds, nextWIds };
    },
    [correctCount, wrongCount, correctIds, wrongIds]
  );

  // Speed cards auto-advance timer
  useEffect(() => {
    if (mode !== 'speed_cards' || showSplash || result || speedPaused || !currentWord) return;
    const baseMs = speedShowingMeaning ? 1900 : 2200;
    const delay = Math.max(600, Math.round(baseMs / speedMultiplier));

    const timer = window.setTimeout(() => {
      if (!speedShowingMeaning) {
        setSpeedShowingMeaning(true);
      } else {
        const nextC = correctCount + 1;
        const nextCIds = [...correctIds, currentWord.id];
        setCorrectCount(nextC);
        setCorrectIds(nextCIds);
        if (index + 1 >= sessionWords.length) {
          void finalizeSession(nextC, wrongCount, nextCIds, wrongIds);
        } else {
          setIndex((i) => i + 1);
          setSpeedShowingMeaning(false);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    mode,
    showSplash,
    result,
    speedPaused,
    speedShowingMeaning,
    speedMultiplier,
    currentWord,
    index,
    sessionWords.length,
    correctCount,
    correctIds,
    wrongCount,
    wrongIds,
    finalizeSession,
  ]);

  // Handlers
  const handleFlashcardJudge = async (rating: SrsRating) => {
    if (!currentWord) return;
    const isCorrect = rating !== 'again';
    const stats = await registerOutcome(currentWord.id, isCorrect, rating);

    // Classic Anki behavior: if user pressed "Tekrar" (again), re-insert the card once later in the session
    let nextLength = sessionWords.length;
    if (rating === 'again' && !requeuedIdsRef.current.has(currentWord.id)) {
      requeuedIdsRef.current.add(currentWord.id);
      const freshWord = wordsById[currentWord.id] ?? currentWord;
      const insertAt = Math.min(index + 4, sessionWords.length);
      setSessionWords((prev) => {
        const copy = [...prev];
        copy.splice(insertAt, 0, freshWord);
        return copy;
      });
      nextLength = sessionWords.length + 1;
    }

    if (index + 1 >= nextLength) {
      void finalizeSession(stats.nextCorrect, stats.nextWrong, stats.nextCIds, stats.nextWIds);
    } else {
      setIndex((i) => i + 1);
      resetForNextCard();
    }
  };

  const handleMultipleChoiceSelect = async (option: string) => {
    if (selectedOption !== null || !currentWord || !currentPair) return;
    setSelectedOption(option);
    const isCorrect = normalizeAnswer(option) === normalizeAnswer(currentPair.answer);
    await registerOutcome(currentWord.id, isCorrect);
  };

  const handleTypedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || !currentPair || answerFeedback !== 'idle') return;
    const expected = mode === 'scrambled' ? currentWord.term : currentPair.answer;
    const isCorrect = isAnswerMatch(typedAnswer, expected);
    setAnswerFeedback(isCorrect ? 'correct' : 'wrong');
    const stats = await registerOutcome(currentWord.id, isCorrect);

    if (isCorrect) {
      window.setTimeout(() => {
        advanceCard(stats.nextCorrect, stats.nextWrong, stats.nextCIds, stats.nextWIds);
      }, 950);
    }
  };

  // Matching handler
  const handleMatchTap = async (side: 'left' | 'right', wordId: string) => {
    if (matchedIds.has(wordId) || mismatchPair) return;

    const nextLeft = side === 'left' ? wordId : matchLeftSelected;
    const nextRight = side === 'right' ? wordId : matchRightSelected;

    if (side === 'left') setMatchLeftSelected(wordId);
    if (side === 'right') setMatchRightSelected(wordId);

    if (nextLeft && nextRight) {
      if (nextLeft === nextRight) {
        setRecentMatchPair(nextLeft);
        const nextStreak = matchStreak + 1;
        setMatchStreak(nextStreak);
        const stats = await registerOutcome(nextLeft, true);

        window.setTimeout(() => {
          setMatchedIds((prev) => {
            const updated = new Set(prev);
            updated.add(nextLeft);
            if (updated.size >= currentMatchBatch.length) {
              // Batch complete
              if (matchBatchIndex + 1 >= matchBatches.length) {
                void finalizeSession(stats.nextCorrect, stats.nextWrong, stats.nextCIds, stats.nextWIds);
              } else {
                setMatchBatchIndex((b) => b + 1);
                setMatchedIds(new Set());
              }
            }
            return updated;
          });
          setRecentMatchPair(null);
          setMatchLeftSelected(null);
          setMatchRightSelected(null);
        }, 550);
      } else {
        setMismatchPair({ left: nextLeft, right: nextRight });
        setMatchStreak(0);
        await registerOutcome(nextLeft, false);
        window.setTimeout(() => {
          setMismatchPair(null);
          setMatchLeftSelected(null);
          setMatchRightSelected(null);
        }, 600);
      }
    }
  };

  const restartWithWords = (nextWords: Word[]) => {
    sessionLoggedRef.current = false;
    requeuedIdsRef.current = new Set();
    startTimeRef.current = Date.now();
    setSessionWords(preserveOrder ? [...nextWords] : shuffleArray(nextWords));
    setIndex(0);
    setCorrectCount(0);
    setWrongCount(0);
    setCorrectIds([]);
    setWrongIds([]);
    setResult(null);
    setMatchBatchIndex(0);
    setMatchStreak(0);
    setMatchedIds(new Set());
    setMatchLeftSelected(null);
    setMatchRightSelected(null);
    resetForNextCard();
  };

  const handleSpeakCurrent = () => {
    if (mode === 'matching') {
      const targetId = matchLeftSelected ?? matchRightSelected ?? currentMatchBatch.find((w) => !matchedIds.has(w.id))?.id;
      const w = targetId ? wordsById[targetId] : null;
      if (w) speakText(w.term, list.wordLang || 'en-US', settings.ttsRate);
      return;
    }
    if (!currentWord || !currentPair) return;
    if (mode === 'scrambled') {
      speakText(currentWord.term, list.wordLang || 'en-US', settings.ttsRate);
    } else {
      speakText(currentPair.prompt, currentPair.promptLang, settings.ttsRate);
    }
  };

  const handleOpenCurrentDetail = () => {
    if (mode === 'matching') {
      const targetId = matchLeftSelected ?? matchRightSelected ?? currentMatchBatch[0]?.id;
      if (targetId && wordsById[targetId]) setDetailWord(wordsById[targetId]);
      return;
    }
    if (currentWord) setDetailWord(currentWord);
  };

  // Splash Screen
  if (showSplash) {
    const SplashIcon = modeMeta.icon;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
        style={{ backgroundColor: 'var(--bg-app)' }}
      >
        <SplashIcon className="w-16 h-16 animate-pop-in" style={{ color: modeMeta.bg }} />
      </div>
    );
  }

  // Result Screen
  if (result) {
    const wrongWords = Array.from(new Set(result.wrongWordIds))
      .map((id) => wordsById[id])
      .filter(Boolean);

    return (
      <StudyResultScreen
        result={result}
        wordsById={wordsById}
        onRetryWrong={() => restartWithWords(wrongWords)}
        onRestart={() => restartWithWords(initialWords)}
        onClose={onExit}
      />
    );
  }

  const dividerColor = currentWord?.color && currentWord.color !== '#B8BCC2'
    ? currentWord.color
    : 'var(--border-strong)';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col safe-top safe-bottom"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="max-w-lg w-full mx-auto flex flex-col flex-1 min-h-0">
        <StudyTopBar
          count={mode === 'matching' ? matchStreak : index + 1}
          isStreakIcon={mode === 'matching'}
          onSpeak={handleSpeakCurrent}
          onOpenDetail={handleOpenCurrentDetail}
          onFinish={() => void finalizeSession()}
          canShowResult={correctCount + wrongCount > 0 || mode === 'speed_cards'}
        />

        {/* 1. KELİME KARTLARI (Flashcards) */}
        {mode === 'flashcards' && currentWord && currentPair && (
          <div className="flex-1 flex flex-col justify-between px-5 pb-6">
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold tracking-tight mb-4 px-4 break-words">
                {currentPair.prompt}
              </div>
              <div
                className="w-full max-w-xs h-0.5 rounded-full transition-colors"
                style={{ backgroundColor: dividerColor }}
              />
              <div className="h-20 flex items-center justify-center mt-4 px-4">
                {revealed && (
                  <div
                    className="text-2xl font-medium animate-fade-in break-words"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {currentPair.answer}
                  </div>
                )}
              </div>
            </div>

            {!revealed ? (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full h-14 rounded-2xl font-semibold tracking-wide text-sm uppercase active:scale-[0.99] transition-transform"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-fg)',
                }}
              >
                CEVABI GÖSTER
              </button>
            ) : (
              (() => {
                const liveWord = wordsById[currentWord.id] ?? currentWord;
                const srsButtons: {
                  rating: SrsRating;
                  label: string;
                  interval: string;
                  bg: string;
                  border: string;
                  fg: string;
                }[] = [
                  {
                    rating: 'again',
                    label: 'Tekrar',
                    interval: calculateNextSrs(liveWord, 'again').previewLabel,
                    bg: 'var(--danger-bg)',
                    border: 'var(--danger-border)',
                    fg: 'var(--danger-fg)',
                  },
                  {
                    rating: 'hard',
                    label: 'Zor',
                    interval: calculateNextSrs(liveWord, 'hard').previewLabel,
                    bg: 'var(--warn-bg)',
                    border: 'var(--warn-border)',
                    fg: 'var(--warn-fg)',
                  },
                  {
                    rating: 'good',
                    label: 'İyi',
                    interval: calculateNextSrs(liveWord, 'good').previewLabel,
                    bg: 'var(--accent-bg)',
                    border: 'var(--accent-fg)',
                    fg: 'var(--accent-fg)',
                  },
                  {
                    rating: 'easy',
                    label: 'Kolay',
                    interval: calculateNextSrs(liveWord, 'easy').previewLabel,
                    bg: 'var(--success-bg)',
                    border: 'var(--success-border)',
                    fg: 'var(--success-fg)',
                  },
                ];

                return (
                  <div className="space-y-2 animate-fade-in">
                    <div
                      className="text-[11px] font-medium text-center"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Ne kadar kolay hatırladın?
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {srsButtons.map((btn) => (
                        <button
                          key={btn.rating}
                          type="button"
                          onClick={() => void handleFlashcardJudge(btn.rating)}
                          className="h-16 rounded-2xl px-1 flex flex-col items-center justify-center gap-0.5 border-2 active:scale-[0.97] transition-transform"
                          style={{
                            backgroundColor: btn.bg,
                            borderColor: btn.border,
                            color: btn.fg,
                          }}
                        >
                          <span className="font-bold text-xs sm:text-sm leading-tight">
                            {btn.label}
                          </span>
                          <span className="text-[11px] font-medium opacity-85 leading-tight">
                            {btn.interval}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* 2. ÇOKTAN SEÇMELİ (Multiple Choice) */}
        {mode === 'multiple_choice' && currentWord && currentPair && (
          <div className="flex-1 flex flex-col justify-between px-5 pb-6">
            <div className="flex-1 flex items-center justify-center text-center px-3">
              <div className="text-3xl font-bold break-words">{currentPair.prompt}</div>
            </div>

            <div className="space-y-3 mb-5">
              {mcOptions.map((option) => {
                const isCorrectOpt = normalizeAnswer(option) === normalizeAnswer(currentPair.answer);
                const isPicked = selectedOption === option;
                const answered = selectedOption !== null;

                let bg = 'var(--bg-surface)';
                let border = 'var(--border-subtle)';
                let fg = 'var(--text-primary)';

                if (answered) {
                  if (isCorrectOpt) {
                    bg = 'var(--success-bg)';
                    border = 'var(--success-border)';
                    fg = 'var(--success-fg)';
                  } else if (isPicked) {
                    bg = 'var(--danger-bg)';
                    border = 'var(--danger-border)';
                    fg = 'var(--danger-fg)';
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    disabled={answered}
                    onClick={() => void handleMultipleChoiceSelect(option)}
                    className="w-full min-h-[60px] px-5 py-3.5 rounded-2xl text-left text-base font-medium border-2 transition-all active:scale-[0.99]"
                    style={{ backgroundColor: bg, borderColor: border, color: fg }}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => advanceCard()}
              className="w-full h-11 rounded-xl font-semibold text-sm tracking-wide uppercase transition-opacity"
              style={{
                color: 'var(--accent-fg)',
                opacity: selectedOption !== null ? 1 : 0.6,
              }}
            >
              SONRAKİ SORU
            </button>
          </div>
        )}

        {/* 3. YAZMA ÇALIŞMASI & 5. KARIŞIK KELİMELER */}
        {(mode === 'writing' || mode === 'scrambled') && currentWord && currentPair && (
          <form
            onSubmit={handleTypedSubmit}
            className="flex-1 flex flex-col justify-between px-5 pb-6"
          >
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold tracking-tight mb-4 px-4 break-words">
                {mode === 'scrambled' ? scrambledText : currentPair.prompt}
              </div>
              <div
                className="w-full max-w-xs h-0.5 rounded-full"
                style={{ backgroundColor: dividerColor }}
              />
              <div className="h-16 flex items-center justify-center mt-3 px-4">
                {answerFeedback !== 'idle' && (
                  <div
                    className="text-xl font-medium animate-fade-in"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {mode === 'scrambled' ? currentWord.term : currentPair.answer}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  disabled={answerFeedback !== 'idle'}
                  autoFocus
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Cevabınızı yazın..."
                  className={`flex-1 h-14 px-4 rounded-2xl text-center text-lg font-medium border-2 outline-none transition-colors ${
                    answerFeedback === 'wrong' ? 'animate-shake' : ''
                  }`}
                  style={{
                    backgroundColor:
                      answerFeedback === 'correct'
                        ? 'var(--success-bg)'
                        : answerFeedback === 'wrong'
                          ? 'var(--danger-bg)'
                          : 'var(--bg-surface)',
                    borderColor:
                      answerFeedback === 'correct'
                        ? 'var(--success-border)'
                        : answerFeedback === 'wrong'
                          ? 'var(--danger-border)'
                          : 'var(--border-subtle)',
                    color:
                      answerFeedback === 'correct'
                        ? 'var(--success-fg)'
                        : answerFeedback === 'wrong'
                          ? 'var(--danger-fg)'
                          : 'var(--text-primary)',
                  }}
                />

                {mode === 'scrambled' && (
                  <button
                    type="button"
                    aria-label="Harfleri karıştır"
                    disabled={answerFeedback !== 'idle'}
                    onClick={() => setScrambledText(scrambleWord(currentWord.term))}
                    className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Shuffle className="w-5 h-5" />
                  </button>
                )}
              </div>

              {answerFeedback === 'idle' ? (
                <button
                  type="submit"
                  disabled={!typedAnswer.trim()}
                  className="w-full h-12 rounded-2xl font-semibold text-sm uppercase tracking-wide disabled:opacity-40 active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-fg)',
                  }}
                >
                  KONTROL ET
                </button>
              ) : answerFeedback === 'wrong' ? (
                <button
                  type="button"
                  onClick={() => advanceCard()}
                  className="w-full h-12 rounded-2xl font-semibold text-sm uppercase tracking-wide active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  SONRAKİ SORU
                </button>
              ) : null}
            </div>
          </form>
        )}

        {/* 4. KELİME EŞLEŞTİRME (Matching) */}
        {mode === 'matching' && (
          <div className="flex-1 px-4 pb-6 pt-2 flex flex-col justify-center">
            <div className="grid grid-cols-2 gap-3 flex-1 max-h-[640px]">
              {/* Left Column (Terms) */}
              <div className="flex flex-col gap-3">
                {currentMatchBatch.map((word) => {
                  const isMatched = matchedIds.has(word.id);
                  const isRecent = recentMatchPair === word.id;
                  const isSelected = matchLeftSelected === word.id;
                  const isMismatch = mismatchPair?.left === word.id;

                  let bg = 'var(--bg-surface)';
                  let border = 'var(--border-subtle)';
                  let fg = 'var(--text-primary)';

                  if (isRecent) {
                    bg = 'var(--success-bg)';
                    border = 'var(--success-border)';
                    fg = 'var(--success-fg)';
                  } else if (isMismatch) {
                    bg = 'var(--danger-bg)';
                    border = 'var(--danger-border)';
                    fg = 'var(--danger-fg)';
                  } else if (isSelected) {
                    bg = 'var(--accent-bg)';
                    border = 'var(--accent-fg)';
                    fg = 'var(--accent-fg)';
                  }

                  return (
                    <button
                      key={`L-${word.id}`}
                      type="button"
                      disabled={isMatched}
                      onClick={() => void handleMatchTap('left', word.id)}
                      className={`flex-1 rounded-2xl px-3 py-2 text-center font-medium text-base border-2 flex items-center justify-center transition-all ${
                        isMismatch ? 'animate-shake' : ''
                      } ${isMatched ? 'opacity-25 scale-[0.98]' : 'active:scale-[0.97]'}`}
                      style={{ backgroundColor: bg, borderColor: border, color: fg }}
                    >
                      <span className="line-clamp-2 break-words">{word.term}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right Column (Shuffled Meanings) */}
              <div className="flex flex-col gap-3">
                {shuffledRightMatchBatch.map((word) => {
                  const isMatched = matchedIds.has(word.id);
                  const isRecent = recentMatchPair === word.id;
                  const isSelected = matchRightSelected === word.id;
                  const isMismatch = mismatchPair?.right === word.id;

                  let bg = 'var(--bg-surface)';
                  let border = 'var(--border-subtle)';
                  let fg = 'var(--text-primary)';

                  if (isRecent) {
                    bg = 'var(--success-bg)';
                    border = 'var(--success-border)';
                    fg = 'var(--success-fg)';
                  } else if (isMismatch) {
                    bg = 'var(--danger-bg)';
                    border = 'var(--danger-border)';
                    fg = 'var(--danger-fg)';
                  } else if (isSelected) {
                    bg = 'var(--accent-bg)';
                    border = 'var(--accent-fg)';
                    fg = 'var(--accent-fg)';
                  }

                  return (
                    <button
                      key={`R-${word.id}`}
                      type="button"
                      disabled={isMatched}
                      onClick={() => void handleMatchTap('right', word.id)}
                      className={`flex-1 rounded-2xl px-3 py-2 text-center font-medium text-base border-2 flex items-center justify-center transition-all ${
                        isMismatch ? 'animate-shake' : ''
                      } ${isMatched ? 'opacity-25 scale-[0.98]' : 'active:scale-[0.97]'}`}
                      style={{ backgroundColor: bg, borderColor: border, color: fg }}
                    >
                      <span className="line-clamp-2 break-words">{word.meaning}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 6. HIZLI KARTLAR (Speed Cards) */}
        {mode === 'speed_cards' && currentWord && currentPair && (
          <div className="flex-1 flex flex-col justify-between px-5 pb-6">
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold tracking-tight mb-4 px-4 break-words">
                {currentPair.prompt}
              </div>
              <div
                className="w-full max-w-xs h-0.5 rounded-full"
                style={{ backgroundColor: dividerColor }}
              />
              <div className="h-20 flex items-center justify-center mt-4 px-4">
                {speedShowingMeaning && (
                  <div
                    className="text-2xl font-medium animate-fade-in break-words"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {currentPair.answer}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSpeedPaused((p) => !p)}
                className="flex-1 h-14 rounded-2xl font-semibold text-sm uppercase tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-fg)',
                }}
              >
                <span>{speedPaused ? 'DEVAM ET' : 'DURDUR'}</span>
                {speedPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  const currIdx = SPEED_OPTIONS.indexOf(speedMultiplier);
                  const next = SPEED_OPTIONS[(currIdx + 1) % SPEED_OPTIONS.length];
                  setSpeedMultiplier(next);
                }}
                className="w-20 h-14 rounded-2xl font-semibold text-sm flex items-center justify-center active:scale-95"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-fg)',
                }}
              >
                x {speedMultiplier.toFixed(1)}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Peek Word Detail Modal */}
      {detailWord && (
        <WordDetailModal
          word={detailWord}
          list={list}
          ttsRate={settings.ttsRate}
          readOnly
          onClose={() => setDetailWord(null)}
        />
      )}
    </div>
  );
}
