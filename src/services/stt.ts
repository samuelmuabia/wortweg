import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

export interface STTResult {
  transcript: string;
  supported: boolean;
  error?: string;
}

interface WebSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface WebSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionAvailable(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export async function listenGermanSpeech(): Promise<STTResult> {
  if (Capacitor.isNativePlatform()) {
    try {
      const avail = await SpeechRecognition.available();
      if (!avail.available) {
        return { transcript: '', supported: false, error: 'Speech recognition unavailable' };
      }
      const perm = await SpeechRecognition.checkPermissions();
      if (perm.speechRecognition !== 'granted') {
        await SpeechRecognition.requestPermissions();
      }
      const res = await SpeechRecognition.start({
        language: 'de-DE',
        maxResults: 3,
        partialResults: false,
        popup: true,
      });
      const text = res.matches?.[0] ?? '';
      return { transcript: text, supported: true };
    } catch (err) {
      return {
        transcript: '',
        supported: true,
        error: err instanceof Error ? err.message : 'Native speech recognition failed',
      };
    }
  }

  if (typeof window === 'undefined') {
    return { transcript: '', supported: false, error: 'No browser window' };
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    return {
      transcript: '',
      supported: false,
      error: 'Browser speech recognition not supported; you can type your spoken sentence to score.',
    };
  }

  return await new Promise<STTResult>((resolve) => {
    try {
      const rec = new Ctor();
      rec.lang = 'de-DE';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      let resolved = false;

      rec.onresult = (ev) => {
        resolved = true;
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        resolve({ transcript, supported: true });
      };
      rec.onerror = (ev) => {
        if (!resolved) {
          resolved = true;
          resolve({ transcript: '', supported: true, error: ev.error });
        }
      };
      rec.onend = () => {
        if (!resolved) {
          resolved = true;
          resolve({ transcript: '', supported: true });
        }
      };
      rec.start();
    } catch (err) {
      resolve({
        transcript: '',
        supported: false,
        error: err instanceof Error ? err.message : 'Failed to start recognition',
      });
    }
  });
}
