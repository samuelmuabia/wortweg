import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mic,
  PenLine,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type { AppLanguage } from '../types/content';
import { testAICredentials } from '../ai';
import { normalizeModelName } from '../ai/keyStore';
import { t } from '../i18n/labels';

interface AIKeyGuideProps {
  lang: AppLanguage;
  model: string;
  onSaveKey: (key: string) => Promise<void>;
  onClose: () => void;
  onOpenSettings: () => void;
  /** Called a moment after the key was saved, so the success message can be seen first. */
  onFinished?: () => void;
}

type Phase = 'idle' | 'testing' | 'error' | 'saved';

const AI_STUDIO_URL = 'https://aistudio.google.com/apikey';

function looksLikeKey(value: string): string | null {
  if (/\s/.test(value)) return 'space';
  if (/^https?:/i.test(value)) return 'url';
  if (value.length < 20) return 'short';
  return null;
}

export function AIKeyGuide({ lang, model, onSaveKey, onClose, onOpenSettings, onFinished }: AIKeyGuideProps) {
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [pasteHint, setPasteHint] = useState(false);

  const finishedRef = useRef(onFinished);
  useEffect(() => {
    finishedRef.current = onFinished;
  });
  useEffect(() => {
    if (phase !== 'saved') return;
    const id = window.setTimeout(() => finishedRef.current?.(), 1600);
    return () => window.clearTimeout(id);
  }, [phase]);

  const trimmed = key.trim();
  const formatProblem = trimmed ? looksLikeKey(trimmed) : null;
  const canSubmit = trimmed.length > 0 && !formatProblem && phase !== 'testing';
  const step3Active = trimmed.length > 0;

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setKey(text.trim());
        setPhase('idle');
        setError(null);
        return;
      }
    } catch {
      // Some Android WebViews block clipboard reading: ask for a long-press paste instead.
    }
    setPasteHint(true);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setPhase('testing');
    setError(null);
    const res = await testAICredentials({ apiKey: trimmed, model: normalizeModelName(model) });
    if (res.ok) {
      await onSaveKey(trimmed);
      setPhase('saved');
    } else {
      setError(lang === 'bn' ? res.messageBn : res.messageEn);
      setPhase('error');
    }
  };

  const features = [
    { icon: MessageSquare, bn: 'প্রশ্ন ও বাক্য সংশোধন', en: 'Questions and sentence fixes' },
    { icon: Mic, bn: 'কথা বলার রোল-প্লে', en: 'Speaking role-play' },
    { icon: PenLine, bn: 'লেখার ফিডব্যাক', en: 'Writing feedback' },
    { icon: Target, bn: 'ভুল থেকে নতুন প্রশ্ন', en: 'New drills from your mistakes' },
  ];

  return (
    <div className="ai-guide stack-md">
      <section className="ai-hero">
        <div className="ai-hero-icon">
          <Sparkles size={26} />
        </div>
        <h2>{t(lang, 'আপনার ব্যক্তিগত জার্মান AI টিউটর', 'Your personal German AI tutor')}</h2>
        <p>
          {t(
            lang,
            'চালু করতে একটা বিনামূল্যের Google AI Studio Key লাগবে। কার্ড লাগে না, সময় লাগে প্রায় ২ মিনিট।',
            'You need one free Google AI Studio key. No card needed, it takes about 2 minutes.'
          )}
        </p>
        <ul className="ai-features">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <li key={f.en}>
                <Icon size={15} />
                <span>{t(lang, f.bn, f.en)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {phase === 'saved' ? (
        <section className="ai-step ai-step-done" aria-live="polite">
          <CheckCircle2 size={34} color="var(--success)" />
          <h3 style={{ margin: 0 }}>{t(lang, 'AI টিউটর চালু হয়েছে!', 'AI tutor is on!')}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {t(lang, 'Key যাচাই হয়েছে ও এই ফোনে সংরক্ষিত হয়েছে।', 'Your key works and is saved on this device.')}
          </p>
        </section>
      ) : (
        <>
          <section className="ai-step">
            <div className="ai-step-head">
              <span className="ai-step-num">1</span>
              <strong>{t(lang, 'Google AI Studio খুলুন', 'Open Google AI Studio')}</strong>
            </div>
            <p className="muted">
              {t(
                lang,
                'নিচের বাটন ব্রাউজারে খুলবে। আপনার Google অ্যাকাউন্টে সাইন ইন করুন।',
                'The button opens your browser. Sign in with your Google account.'
              )}
            </p>
            <a className="btn-primary ai-link-btn" href={AI_STUDIO_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} />
              {t(lang, 'AI Studio খুলুন', 'Open AI Studio')}
            </a>
          </section>

          <section className="ai-step">
            <div className="ai-step-head">
              <span className="ai-step-num">2</span>
              <strong>{t(lang, 'Key বানান ও কপি করুন', 'Create and copy the key')}</strong>
            </div>
            <ol className="ai-steps-list">
              <li>{t(lang, '"Create API key" চাপুন।', 'Press "Create API key".')}</li>
              <li>
                {t(
                  lang,
                  'একটা project বেছে নিন (না থাকলে "Create API key in new project")।',
                  'Pick a project (or "Create API key in new project").'
                )}
              </li>
              <li>{t(lang, 'যে লম্বা কোড আসবে তার পাশের কপি আইকন চাপুন।', 'Press the copy icon next to the long code.')}</li>
            </ol>
            <div className="ai-note">
              <ShieldCheck size={15} />
              <span>
                {t(
                  lang,
                  'Key-তে কোনো "Application restriction" দেবেন না, নইলে অ্যাপে কাজ করবে না।',
                  'Do not add an "Application restriction" to the key or it will not work in the app.'
                )}
              </span>
            </div>
          </section>

          <section className={`ai-step ${step3Active ? 'ai-step-active' : ''}`}>
            <div className="ai-step-head">
              <span className="ai-step-num">3</span>
              <strong>{t(lang, 'এখানে পেস্ট করুন', 'Paste it here')}</strong>
            </div>
            <div className="ai-input-row">
              <input
                id="ai-guide-key"
                type={show ? 'text' : 'password'}
                value={key}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t(lang, 'API key এখানে পেস্ট করুন', 'Paste your API key here')}
                aria-label={t(lang, 'Gemini API key', 'Gemini API key')}
                aria-invalid={Boolean(formatProblem) || phase === 'error'}
                onChange={(e) => {
                  setKey(e.target.value);
                  setPhase('idle');
                  setError(null);
                  setPasteHint(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submit();
                }}
              />
              <button
                type="button"
                className="pill-btn"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? t(lang, 'লুকান', 'Hide') : t(lang, 'দেখান', 'Show')}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <div className="row-wrap">
              <button type="button" className="pill-btn" onClick={() => void paste()}>
                <ClipboardPaste size={15} /> {t(lang, 'ক্লিপবোর্ড থেকে পেস্ট', 'Paste from clipboard')}
              </button>
            </div>
            {pasteHint && (
              <p className="ai-hint">
                {t(
                  lang,
                  'এই ফোনে স্বয়ংক্রিয় পেস্ট কাজ করেনি। ঘরটা চেপে ধরে "Paste" বেছে নিন।',
                  'Automatic paste is blocked here. Long-press the box and choose "Paste".'
                )}
              </p>
            )}
            {formatProblem && (
              <p className="ai-hint ai-hint-warn">
                {formatProblem === 'space'
                  ? t(lang, 'Key-র মধ্যে ফাঁকা জায়গা আছে। শুধু কোডটা কপি করুন।', 'The key contains spaces. Copy only the code.')
                  : formatProblem === 'url'
                  ? t(lang, 'এটা লিংক। কপি আইকন দিয়ে Key-র কোডটা কপি করুন।', 'That is a link. Use the copy icon to copy the key code.')
                  : t(lang, 'কোডটা খুব ছোট। পুরোটা কপি হয়েছে কি?', 'That looks too short. Did the whole key copy?')}
              </p>
            )}
            <button
              type="button"
              className="btn-primary ai-submit"
              disabled={!canSubmit}
              onClick={() => void submit()}
            >
              {phase === 'testing' ? (
                <>
                  <Loader2 size={16} className="spin" /> {t(lang, 'যাচাই হচ্ছে...', 'Checking...')}
                </>
              ) : (
                t(lang, 'যাচাই করে চালু করুন', 'Check and turn on')
              )}
            </button>
            {phase === 'error' && error && (
              <div className="ai-error" role="alert">
                <strong>{t(lang, 'সফল হয়নি', 'It did not work')}</strong>
                <span>{error}</span>
                <span className="muted">
                  {t(
                    lang,
                    'Key ঠিক থাকলে একটু পরে আবার চেষ্টা করুন। ভিড়ের সময় Google মাঝে মাঝে ব্যস্ত থাকে।',
                    'If the key is right, try again in a moment. Google is sometimes busy.'
                  )}
                </span>
              </div>
            )}
          </section>
        </>
      )}

      <section className="ai-faq stack-sm">
        <details>
          <summary>{t(lang, 'এটা কি সত্যিই বিনামূল্যে?', 'Is it really free?')}</summary>
          <p>
            {t(
              lang,
              'হ্যাঁ, Google AI Studio-র বিনামূল্যের স্তর আছে, তবে দিনে কতগুলো অনুরোধ করা যাবে তার সীমা আছে। সীমা পার হলে পরে আবার চেষ্টা করুন।',
              'Yes, Google AI Studio has a free tier, but it has daily request limits. If you reach it, try again later.'
            )}
          </p>
        </details>
        <details>
          <summary>{t(lang, 'আমার Key কোথায় থাকে?', 'Where is my key stored?')}</summary>
          <p>
            <Lock size={13} style={{ verticalAlign: '-2px' }} />{' '}
            {t(
              lang,
              'শুধু এই ফোনে। ব্যাকআপ বা ক্লাউড sync-এ যায় না। Key কখনো স্ক্রিনশটে বা চ্যাটে অন্যকে দেবেন না।',
              'Only on this phone. It is not sent in backups or cloud sync. Never share it in screenshots or chats.'
            )}
          </p>
        </details>
        <details>
          <summary>{t(lang, 'গোপনীয়তা', 'Privacy')}</summary>
          <p>
            {t(
              lang,
              'আপনার লেখা বার্তা Google-এ পাঠানো হয়। পাসপোর্ট, ঠিকানা বা ব্যাংকের তথ্য AI-কে লিখবেন না।',
              'Your messages are sent to Google. Do not write passport, address or bank details to the AI.'
            )}
          </p>
        </details>
        <details>
          <summary>{t(lang, 'Key বসানোর পরও কাজ না করলে?', 'It still does not work?')}</summary>
          <ul>
            <li>{t(lang, '403: Key-তে restriction আছে। Google Cloud-এ "None" করুন।', '403: the key has restrictions. Set them to "None" in Google Cloud.')}</li>
            <li>{t(lang, '429: সীমা শেষ। কিছুক্ষণ বা পরের দিন চেষ্টা করুন।', '429: limit reached. Try later or tomorrow.')}</li>
            <li>{t(lang, '503: Google ব্যস্ত। ১-২ মিনিট পর আবার।', '503: Google is busy. Try again in 1-2 minutes.')}</li>
            <li>{t(lang, 'মডেলের নাম বদলাতে Settings-এ যান।', 'To change the model name, go to Settings.')}</li>
          </ul>
        </details>
      </section>

      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="pill-btn" onClick={onClose}>
          {t(lang, 'এখন না, অফলাইনে শিখি', 'Not now, keep learning offline')}
        </button>
        <button type="button" className="pill-btn" onClick={onOpenSettings}>
          {t(lang, 'Settings', 'Settings')}
        </button>
      </div>
    </div>
  );
}
