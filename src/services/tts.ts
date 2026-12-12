import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export type TTSSpeed = 'normal' | 'slow';

const RATE_MAP: Record<TTSSpeed, number> = {
  normal: 1.0,
  slow: 0.72,
};

let activeSpeakToken = 0;

export async function stopSpeaking(): Promise<void> {
  activeSpeakToken += 1;
  try {
    if (Capacitor.isNativePlatform()) {
      await TextToSpeech.stop();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore stop errors when engine is idle
  }
}

/** Speaks one text without cancelling whatever is playing (used by dialogue playback). */
async function speakWithoutStopping(text: string, speed: TTSSpeed): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  const rate = RATE_MAP[speed];

  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.speak({
        text: cleanText,
        lang: 'de-DE',
        rate,
        pitch: 1.0,
        volume: 1.0,
        category: 'playback',
      });
      return;
    } catch {
      // Fall through to Web Speech API if plugin unavailable
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'de-DE';
      utterance.rate = rate;
      const voices = window.speechSynthesis.getVoices();
      const germanVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('de-de')) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('de'));
      if (germanVoice) {
        utterance.voice = germanVoice;
      }
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

export async function speakGerman(text: string, speed: TTSSpeed = 'normal'): Promise<void> {
  if (!text.trim()) return;
  await stopSpeaking();
  await speakWithoutStopping(text, speed);
}

export async function speakDialogueSequence(
  lines: string[],
  speed: TTSSpeed = 'normal',
  onLineStart?: (index: number) => void
): Promise<void> {
  await stopSpeaking();
  const token = activeSpeakToken;
  for (let i = 0; i < lines.length; i++) {
    if (token !== activeSpeakToken) break;
    onLineStart?.(i);
    await speakWithoutStopping(lines[i], speed);
    if (token !== activeSpeakToken) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  if (token === activeSpeakToken) {
    onLineStart?.(-1);
  }
}
