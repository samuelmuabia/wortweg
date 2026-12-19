import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { UserProgressState, UserSettings } from '../types/progress';

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'bn',
  theme: 'light',
  fontScale: 'large',
  ttsSpeed: 'normal',
  dailyGoalMinutes: 15,
  weeklyGoalMinutes: 105,
  reminderEnabled: false,
  reminderTime: '20:00',
  geminiModel: 'gemini-3.6-flash',
  targetExamDate: '',
  firebaseConfigJson: '',
  googleWebClientId: '',
  lastSyncedAt: null,
  onboardingCompleted: false,
  startLevel: 'A1',
};

export const DEFAULT_PROGRESS: UserProgressState = {
  xp: 0,
  streakDays: 0,
  lastActiveDate: null,
  seenGrammarTerms: [],
  units: {},
  srsCards: {},
  mistakes: {},
  dailyLogs: {},
  skills: {
    hoeren: 0,
    lesen: 0,
    sprechen: 0,
    schreiben: 0,
  },
  mockExams: [],
  events: [],
};

const DB_NAME = 'wortweg_db';
const IDB_NAME = 'wortweg_offline_store';
const IDB_STORE = 'state';
const LS_SETTINGS_KEY = 'wortweg_settings_v1';
const LS_PROGRESS_KEY = 'wortweg_progress_v1';

let sqliteConn: SQLiteDBConnection | null = null;

async function getSQLiteDb(): Promise<SQLiteDBConnection | null> {
  if (!Capacitor.isNativePlatform()) return null;
  if (sqliteConn) return sqliteConn;

  try {
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    const ret = await sqlite.checkConnectionsConsistency();
    const isConn = (await sqlite.isConnection(DB_NAME, false)).result;
    const db =
      ret.result && isConn
        ? await sqlite.retrieveConnection(DB_NAME, false)
        : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
    await db.open();
    await db.execute(`
      CREATE TABLE IF NOT EXISTS app_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    sqliteConn = db;
    return db;
  } catch {
    return null;
  }
}

let idbPromise: Promise<IDBDatabase | null> | null = null;

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (!idbPromise) {
    idbPromise = openIndexedDbOnce().then((db) => {
      if (!db) idbPromise = null; // try again next time if it failed
      return db;
    });
  }
  return idbPromise;
}

function openIndexedDbOnce(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readKey(key: string, lsFallbackKey: string): Promise<string | null> {
  const db = await getSQLiteDb();
  if (db) {
    try {
      const res = await db.query('SELECT value FROM app_state WHERE key = ?;', [key]);
      if (res.values && res.values.length > 0) {
        return String(res.values[0].value);
      }
    } catch {
      // Fall through to IDB/localStorage
    }
  }

  const idb = await openIndexedDb();
  if (idb) {
    const idbVal = await new Promise<string | null>((resolve) => {
      try {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const getReq = store.get(key);
        getReq.onsuccess = () => resolve(typeof getReq.result === 'string' ? getReq.result : null);
        getReq.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (idbVal !== null) return idbVal;
  }

  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(lsFallbackKey);
  }
  return null;
}

const writeQueues = new Map<string, Promise<void>>();

/** Writes for the same key run one after another so an older save can never overwrite a newer one. */
function writeKey(key: string, lsFallbackKey: string, value: string): Promise<void> {
  const previous = writeQueues.get(key) ?? Promise.resolve();
  const next = previous.then(() => writeKeyNow(key, lsFallbackKey, value)).catch(() => {});
  writeQueues.set(key, next);
  return next;
}

async function writeKeyNow(key: string, lsFallbackKey: string, value: string): Promise<void> {
  const db = await getSQLiteDb();
  if (db) {
    try {
      await db.run(
        'INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?);',
        [key, value]
      );
    } catch {
      // Continue to fallback persistence
    }
  }

  const idb = await openIndexedDb();
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(lsFallbackKey, value);
    } catch {
      // Storage full or blocked; the other stores above still hold the data.
    }
  }
}

export async function loadSettings(): Promise<UserSettings> {
  const raw = await readKey('settings', LS_SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    delete parsed.geminiApiKey;
    const merged = { ...DEFAULT_SETTINGS, ...(parsed as Partial<UserSettings>) };
    if (!merged.geminiModel || merged.geminiModel === 'gemini-2.5-flash') {
      merged.geminiModel = DEFAULT_SETTINGS.geminiModel;
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const safeCopy = { ...settings } as Record<string, unknown>;
  delete safeCopy.geminiApiKey;
  await writeKey('settings', LS_SETTINGS_KEY, JSON.stringify(safeCopy));
}

export async function loadProgress(): Promise<UserProgressState> {
  const raw = await readKey('progress', LS_PROGRESS_KEY);
  if (!raw) return structuredClone(DEFAULT_PROGRESS);
  try {
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      skills: { ...DEFAULT_PROGRESS.skills, ...(parsed.skills ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export async function saveProgress(progress: UserProgressState): Promise<void> {
  await writeKey('progress', LS_PROGRESS_KEY, JSON.stringify(progress));
}

export async function resetAllProgress(): Promise<void> {
  await saveProgress(DEFAULT_PROGRESS);
}
