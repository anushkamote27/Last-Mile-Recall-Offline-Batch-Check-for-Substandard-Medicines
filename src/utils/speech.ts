import type { Language } from '../types/index.ts';

const LANG_TAGS: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export interface SpeechResult {
  ok: boolean;
  reason?: 'UNSUPPORTED' | 'NO_VOICE';
  langUsed?: string;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function findMatchingVoice(lang: Language): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;
  const target = LANG_TAGS[lang].toLowerCase();
  const base = lang.toLowerCase();

  return (
    voices.find((v) => v.lang.toLowerCase() === target) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base + '-')) ??
    voices.find((v) => v.lang.toLowerCase() === base) ??
    (lang === 'en' ? voices.find((v) => v.lang.toLowerCase().startsWith('en')) : undefined)
  );
}

/**
 * Reads text aloud via Web Speech API in the requested language.
 * Explicitly reports if no voice exists for Hindi / Marathi / English on this device.
 */
export function speakText(text: string, language: Language, onEnd?: () => void): SpeechResult {
  if (!isSpeechSupported()) {
    return { ok: false, reason: 'UNSUPPORTED' };
  }

  window.speechSynthesis.cancel();

  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = findMatchingVoice(language);

  // If voices have loaded and none matches the requested language (very common for mr-IN / hi-IN), report clearly
  if (voices.length > 0 && !matchedVoice) {
    return { ok: false, reason: 'NO_VOICE', langUsed: LANG_TAGS[language] };
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = matchedVoice?.lang ?? LANG_TAGS[language];
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }
  utterance.rate = 0.95;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
  return { ok: true, langUsed: utterance.lang };
}
