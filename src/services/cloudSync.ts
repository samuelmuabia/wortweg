import { mergeEvents } from '../engine/learningEvents';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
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

/** Remove undefined values (recursively) because Firestore refuses to store them. */
export function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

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
  errorCode?: string;
  signingInfo?: AndroidSigningInfo | null;
  messageBn: string;
  messageEn: string;
}

export const DEFAULT_DEBUG_PACKAGE_NAME = 'com.wortweg.app';
export const DEFAULT_DEBUG_SHA1 =
  '13:1B:18:55:5F:4B:67:21:EE:62:60:7E:2D:88:50:F9:10:34:2B:62';

export interface AndroidSigningInfo {
  packageName: string;
  sha1: string | null;
  sha256: string | null;
}

interface AppSigningPlugin {
  getSigningInfo(): Promise<AndroidSigningInfo>;
}

const AppSigning = registerPlugin<AppSigningPlugin>('AppSigning');

export async function getAndroidSigningInfo(): Promise<AndroidSigningInfo> {
  if (!Capacitor.isNativePlatform()) {
    return {
      packageName: DEFAULT_DEBUG_PACKAGE_NAME,
      sha1: null,
      sha256: null,
    };
  }
  try {
    const res = await AppSigning.getSigningInfo();
    return {
      packageName: res.packageName || DEFAULT_DEBUG_PACKAGE_NAME,
      sha1: res.sha1 || null,
      sha256: res.sha256 || null,
    };
  } catch {
    return {
      packageName: DEFAULT_DEBUG_PACKAGE_NAME,
      sha1: null,
      sha256: null,
    };
  }
}

export function diagnoseGoogleSignInError(
  rawMessage: string,
  signing?: AndroidSigningInfo | null
): { code: string; messageBn: string; messageEn: string } {
  const pkg = signing?.packageName || DEFAULT_DEBUG_PACKAGE_NAME;
  const sha1 = signing?.sha1 || DEFAULT_DEBUG_SHA1;

  if (/28444|28404|developer console|(?:\b|\[)10(?:\]|:)/i.test(rawMessage)) {
    return {
      code: 'android_sha1_mismatch',
      messageBn: `Firebase Console-এ Android অ্যাপ (${pkg}) এবং APK SHA-1 (${sha1}) যোগ করা নেই। Firebase Project Settings → Your apps → Android যোগ করুন অথবা নিচের নির্দেশনা দেখুন।`,
      messageEn: `Android app (${pkg}) and APK SHA-1 (${sha1}) are not registered in Firebase Console (Error 28444/10). Add them under Firebase Project Settings → Your apps.`,
    };
  }

  if (/\[16\]|account reauth failed/i.test(rawMessage)) {
    return {
      code: 'reauth_failed',
      messageBn:
        'গুগল অ্যাকাউন্ট রি-অথেনটিকেশন ব্যর্থ হয়েছে ([16])। Google Cloud → OAuth consent screen "External" আছে কিনা এবং আপনার Gmail "Test users"-এ আছে কিনা দেখুন।',
      messageEn:
        'Google account reauth failed ([16]). Verify your OAuth consent screen is External and your Gmail is listed under Test users if in Testing mode.',
    };
  }

  if (/NoCredentialException|No credentials available/i.test(rawMessage)) {
    return {
      code: 'no_credential',
      messageBn:
        'ফোনে সক্রিয় Google অ্যাকাউন্ট বা Credential পাওয়া যায়নি। ফোনের Settings → Google-এ অ্যাকাউন্ট যোগ করে এবং Google Play Services আপডেট করে আবার চেষ্টা করুন।',
      messageEn:
        'No Google credentials available on this device. Make sure a Google account is signed in under Android Settings and Google Play Services is updated.',
    };
  }

  if (/USER_CANCELLED|popup-closed-by-user|cancelled|canceled/i.test(rawMessage)) {
    return {
      code: 'cancelled',
      messageBn:
        'গুগল সাইন-ইন বাতিল হয়েছে। (অ্যাকাউন্ট বেছে নেওয়ার পরপরই বন্ধ হয়ে গেলে Firebase Console-এ SHA-1 যোগ করা আছে কিনা দেখুন।)',
      messageEn:
        'Google Sign-In was cancelled. (If it closed immediately after picking an account on Android, verify your SHA-1 fingerprint is added in Firebase Console.)',
    };
  }

  if (/operation-not-allowed/i.test(rawMessage)) {
    return {
      code: 'provider_disabled',
      messageBn:
        'Firebase Console → Authentication → Sign-in method-এ Google চালু করা নেই।',
      messageEn:
        'Google Sign-In is disabled in Firebase Console → Authentication → Sign-in method.',
    };
  }

  if (/unauthorized-domain/i.test(rawMessage)) {
    return {
      code: 'unauthorized_domain',
      messageBn:
        'এই ওয়েব ডোমেইনটি Firebase Console → Authentication → Settings → Authorized domains-এ যোগ করা নেই।',
      messageEn:
        'This web domain is not listed under Firebase Authentication → Settings → Authorized domains.',
    };
  }

  if (/permission-denied|Missing or insufficient permissions/i.test(rawMessage)) {
    return {
      code: 'firestore_permission',
      messageBn:
        'গুগল লগইন হয়েছে, কিন্তু Firestore ডাটাবেসের অনুমতি (Rules) ব্লক করেছে। Firebase → Firestore Database চালু করে নিচের Rules দিন।',
      messageEn:
        'Google sign-in succeeded, but Cloud Firestore blocked access (permission-denied). Enable Firestore Database and set the user Rules shown below.',
    };
  }

  if (/network-request-failed|timed out|timeout|offline|failed to fetch/i.test(rawMessage)) {
    return {
      code: 'network',
      messageBn:
        'নেটওয়ার্ক সমস্যার কারণে গুগল সাইন-ইন সম্পন্ন হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      messageEn:
        'Network error or timeout during Google Sign-In. Check your internet connection and retry.',
    };
  }

  return {
    code: 'unknown',
    messageBn: `লগইন বা সিঙ্ক ব্যর্থ হয়েছে: ${rawMessage}`,
    messageEn: `Sign-in or sync failed: ${rawMessage}`,
  };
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
/** JSON with sorted keys, so two states with the same content always compare equal. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v
  );
}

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
      // The newer entry wins completely, so a mistake resolved earlier but missed again later stays open.
      const newer = r.updatedAt > l.updatedAt ? r : l;
      mistakes[mid] = {
        ...newer,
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
  const mockExams = [...examMap.values()]
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, 20);

  const lastActiveDate =
    [local.lastActiveDate, remote.lastActiveDate ?? null]
      .filter((d): d is string => Boolean(d))
      .sort()
      .pop() ?? null;

  // Use the streak that belongs to the most recently active device, not the biggest number.
  const localLast = local.lastActiveDate ?? '';
  const remoteLast = remote.lastActiveDate ?? '';
  const mergedStreak =
    localLast === remoteLast
      ? Math.max(local.streakDays ?? 0, remote.streakDays ?? 0)
      : localLast > remoteLast
        ? (local.streakDays ?? 0)
        : (remote.streakDays ?? 0);

  return {
    xp: Math.max(local.xp ?? 0, remote.xp ?? 0),
    streakDays: mergedStreak,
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
    events: mergeEvents(local.events, remote.events),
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
    void getRedirectResult(auth).catch(() => {});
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
      errorCode: 'missing_config',
      messageBn:
        'প্রথমে সেটিংসে আপনার Firebase ওয়েব কনফিগ (apiKey, projectId ইত্যাদি) দিন অথবা নিচ থেকে JSON ব্যাকআপ ব্যবহার করুন।',
      messageEn:
        'Add your Firebase web config (apiKey, projectId, appId) above first, or use the JSON file backup below.',
    };
  }

  const signingInfo = Capacitor.isNativePlatform() ? await getAndroidSigningInfo() : null;
  let signedInUser: User | null = null;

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
            errorCode: 'missing_web_client_id',
            signingInfo,
            messageBn:
              'অ্যান্ড্রয়েডে Google Sign-In চালাতে Google Web Client ID দিন (Firebase Console → Authentication → Sign-in method → Google)।',
            messageEn:
              'Enter your Google Web Client ID for Android native sign-in (from Firebase Console → Google Sign-In).',
          };
        }

        await SocialLogin.initialize({
          google: {
            webClientId,
            mode: 'online',
            skipAuthOnlyAuthorizationAfterSignIn: true,
          },
        });

        let loginRes;
        try {
          loginRes = await SocialLogin.login({
            provider: 'google',
            options: {
              style: 'bottom',
              filterByAuthorizedAccounts: false,
              autoSelectEnabled: false,
            },
          });
        } catch (firstErr) {
          const msg = firstErr instanceof Error ? firstErr.message : String(firstErr ?? '');
          if (
            /USER_CANCELLED|cancelled|canceled|28444|28404|developer console|(?:\b|\[)10(?:\]|:)/i.test(
              msg
            )
          ) {
            throw firstErr;
          }
          loginRes = await SocialLogin.login({
            provider: 'google',
            options: { style: 'standard' },
          });
        }

        const idToken =
          loginRes.result.responseType === 'online' ? loginRes.result.idToken : null;
        if (!idToken) {
          return {
            ok: false,
            errorCode: 'missing_id_token',
            signingInfo,
            messageBn: 'Google থেকে লগইন টোকেন পাওয়া যায়নি।',
            messageEn: 'Could not retrieve Google ID token.',
          };
        }
        const cred = GoogleAuthProvider.credential(idToken);
        const res = await signInWithCredential(auth, cred);
        user = res.user;
      } else {
        const provider = new GoogleAuthProvider();
        try {
          const res = await signInWithPopup(auth, provider);
          user = res.user;
        } catch (popupErr) {
          const code =
            typeof popupErr === 'object' && popupErr && 'code' in popupErr
              ? String((popupErr as { code?: unknown }).code ?? '')
              : '';
          if (
            code === 'auth/popup-blocked' ||
            code === 'auth/operation-not-supported-in-this-environment'
          ) {
            await signInWithRedirect(auth, provider);
            return {
              ok: true,
              messageBn: 'Google লগইন পেজে নিয়ে যাওয়া হচ্ছে...',
              messageEn: 'Redirecting to Google Sign-In...',
            };
          }
          throw popupErr;
        }
      }
    }

    signedInUser = user;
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
      // Firestore rejects `undefined` anywhere in the document, so drop those keys.
      progress: stripUndefined(mergedProgress),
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
    const rawMsg = err instanceof Error ? err.message : String(err ?? 'Google Sign-In failed');
    const diag = diagnoseGoogleSignInError(rawMsg, signingInfo);
    return {
      ok: false,
      user: signedInUser ? toSummary(signedInUser) : undefined,
      errorCode: diag.code,
      signingInfo,
      messageBn: diag.messageBn,
      messageEn: diag.messageEn,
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
