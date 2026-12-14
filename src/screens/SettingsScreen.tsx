import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Cloud,
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Moon,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { FontScale, UserProgressState, UserSettings } from '../types/progress';
import { testAICredentials, type AICredentials } from '../ai';
import { DEFAULT_GEMINI_MODEL, normalizeModelName } from '../ai/keyStore';
import {
  DEFAULT_DEBUG_PACKAGE_NAME,
  DEFAULT_DEBUG_SHA1,
  getAndroidSigningInfo,
  getCurrentGoogleUser,
  parseAndMergeBackup,
  hasBuiltInCloudConfig,
  resolveFirebaseConfig,
  serializeBackupEnvelope,
  signInWithGoogleAndSync,
  signOutGoogleAccount,
  subscribeGoogleAuth,
  syncProgressToCloud,
  type AndroidSigningInfo,
  type CloudUserSummary,
} from '../services/cloudSync';
import { syncDailyReminder } from '../services/notifications';
import { t } from '../i18n/labels';

interface SettingsScreenProps {
  settings: UserSettings;
  aiCredentials: AICredentials;
  progress: UserProgressState;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onUpdateAICredentials: (patch: Partial<AICredentials>) => Promise<void>;
  onRemoveAIKey: () => Promise<void>;
  onMergeProgress: (merged: UserProgressState) => void;
  onRetakePlacement: () => void;
  onResetProgress: () => void;
}

export function SettingsScreen({
  settings,
  aiCredentials,
  progress,
  onUpdateSettings,
  onUpdateAICredentials,
  onRemoveAIKey,
  onMergeProgress,
  onRetakePlacement,
  onResetProgress,
}: SettingsScreenProps) {
  const lang = settings.language;
  const [confirmReset, setConfirmReset] = useState(false);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);

  const [showApiKey, setShowApiKey] = useState(false);
  const [modelDraft, setModelDraft] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestStatus, setKeyTestStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const modelInputValue = modelDraft ?? aiCredentials.model;

  const [cloudUser, setCloudUser] = useState<CloudUserSummary | null>(() =>
    getCurrentGoogleUser(settings)
  );
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<{
    ok: boolean;
    msg: string;
    code?: string;
  } | null>(null);
  const [showCloudSetup, setShowCloudSetup] = useState(false);
  const [showShaDiagnostics, setShowShaDiagnostics] = useState(false);
  const [signingInfo, setSigningInfo] = useState<AndroidSigningInfo | null>(null);
  const [copiedSha1, setCopiedSha1] = useState(false);

  const hasFirebaseConfig = Boolean(resolveFirebaseConfig(settings));
  const builtInCloud = hasBuiltInCloudConfig();

  useEffect(() => {
    const unsub = subscribeGoogleAuth(settings, (user) => {
      setCloudUser(user);
    });
    return () => unsub();
  }, [settings]);

  useEffect(() => {
    void getAndroidSigningInfo().then(setSigningInfo);
  }, []);

  const handleToggleReminder = async (enabled: boolean, time: string) => {
    onUpdateSettings({ reminderEnabled: enabled, reminderTime: time });
    const res = await syncDailyReminder(enabled, time, lang);
    setReminderStatus(res.message);
  };

  const handleGoogleSignIn = async () => {
    setCloudBusy(true);
    setCloudStatus(null);
    const res = await signInWithGoogleAndSync(settings, progress);
    setCloudBusy(false);
    if (res.signingInfo) {
      setSigningInfo(res.signingInfo);
    }
    if (res.user) {
      setCloudUser(res.user);
    }
    if (res.ok && res.mergedProgress) {
      onMergeProgress(res.mergedProgress);
      onUpdateSettings({ lastSyncedAt: res.syncedAt ?? Date.now() });
    } else if (!hasFirebaseConfig) {
      setShowCloudSetup(true);
    }
    if (!res.ok && (res.errorCode === 'android_sha1_mismatch' || res.errorCode === 'firestore_permission')) {
      setShowShaDiagnostics(true);
    }
    setCloudStatus({
      ok: res.ok,
      msg: t(lang, res.messageBn, res.messageEn),
      code: res.errorCode,
    });
  };

  const handleSyncNow = async () => {
    setCloudBusy(true);
    setCloudStatus(null);
    const res = await syncProgressToCloud(settings, progress);
    setCloudBusy(false);
    if (res.user) {
      setCloudUser(res.user);
    }
    if (res.ok && res.mergedProgress) {
      onMergeProgress(res.mergedProgress);
      onUpdateSettings({ lastSyncedAt: res.syncedAt ?? Date.now() });
    }
    if (!res.ok && res.errorCode === 'firestore_permission') {
      setShowShaDiagnostics(true);
    }
    setCloudStatus({
      ok: res.ok,
      msg: t(lang, res.messageBn, res.messageEn),
      code: res.errorCode,
    });
  };

  const handleSignOut = async () => {
    await signOutGoogleAccount(settings);
    setCloudUser(null);
    setCloudStatus({
      ok: true,
      msg: t(lang, 'গুগল অ্যাকাউন্ট থেকে লগআউট হয়েছে।', 'Signed out of Google account.'),
    });
  };

  const handleDownloadBackup = () => {
    const json = serializeBackupEnvelope(progress, settings.startLevel);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wortweg-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setCloudStatus({
      ok: true,
      msg: t(lang, 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে।', 'Backup JSON file downloaded.'),
    });
  };

  const handleImportBackup = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const merged = parseAndMergeBackup(text, progress);
      onMergeProgress(merged);
      setCloudStatus({
        ok: true,
        msg: t(
          lang,
          'ব্যাকআপ থেকে অগ্রগতি সফলভাবে রিস্টোর হয়েছে!',
          'Progress restored & merged from backup file!'
        ),
      });
    } catch {
      setCloudStatus({
        ok: false,
        msg: t(lang, 'ফাইলটি সঠিক Wortweg ব্যাকআপ নয়।', 'Invalid Wortweg backup file.'),
      });
    }
  };

  return (
    <div className="stack-md">
      <h2 style={{ margin: 0 }}>{t(lang, 'সেটিংস (Settings)', 'Settings')}</h2>

      {/* Display, Language, Font, Speed */}
      <div className="card stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <strong>{t(lang, 'অ্যাপের ব্যাখ্যার ভাষা', 'Explanation Language')}</strong>
            <div className="muted" style={{ fontSize: '0.86rem' }}>
              {t(lang, 'সহজ বাংলা অথবা ইংরেজি বেছে নিন', 'Switch between Simple Bengali and English')}
            </div>
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className={`pill-btn ${settings.language === 'bn' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ language: 'bn' })}
            >
              বাংলা
            </button>
            <button
              type="button"
              className={`pill-btn ${settings.language === 'en' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ language: 'en' })}
            >
              English
            </button>
          </div>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <strong>{t(lang, 'থিম (আলো / অন্ধকার)', 'Theme (Light / Dark)')}</strong>
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className={`pill-btn ${settings.theme === 'light' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ theme: 'light' })}
            >
              <Sun size={15} />
              {t(lang, 'হালকা', 'Light')}
            </button>
            <button
              type="button"
              className={`pill-btn ${settings.theme === 'dark' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ theme: 'dark' })}
            >
              <Moon size={15} />
              {t(lang, 'ডার্ক', 'Dark')}
            </button>
          </div>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <strong>{t(lang, 'লেখার আকার (Font Size)', 'Font Size')}</strong>
            <div className="muted" style={{ fontSize: '0.86rem' }}>
              {t(lang, 'বাংলা ও জার্মান পড়ার সুবিধার জন্য', 'For comfortable Bengali & German reading')}
            </div>
          </div>
          <div className="row-wrap">
            {(
              [
                ['normal', t(lang, 'সাধারণ', 'Normal')],
                ['large', t(lang, 'বড়', 'Large')],
                ['xlarge', t(lang, 'অনেক বড়', 'XL')],
              ] as Array<[FontScale, string]>
            ).map(([scale, label]) => (
              <button
                key={scale}
                type="button"
                className={`pill-btn ${settings.fontScale === scale ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ fontScale: scale })}
              >
                <Type size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <strong>{t(lang, 'জার্মান অডিওর গতি', 'Default Audio Speed')}</strong>
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className={`pill-btn ${settings.ttsSpeed === 'normal' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ttsSpeed: 'normal' })}
            >
              1.0x ({t(lang, 'স্বাভাবিক', 'Normal')})
            </button>
            <button
              type="button"
              className={`pill-btn ${settings.ttsSpeed === 'slow' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ ttsSpeed: 'slow' })}
            >
              0.7x ({t(lang, 'ধীরে', 'Slow')})
            </button>
          </div>
        </div>
      </div>

      {/* Daily Study Reminder Notification */}
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <Bell size={18} color="var(--primary)" />
            <div>
              <strong>{t(lang, 'দৈনিক পড়ার রিমাইন্ডার নোটিফিকেশন', 'Daily Study Reminder')}</strong>
              <div className="muted" style={{ fontSize: '0.84rem' }}>
                {t(
                  lang,
                  'প্রতিদিন ১৫–২০ মিনিট মনে করিয়ে দেওয়ার জন্য সময় নির্ধারণ করুন।',
                  'Set a daily notification for your 15–20 min study routine.'
                )}
              </div>
            </div>
          </div>

          <div className="row-wrap">
            <input
              type="time"
              value={settings.reminderTime}
              onChange={(e) => void handleToggleReminder(settings.reminderEnabled, e.target.value)}
              aria-label="Reminder time"
              style={{
                padding: '0.4rem 0.6rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface-alt)',
                color: 'var(--text)',
              }}
            />
            <button
              type="button"
              className={`pill-btn ${settings.reminderEnabled ? 'active' : ''}`}
              onClick={() =>
                void handleToggleReminder(!settings.reminderEnabled, settings.reminderTime)
              }
            >
              {settings.reminderEnabled
                ? t(lang, 'চালু আছে', 'Enabled')
                : t(lang, 'চালু করুন', 'Enable')}
            </button>
          </div>
        </div>
        {reminderStatus && (
          <div className="muted" style={{ fontSize: '0.84rem' }}>
            {reminderStatus}
          </div>
        )}
      </div>

      {/* Google Sign-In & Cloud Save + JSON Portable Backup */}
      <div className="card stack-sm" style={{ borderColor: 'var(--primary)' }}>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <Cloud size={19} color="var(--primary)" />
            <strong>
              {t(
                lang,
                'গুগল সাইন-ইন ও ক্লাউড অগ্রগতি সেভ',
                'Google Sign-In & Cloud Progress Save'
              )}
            </strong>
          </div>
          {!builtInCloud && (
            <button
              type="button"
              className="pill-btn"
              onClick={() => setShowCloudSetup((s) => !s)}
            >
              <Settings2 size={14} />
              {t(lang, 'কনফিগ', 'Setup')}
            </button>
          )}
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          {t(
            lang,
            'আপনার সব পড়া, XP, স্ট্রিক ও মক পরীক্ষার স্কোর ফোনে অফলাইনে সংরক্ষিত থাকে। অন্য ফোনে নিতে গুগল অ্যাকাউন্টে সিঙ্ক করুন বা ফাইল ব্যাকআপ নিন।',
            'Progress always saves offline locally. Sign in with Google to sync across devices, or use portable JSON backups anytime.'
          )}
        </p>

        {cloudUser ? (
          <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
            <div>
              <strong>{cloudUser.displayName ?? 'Google User'}</strong>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {cloudUser.email}
                {settings.lastSyncedAt
                  ? ` • ${t(lang, 'শেষ সিঙ্ক:', 'Last synced:')} ${new Date(
                      settings.lastSyncedAt
                    ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : ''}
              </div>
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="btn-primary"
                disabled={cloudBusy}
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                onClick={() => void handleSyncNow()}
              >
                <CloudUpload size={15} />
                {cloudBusy ? t(lang, 'সিঙ্ক হচ্ছে...', 'Syncing...') : t(lang, 'এখনই সিঙ্ক করুন', 'Sync Now')}
              </button>
              <button type="button" className="pill-btn" onClick={() => void handleSignOut()}>
                <LogOut size={14} />
                {t(lang, 'লগআউট', 'Sign Out')}
              </button>
            </div>
          </div>
        ) : (
          <div className="row-wrap">
            <button
              type="button"
              className="btn-primary"
              disabled={cloudBusy}
              onClick={() => void handleGoogleSignIn()}
            >
              <CloudUpload size={16} />
              {cloudBusy
                ? t(lang, 'গুগল লগইন হচ্ছে...', 'Signing in...')
                : t(lang, 'Google দিয়ে সাইন-ইন ও সেভ করুন', 'Sign in with Google to Save Progress')}
            </button>
          </div>
        )}

        {/* Offline / Portable JSON Backup */}
        <div className="row-wrap">
          <button type="button" className="btn-secondary" onClick={handleDownloadBackup}>
            <Download size={15} />
            {t(lang, 'অফলাইন ব্যাকআপ ডাউনলোড (.json)', 'Export Backup (.json)')}
          </button>

          <label className="btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Upload size={15} />
            <span>{t(lang, 'ব্যাকআপ ইমপোর্ট করুন', 'Restore Backup')}</span>
            <input
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => void handleImportBackup(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {showCloudSetup && !builtInCloud && (
          <div className="dialogue-bubble stack-sm">
            <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', lineHeight: 1.6 }}>
              <li>{t(lang, 'console.firebase.google.com এ একটা প্রজেক্ট খুলুন (ফ্রি)।', 'Create a free project at console.firebase.google.com.')}</li>
              <li>{t(lang, 'Authentication → Sign-in method → Google চালু করুন।', 'Authentication → Sign-in method → enable Google.')}</li>
              <li>{t(lang, 'Project settings থেকে Web app যোগ করে config কপি করুন এবং নিচের ঘরে বসান।', 'Add a Web app in Project settings, copy its config and paste it below.')}</li>
              <li>{t(lang, 'Google Web Client ID নিচের দ্বিতীয় ঘরে বসান।', 'Paste the Google Web Client ID in the second box.')}</li>
              <li>{t(lang, 'একবারই করতে হবে। চাইলে README অনুযায়ী repo-তে বসিয়ে দিলে আর কখনো লাগবে না।', 'Do this once. Put it in the repo as the README explains and you never need it again.')}</li>
            </ol>
            <strong style={{ fontSize: '0.86rem' }}>
              {t(
                lang,
                'ঐচ্ছিক Firebase ও Google Client কনফিগ (শুধু আপনার ডিভাইসে থাকে):',
                'Optional Firebase Web Config & Google Client ID (stored locally):'
              )}
            </strong>
            <textarea
              rows={4}
              value={settings.firebaseConfigJson ?? ''}
              onChange={(e) => onUpdateSettings({ firebaseConfigJson: e.target.value })}
              placeholder='{"apiKey":"...","authDomain":"...firebaseapp.com","projectId":"...","appId":"..."}'
              style={{
                width: '100%',
                padding: '0.55rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                fontFamily: 'monospace',
                fontSize: '0.8rem',
              }}
            />
            <input
              type="text"
              value={settings.googleWebClientId ?? ''}
              onChange={(e) => onUpdateSettings({ googleWebClientId: e.target.value.trim() })}
              placeholder="Android Web Client ID: xxxx.apps.googleusercontent.com"
              style={{
                width: '100%',
                padding: '0.5rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                fontSize: '0.84rem',
              }}
            />
          </div>
        )}

        {cloudStatus && (
          <div
            style={{
              fontSize: '0.86rem',
              padding: '0.65rem 0.8rem',
              borderRadius: '10px',
              border: `1px solid ${cloudStatus.ok ? 'var(--primary)' : 'var(--danger)'}`,
              background: cloudStatus.ok ? 'var(--surface-alt)' : 'var(--bg-soft)',
              color: cloudStatus.ok ? 'var(--primary)' : 'var(--danger)',
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            {cloudStatus.msg}
          </div>
        )}

        <div>
          <button
            type="button"
            className="pill-btn"
            style={{ fontSize: '0.8rem' }}
            onClick={() => setShowShaDiagnostics((v) => !v)}
          >
            <Settings2 size={13} />
            {showShaDiagnostics
              ? t(lang, 'Android SHA-1 / Firebase তথ্য লুকান', 'Hide Android SHA-1 / Firebase Info')
              : t(lang, 'Android SHA-1 ও Firebase সেটআপ সাহায্য', 'Android SHA-1 & Firebase Setup Help')}
          </button>
        </div>

        {showShaDiagnostics && (
          <div className="dialogue-bubble stack-sm" style={{ fontSize: '0.82rem', lineHeight: 1.55 }}>
            <div>
              <strong>Package ID:</strong> <code>{signingInfo?.packageName ?? DEFAULT_DEBUG_PACKAGE_NAME}</code>
            </div>
            <div className="row-wrap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ wordBreak: 'break-all' }}>
                <strong>SHA-1:</strong>{' '}
                <code>{signingInfo?.sha1 ?? DEFAULT_DEBUG_SHA1}</code>
              </div>
              <button
                type="button"
                className="pill-btn"
                onClick={() => {
                  const val = signingInfo?.sha1 ?? DEFAULT_DEBUG_SHA1;
                  void navigator.clipboard?.writeText(val);
                  setCopiedSha1(true);
                  setTimeout(() => setCopiedSha1(false), 2000);
                }}
              >
                {copiedSha1 ? t(lang, 'কপি হয়েছে', 'Copied') : t(lang, 'SHA-1 কপি করুন', 'Copy SHA-1')}
              </button>
            </div>
            <ol style={{ margin: 0, paddingLeft: '1.2rem' }}>
              <li>
                {t(
                  lang,
                  'Firebase Console → Project Settings → Your apps-এ Android অ্যাপ (com.wortweg.app) এবং উপরের SHA-1 যোগ করুন।',
                  'In Firebase Console → Project Settings → Your apps, add Android app (com.wortweg.app) and paste the SHA-1 above.'
                )}
              </li>
              <li>
                {t(
                  lang,
                  'Authentication → Sign-in method → Google চালু রাখুন।',
                  'Ensure Authentication → Sign-in method → Google is enabled.'
                )}
              </li>
              <li>
                {t(
                  lang,
                  'Firestore Database চালু করে শুধু লগইন করা ইউজারের জন্য read/write অনুমতি (users/{userId}/wortweg/{doc}) দিন।',
                  'Ensure Cloud Firestore is created with rules allowing authenticated users to read/write users/{userId}/wortweg/{doc}.'
                )}
              </li>
            </ol>
          </div>
        )}
      </div>

      {/* Gemini API Key (Isolated Secure Local Storage) */}
      <div className="card stack-sm" style={{ borderColor: aiCredentials.apiKey ? 'var(--primary)' : 'var(--border)' }}>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <KeyRound size={18} color="var(--primary)" />
            <strong>
              {t(
                lang,
                'ঐচ্ছিক: Gemini API Key (AI মোড ও লেখার ফিডব্যাক)',
                'Optional: Gemini API Key (for AI Mode & Writing Feedback)'
              )}
            </strong>
          </div>
          {aiCredentials.apiKey && (
            <span className="article-badge article-das">
              {t(lang, 'সংরক্ষিত', 'Saved')}
            </span>
          )}
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          {t(
            lang,
            'এই কীটি শুধুমাত্র আপনার ডিভাইসে নিরাপদ লোকাল স্টোরেজে থাকে — ব্যাকআপ বা ক্লাউড সিঙ্কে যায় না। Google AI Studio Key তৈরি করলে Application restriction "None" রাখুন। কী ছাড়াও সব অফলাইন পাঠ সম্পূর্ণ চালু থাকে।',
            'Stored strictly locally on this device (never exported in backups or cloud sync). Keep API key application restrictions set to "None" in Google AI Studio. All built-in offline lessons work without it.'
          )}
        </p>

        <div className="row-wrap">
          <input
            type={showApiKey ? 'text' : 'password'}
            value={aiCredentials.apiKey}
            onChange={(e) => {
              setKeyTestStatus(null);
              void onUpdateAICredentials({ apiKey: e.target.value.trim() });
            }}
            placeholder="AIza..."
            aria-label="Gemini API Key"
            autoComplete="off"
            style={{
              flex: '1 1 210px',
              padding: '0.6rem 0.75rem',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--surface-alt)',
              color: 'var(--text)',
            }}
          />
          <button
            type="button"
            className="pill-btn"
            onClick={() => setShowApiKey((v) => !v)}
            aria-label={showApiKey ? 'Hide key' : 'Show key'}
          >
            {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
            {showApiKey ? t(lang, 'লুকান', 'Hide') : t(lang, 'দেখুন', 'Show')}
          </button>
        </div>

        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <label className="stack-sm" style={{ flex: '1 1 200px', gap: '0.2rem' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              {t(lang, `AI মডেল নাম (ডিফল্ট: ${DEFAULT_GEMINI_MODEL})`, `Model name (default: ${DEFAULT_GEMINI_MODEL})`)}
            </span>
            <input
              type="text"
              value={modelInputValue}
              onChange={(e) => {
                const raw = e.target.value;
                setModelDraft(raw);
                setKeyTestStatus(null);
                const normalized = normalizeModelName(raw);
                if (normalized) {
                  void onUpdateAICredentials({ model: normalized });
                }
              }}
              onBlur={() => {
                const finalModel = normalizeModelName(modelInputValue) || DEFAULT_GEMINI_MODEL;
                setModelDraft(null);
                if (finalModel !== aiCredentials.model) {
                  void onUpdateAICredentials({ model: finalModel });
                }
              }}
              placeholder={DEFAULT_GEMINI_MODEL}
              aria-label="Gemini Model Name"
              style={{
                width: '100%',
                padding: '0.5rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface-alt)',
                color: 'var(--text)',
              }}
            />
          </label>

          <label className="stack-sm" style={{ flex: '1 1 170px', gap: '0.2rem' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: '0.2rem' }} />
              {t(lang, 'লক্ষ্য পরীক্ষার তারিখ (ঐচ্ছিক)', 'Target Exam Date (optional)')}
            </span>
            <input
              type="date"
              value={settings.targetExamDate ?? ''}
              onChange={(e) => onUpdateSettings({ targetExamDate: e.target.value })}
              aria-label="Target Exam Date"
              style={{
                width: '100%',
                padding: '0.48rem 0.65rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface-alt)',
                color: 'var(--text)',
              }}
            />
          </label>
        </div>

        <div className="row-wrap" style={{ gap: '0.35rem' }}>
          {(['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview', 'gemini-3.6-flash'] as const).map(
            (preset) => (
              <button
                key={preset}
                type="button"
                className={`pill-btn ${normalizeModelName(modelInputValue) === preset ? 'active' : ''}`}
                style={{ fontSize: '0.76rem', padding: '0.25rem 0.6rem' }}
                onClick={() => {
                  setModelDraft(null);
                  setKeyTestStatus(null);
                  void onUpdateAICredentials({ model: preset });
                }}
              >
                {preset}
              </button>
            )
          )}
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn-secondary"
            disabled={!aiCredentials.apiKey || testingKey}
            onClick={async () => {
              setTestingKey(true);
              setKeyTestStatus(null);
              const chosenModel = normalizeModelName(modelInputValue) || DEFAULT_GEMINI_MODEL;
              const res = await testAICredentials({
                apiKey: aiCredentials.apiKey,
                model: chosenModel,
              });
              setTestingKey(false);
              if (res.ok) {
                const verifiedModel = res.data.activeModel ?? chosenModel;
                if (verifiedModel !== aiCredentials.model) {
                  setModelDraft(null);
                  await onUpdateAICredentials({ model: verifiedModel });
                }
                setKeyTestStatus({
                  ok: true,
                  msg: t(
                    lang,
                    `সফল! আপনার Gemini Key সঠিকভাবে কাজ করছে (${verifiedModel})।`,
                    `Success! Gemini API key verified (${verifiedModel}).`
                  ),
                });
              } else {
                setKeyTestStatus({
                  ok: false,
                  msg: t(lang, res.messageBn, res.messageEn),
                });
              }
            }}
          >
            <ShieldCheck size={15} />
            {testingKey ? t(lang, 'পরীক্ষা হচ্ছে...', 'Testing...') : t(lang, 'কী পরীক্ষা করুন', 'Test key')}
          </button>

          {aiCredentials.apiKey && (
            <button
              type="button"
              className="btn-secondary"
              style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
              onClick={async () => {
                await onRemoveAIKey();
                setKeyTestStatus({
                  ok: true,
                  msg: t(lang, 'API Key ডিভাইস থেকে মুছে ফেলা হয়েছে।', 'API key removed from device.'),
                });
              }}
            >
              <Trash2 size={15} />
              {t(lang, 'কী মুছুন', 'Remove key')}
            </button>
          )}
        </div>

        {keyTestStatus && (
          <div
            style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: keyTestStatus.ok ? 'var(--success)' : 'var(--danger)',
            }}
          >
            {keyTestStatus.msg}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="card row-wrap" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn-secondary" onClick={onRetakePlacement}>
          <RotateCcw size={16} />
          {t(lang, 'লেভেল টেস্ট পুনরায় দিন', 'Retake Placement Test')}
        </button>

        {!confirmReset ? (
          <button
            type="button"
            className="btn-secondary"
            style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
            onClick={() => setConfirmReset(true)}
          >
            {t(lang, 'অগ্রগতি রিসেট করুন', 'Reset Progress')}
          </button>
        ) : (
          <div className="row-wrap">
            <button
              type="button"
              className="btn-primary"
              style={{ background: 'var(--danger)' }}
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
            >
              {t(lang, 'হ্যাঁ, সব মুছুন', 'Confirm Reset')}
            </button>
            <button type="button" className="pill-btn" onClick={() => setConfirmReset(false)}>
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
