import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const PREF_KEY_API = 'wortweg_secret_gemini_key';
const PREF_KEY_MODEL = 'wortweg_gemini_model';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
/** The previous app default. New API keys often cannot use it, so it is upgraded automatically. */
const LEGACY_DEFAULT_MODEL = 'gemini-2.5-flash';

function sanitizeModelName(raw?: string | null): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned || cleaned === LEGACY_DEFAULT_MODEL) return DEFAULT_GEMINI_MODEL;
  return cleaned;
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
      if (typeof localStorage !== 'undefined') {
        // Older builds also kept a copy of the key in web storage; remove it.
        localStorage.removeItem(PREF_KEY_API);
      }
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
  let storedNatively = false;
  if (Capacitor.isNativePlatform()) {
    try {
      if (cleaned) {
        await Preferences.set({ key: PREF_KEY_API, value: cleaned });
      } else {
        await Preferences.remove({ key: PREF_KEY_API });
      }
      storedNatively = true;
    } catch {
      // Fall back to web storage below
    }
  }
  if (typeof localStorage !== 'undefined') {
    // On the phone the key lives only in native Preferences; never keep a second copy in web storage.
    if (cleaned && !storedNatively) {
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
