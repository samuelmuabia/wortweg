import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const PREF_KEY_API = 'wortweg_secret_gemini_key';
const PREF_KEY_MODEL = 'wortweg_gemini_model';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function sanitizeModelName(raw?: string | null): string {
  const cleaned = (raw ?? '').trim();
  return cleaned || DEFAULT_GEMINI_MODEL;
}

/**
 * Reads the Gemini API key exclusively from dedicated device-local storage.
 * Never persisted in backups, Firestore sync, or error logs.
 */
export async function loadGeminiCredentials(): Promise<{ apiKey: string; model: string }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const [keyRes, modelRes] = await Promise.all([
        Preferences.get({ key: PREF_KEY_API }),
        Preferences.get({ key: PREF_KEY_MODEL }),
      ]);
      return {
        apiKey: (keyRes.value ?? '').trim(),
        model: sanitizeModelName(modelRes.value),
      };
    } catch {
      // Fallback to web storage if Preferences is unavailable
    }
  }

  if (typeof localStorage !== 'undefined') {
    return {
      apiKey: (localStorage.getItem(PREF_KEY_API) ?? '').trim(),
      model: sanitizeModelName(localStorage.getItem(PREF_KEY_MODEL)),
    };
  }

  return { apiKey: '', model: DEFAULT_GEMINI_MODEL };
}

export async function saveGeminiApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (Capacitor.isNativePlatform()) {
    try {
      if (cleaned) {
        await Preferences.set({ key: PREF_KEY_API, value: cleaned });
      } else {
        await Preferences.remove({ key: PREF_KEY_API });
      }
    } catch {
      // Continue to fallback
    }
  }
  if (typeof localStorage !== 'undefined') {
    if (cleaned) {
      localStorage.setItem(PREF_KEY_API, cleaned);
    } else {
      localStorage.removeItem(PREF_KEY_API);
    }
  }
}

export async function removeGeminiApiKey(): Promise<void> {
  await saveGeminiApiKey('');
}

export async function saveGeminiModel(model: string): Promise<string> {
  const cleaned = sanitizeModelName(model);
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key: PREF_KEY_MODEL, value: cleaned });
    } catch {
      // Continue
    }
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(PREF_KEY_MODEL, cleaned);
  }
  return cleaned;
}
