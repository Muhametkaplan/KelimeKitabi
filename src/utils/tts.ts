export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors on restricted webviews
  }
}

export function speakText(text: string, lang = 'en-US', rate = 1.0): void {
  if (!text.trim() || !isSpeechSupported()) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const resolvedLang = lang || 'en-US';
    utterance.lang = resolvedLang;
    utterance.rate = Math.max(0.5, Math.min(2.0, rate));

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const exact = voices.find(
        (v) => v.lang.toLowerCase() === resolvedLang.toLowerCase()
      );
      const prefix = voices.find((v) =>
        v.lang.toLowerCase().startsWith(resolvedLang.slice(0, 2).toLowerCase())
      );
      if (exact || prefix) {
        utterance.voice = exact ?? prefix ?? null;
      }
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully fail if TTS is unavailable
  }
}
