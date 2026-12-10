import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import type { MockExamAttemptResult } from '../types/exams';
import type {
  DailyActivity,
  MistakeEntry,
  SRSCardProgress,
  UnitProgress,
  UserProgressState,
  UserSettings,
} from '../types/progress';

import cloudPublic from '../config/cloud.public.json';

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export interface CloudUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoUrl: string | null;
}

export interface CloudSyncOutcome {
  ok: boolean;
  user?: CloudUserSummary | null;
  mergedProgress?: UserProgressState;
  syncedAt?: number;
  messageBn: string;
  messageEn: string;
}

function getEnvFirebaseConfig(): FirebaseRuntimeConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;
  if (apiKey && authDomain && projectId && appId) {
    return { apiKey, authDomain, projectId, appId };
  }
  return null;
}

export function resolveFirebaseConfig(settings: UserSettings): FirebaseRuntimeConfig | null {
  const raw = settings.firebaseConfigJson?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<FirebaseRuntimeConfig>;
      if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
        return {
          apiKey: parsed.apiKey,
          authDomain: parsed.authDomain,
          projectId: parsed.projectId,
          appId: parsed.appId,
          storageBucket: parsed.storageBucket,
          messagingSenderId: parsed.messagingSenderId,
        };
      }
    } catch {
      return null;
    }
  }
  return getBuiltInFirebaseConfig();
}

function getPublicFirebaseConfig(): FirebaseRuntimeConfig | null {
  const f = (cloudPublic as { firebase?: Partial<FirebaseRuntimeConfig> | null }).firebase;
  if (f && f.apiKey && f.authDomain && f.projectId && f.appId) {
    return {
      apiKey: f.apiKey,
      authDomain: f.authDomain,
      projectId: f.projectId,
      appId: f.appId,
      storageBucket: f.storageBucket,
      messagingSenderId: f.messagingSenderId,
    };
  }
  return null;
}

function getBuiltInFirebaseConfig(): FirebaseRuntimeConfig | null {
  return getEnvFirebaseConfig() ?? getPublicFirebaseConfig();
}

function getBuiltInGoogleClientId(): string {
  return (
    ((import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined)?.trim() ?? '') ||
    ((cloudPublic as { googleWebClientId?: string }).googleWebClientId?.trim() ?? '')
  );
}

/** True when the app was built with Firebase + Google client config, so users need no manual setup. */
export function hasBuiltInCloudConfig(): boolean {
  return Boolean(getBuiltInFirebaseConfig() && getBuiltInGoogleClientId());
}

export function resolveGoogleWebClientId(settings: UserSettings): string {
  return (
    settings.googleWebClientId?.trim() || getBuiltInGoogleClientId()
  );
}

function getOrCreateFirebaseApp(cfg: FirebaseRuntimeConfig): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(cfg);
}

function toSummary(user: User): CloudUserSummary {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoUrl: user.photoURL,
  };
}

/**
 * Deterministic offline/online progress merge so neither device loses XP, stars, SRS reviews, or mock exams.
 */
export function mergeProgressStates(
  local: UserProgressState,
  remote: Partial<UserProgressState>
): UserProgressState {
  const seenGrammarTerms = Array.from(
    new Set([...(local.seenGrammarTerms ?? []), ...(remote.seenGrammarTerms ?? [])])
  );

  const units: Record<string, UnitProgress> = { ...(local.units ?? {}) };
  for (const [uid, r] of Object.entries(remote.units ?? {})) {
    const l = units[uid];
    if (!l) {
      units[uid] = r;
    } else {
      const stars = Math.max(l.stars, r.stars) as 0 | 1 | 2 | 3;
      units[uid] = {
        ...l,
        wordsCompleted: l.wordsCompleted || r.wordsCompleted,
        dialogueCompleted: l.dialogueCompleted || r.dialogueCompleted,
        grammarCompleted: l.grammarCompleted || r.grammarCompleted,
        exercisesScore: Math.max(l.exercisesScore, r.exercisesScore),
        testScore: Math.max(l.testScore, r.testScore),
        stars,
        completedAt: l.completedAt ?? r.completedAt,
      };
    }
  }

  const srsCards: Record<string, SRSCardProgress> = { ...(local.srsCards ?? {}) };
  for (const [wid, r] of Object.entries(remote.srsCards ?? {})) {
    const l = srsCards[wid];
    if (!l || r.lastReviewedAt > l.lastReviewedAt) {
      srsCards[wid] = r;
    }
  }

  const mistakes: Record<string, MistakeEntry> = { ...(local.mistakes ?? {}) };
  for (const [mid, r] of Object.entries(remote.mistakes ?? {})) {
    const l = mistakes[mid];
    if (!l) {
      mistakes[mid] = r;
    } else {
      mistakes[mid] = {
        ...(r.updatedAt > l.updatedAt ? r : l),
        resolved: l.resolved || r.resolved,
        wrongCount: Math.max(l.wrongCount, r.wrongCount),
      };
    }
  }

  const dailyLogs: Record<string, DailyActivity> = { ...(local.dailyLogs ?? {}) };
  for (const [dKey, r] of Object.entries(remote.dailyLogs ?? {})) {
    const l = dailyLogs[dKey];
    if (!l) {
      dailyLogs[dKey] = r;
    } else {
      dailyLogs[dKey] = {
        dateKey: dKey,
        minutesStudied: Math.max(l.minutesStudied, r.minutesStudied),
        xpEarned: Math.max(l.xpEarned, r.xpEarned),
        wordsReviewed: Math.max(l.wordsReviewed, r.wordsReviewed),
        exercisesDone: Math.max(l.exercisesDone, r.exercisesDone),
      };
    }
  }

  const examMap = new Map<string, MockExamAttemptResult>();
  for (const m of [...(local.mockExams ?? []), ...(remote.mockExams ?? [])]) {
    examMap.set(m.id, m);
  }
  const mockExams = [...examMap.values()].sort((a, b) => b.completedAt - a.completedAt);

  const lastActiveDate =
    [local.lastActiveDate, remote.lastActiveDate ?? null]
      .filter((d): d is string => Boolean(d))
      .sort()
      .pop() ?? null;

  return {
    xp: Math.max(local.xp ?? 0, remote.xp ?? 0),
    streakDays: Math.max(local.streakDays ?? 0, remote.streakDays ?? 0),
    lastActiveDate,
    seenGrammarTerms,
    units,
    srsCards,
    mistakes,
    dailyLogs,
    skills: {
      hoeren: Math.max(local.skills?.hoeren ?? 0, remote.skills?.hoeren ?? 0),
      lesen: Math.max(local.skills?.lesen ?? 0, remote.skills?.lesen ?? 0),
      sprechen: Math.max(local.skills?.sprechen ?? 0, remote.skills?.sprechen ?? 0),
      schreiben: Math.max(local.skills?.schreiben ?? 0, remote.skills?.schreiben ?? 0),
    },
    mockExams,
  };
}

export function getCurrentGoogleUser(settings: UserSettings): CloudUserSummary | null {
  const cfg = resolveFirebaseConfig(settings);
  if (!cfg) return null;
  try {
    const app = getOrCreateFirebaseApp(cfg);
    const auth = getAuth(app);
    return auth.currentUser ? toSummary(auth.currentUser) : null;
  } catch {
    return null;
  }
}

export function subscribeGoogleAuth(
  settings: UserSettings,
  onChange: (user: CloudUserSummary | null) => void
): () => void {
  const cfg = resolveFirebaseConfig(settings);
  if (!cfg) {
    onChange(null);
    return () => {};
  }
  try {
    const app = getOrCreateFirebaseApp(cfg);
    const auth = getAuth(app);
    return onAuthStateChanged(auth, (u) => {
      onChange(u ? toSummary(u) : null);
    });
  } catch {
    onChange(null);
    return () => {};
  }
}

export async function signInWithGoogleAndSync(
  settings: UserSettings,
  localProgress: UserProgressState
): Promise<CloudSyncOutcome> {
  const cfg = resolveFirebaseConfig(settings);
  if (!cfg) {
    return {
      ok: false,
      messageBn:
        'প্রথমে সেটিংসে আপনার Firebase ওয়েব কনফিগ (apiKey, projectId ইত্যাদি) দিন অথবা নিচ থেকে JSON ব্যাকআপ ব্যবহার করুন।',
      messageEn:
        'Add your Firebase web config (apiKey, projectId, appId) above first, or use the JSON file backup below.',
    };
  }

  try {
    const app = getOrCreateFirebaseApp(cfg);
    const auth = getAuth(app);
    let user = auth.currentUser;

    if (!user) {
      if (Capacitor.isNativePlatform()) {
        const webClientId = resolveGoogleWebClientId(settings);
        if (!webClientId) {
          return {
            ok: false,
            messageBn:
              'অ্যান্ড্রয়েডে Google Sign-In চালাতে Google Web Client ID দিন (Firebase Console → Authentication → Sign-in method → Google)।',
            messageEn:
              'Enter your Google Web Client ID for Android native sign-in (from Firebase Console → Google Sign-In).',
          };
        }
        await SocialLogin.initialize({ google: { webClientId } });
        const loginRes = await SocialLogin.login({ provider: 'google', options: {} });
        const idToken =
          loginRes.result.responseType === 'online' ? loginRes.result.idToken : null;
        if (!idToken) {
          return {
            ok: false,
            messageBn: 'Google থেকে লগইন টোকেন পাওয়া যায়নি।',
            messageEn: 'Could not retrieve Google ID token.',
          };
        }
        const cred = GoogleAuthProvider.credential(idToken);
        const res = await signInWithCredential(auth, cred);
        user = res.user;
      } else {
        const res = await signInWithPopup(auth, new GoogleAuthProvider());
        user = res.user;
      }
    }

    const db = getFirestore(app);
    const ref = doc(db, 'users', user.uid, 'wortweg', 'progress');
    const snap = await getDoc(ref);
    const syncedAt = Date.now();

    let mergedProgress = localProgress;
    if (snap.exists()) {
      const data = snap.data() as { progress?: Partial<UserProgressState> };
      if (data.progress) {
        mergedProgress = mergeProgressStates(localProgress, data.progress);
      }
    }

    await setDoc(ref, {
      progress: mergedProgress,
      updatedAt: syncedAt,
      appVersion: '1.0.0',
    });

    return {
      ok: true,
      user: toSummary(user),
      mergedProgress,
      syncedAt,
      messageBn: `${user.email ?? 'Google'} অ্যাকাউন্টে আপনার অগ্রগতি সফলভাবে সংরক্ষিত ও সিঙ্ক হয়েছে!`,
      messageEn: `Synced & saved progress to ${user.email ?? 'Google'}!`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Google Sign-In failed';
    return {
      ok: false,
      messageBn: `লগইন বা সিঙ্ক ব্যর্থ হয়েছে: ${msg}`,
      messageEn: `Sign-in or sync failed: ${msg}`,
    };
  }
}

export async function syncProgressToCloud(
  settings: UserSettings,
  localProgress: UserProgressState
): Promise<CloudSyncOutcome> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      messageBn: 'আপনি এখন অফলাইনে আছেন। ইন্টারনেট সংযোগ এলে সিঙ্ক করুন।',
      messageEn: 'You are currently offline. Sync again when back online.',
    };
  }
  return signInWithGoogleAndSync(settings, localProgress);
}

export async function signOutGoogleAccount(settings: UserSettings): Promise<void> {
  const cfg = resolveFirebaseConfig(settings);
  if (cfg) {
    try {
      const app = getOrCreateFirebaseApp(cfg);
      await firebaseSignOut(getAuth(app));
    } catch {
      // ignore
    }
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await SocialLogin.logout({ provider: 'google' });
    } catch {
      // ignore
    }
  }
}

export function serializeBackupEnvelope(
  progress: UserProgressState,
  startLevel: UserSettings['startLevel']
): string {
  return JSON.stringify(
    {
      wortwegBackupVersion: 1,
      exportedAt: Date.now(),
      startLevel,
      progress,
    },
    null,
    2
  );
}

export function parseAndMergeBackup(
  rawJson: string,
  currentProgress: UserProgressState
): UserProgressState {
  const parsed = JSON.parse(rawJson) as { progress?: Partial<UserProgressState> };
  const incoming = parsed.progress ?? (parsed as Partial<UserProgressState>);
  if (!incoming || typeof incoming !== 'object') {
    throw new Error('Invalid Wortweg backup JSON');
  }
  return mergeProgressStates(currentProgress, incoming);
}
