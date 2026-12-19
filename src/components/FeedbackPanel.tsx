import { useState } from 'react';
import { ChevronDown, ChevronUp, Languages, Loader2, Sparkles, Target } from 'lucide-react';
import { explainMistakeWithAI, type AIMistakeExplanation, type AICredentials } from '../ai';
import { buildFeedback, categoryLabel } from '../engine/feedback';
import type { AppLanguage, CEFRLevel, ExerciseItem, VocabWord } from '../types/content';
import { t } from '../i18n/labels';
import { AudioButton } from './AudioButton';

interface FeedbackPanelProps {
  lang: AppLanguage;
  level: CEFRLevel;
  exercise: ExerciseItem;
  userAnswer: string;
  word?: VocabWord | null;
  aiCredentials?: AICredentials;
  onPractice?: (category: string) => void;
}

/** Explains a wrong answer: the evidence first, the rule on demand, and AI help only if asked. */
export function FeedbackPanel({ lang, level, exercise, userAnswer, word, aiCredentials, onPractice }: FeedbackPanelProps) {
  const fb = buildFeedback({ exercise, userAnswer, word });
  const [english, setEnglish] = useState(lang === 'en');
  const [open, setOpen] = useState(false);
  const [ai, setAi] = useState<AIMistakeExplanation | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const pick = (bn: string, en: string) => (english ? en : bn);
  const hasKey = Boolean(aiCredentials?.apiKey.trim());
  const known = fb.category !== 'other';
  const label = categoryLabel(fb.category);
  const hasDetails = Boolean(fb.ruleBn || fb.warnBn || fb.example);

  const askAI = async () => {
    if (!aiCredentials || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    const res = await explainMistakeWithAI(
      aiCredentials,
      { level, appLang: lang, weakTopics: [] },
      {
        question: exercise.promptDe || exercise.promptEn,
        correctAnswer: exercise.correctAnswer,
        userAnswer,
        detectedKind: known ? label.en : 'unknown',
      }
    );
    setAiBusy(false);
    if (res.ok) setAi(res.data);
    else setAiError(t(lang, res.messageBn, res.messageEn));
  };

  return (
    <div className="fb-panel stack-sm">
      <div className="fb-head">
        {known && (
          <span className={`fb-tag ${fb.confidence === 'high' ? '' : 'fb-tag-soft'}`}>
            <Target size={12} />
            {pick(label.bn, label.en)}
            {fb.confidence === 'low' ? ' ?' : ''}
          </span>
        )}
        <button
          type="button"
          className="fb-lang"
          onClick={() => setEnglish((v) => !v)}
          aria-label={t(lang, 'ভাষা বদলান', 'Switch language')}
        >
          <Languages size={13} /> {english ? 'বাংলা' : 'English'}
        </button>
      </div>

      {fb.whyBn && <p className="fb-why">{pick(fb.whyBn, fb.whyEn)}</p>}
      <p className="fb-expl">{pick(exercise.explanationBn, exercise.explanationEn)}</p>

      {hasDetails && (
        <>
          <button type="button" className="fb-more" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            {open ? t(lang, 'কম দেখান', 'Show less') : t(lang, 'নিয়ম ও আরও দেখুন', 'Rule and more')}
          </button>
          {open && (
            <div className="fb-details stack-sm">
              {fb.ruleBn && (
                <div>
                  <strong>{t(lang, 'নিয়ম', 'Rule')}</strong>
                  <p>{pick(fb.ruleBn, fb.ruleEn)}</p>
                </div>
              )}
              {fb.warnBn && (
                <div className="fb-warn">
                  <strong>{t(lang, 'বাঙালি শিক্ষার্থীদের জন্য সতর্কতা', 'Watch out as a Bengali speaker')}</strong>
                  <p>{pick(fb.warnBn, fb.warnEn)}</p>
                </div>
              )}
              {fb.example && (
                <div>
                  <strong>{t(lang, 'আরেকটা উদাহরণ', 'Another example')}</strong>
                  <p className="fb-example">
                    {fb.example.de}
                    <AudioButton text={fb.example.de} lang={lang} compact />
                  </p>
                  <p className="muted">{pick(fb.example.bn, fb.example.en)}</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {ai && (
        <div className="fb-ai stack-sm">
          <strong>
            <Sparkles size={13} /> {t(lang, 'AI-এর ব্যাখ্যা (ভুল থাকতে পারে)', 'AI explanation (may contain mistakes)')}
          </strong>
          <p>{pick(ai.whyBn, ai.whyEn)}</p>
          <p className="fb-example">
            {ai.exampleDe}
            <AudioButton text={ai.exampleDe} lang={lang} compact />
          </p>
          <p className="muted">{pick(ai.exampleBn, ai.exampleEn)}</p>
        </div>
      )}
      {aiError && <p className="ai-hint ai-hint-warn">{aiError}</p>}

      <div className="row-wrap">
        {hasKey && !ai && (
          <button type="button" className="pill-btn" disabled={aiBusy} onClick={() => void askAI()}>
            {aiBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
            {t(lang, 'AI দিয়ে আরও বুঝুন', 'Ask AI to explain')}
          </button>
        )}
        {known && onPractice && (
          <button type="button" className="pill-btn" onClick={() => onPractice(fb.category)}>
            {t(lang, `${label.bn} ভুলগুলো অনুশীলন করুন`, `Practise ${label.en} mistakes`)}
          </button>
        )}
      </div>
    </div>
  );
}
