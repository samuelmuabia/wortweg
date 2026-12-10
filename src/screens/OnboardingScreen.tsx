import { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Globe2, Sparkles } from 'lucide-react';
import type { AppLanguage, CEFRLevel, PlacementQuestion } from '../types/content';
import type { UserSettings } from '../types/progress';
import { evaluatePlacement, type PlacementResult } from '../engine/placement';
import { AudioButton } from '../components/AudioButton';
import { t } from '../i18n/labels';

interface OnboardingScreenProps {
  settings: UserSettings;
  questions: PlacementQuestion[];
  onChangeLanguage: (lang: AppLanguage) => void;
  onComplete: (startLevel: CEFRLevel, dailyGoalMinutes: number) => void;
}

export function OnboardingScreen({
  settings,
  questions,
  onChangeLanguage,
  onComplete,
}: OnboardingScreenProps) {
  const lang = settings.language;
  const [step, setStep] = useState<'welcome' | 'quiz' | 'result'>('welcome');
  const [dailyMinutes, setDailyMinutes] = useState<number>(settings.dailyGoalMinutes || 15);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PlacementResult | null>(null);

  const currentQ = questions[qIdx];

  const handleSelectOption = (option: string) => {
    if (!currentQ) return;
    const nextAnswers = { ...answers, [currentQ.id]: option };
    setAnswers(nextAnswers);

    if (qIdx + 1 < questions.length) {
      setQIdx(qIdx + 1);
    } else {
      const evaluated = evaluatePlacement(questions, nextAnswers);
      setResult(evaluated);
      setStep('result');
    }
  };

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', padding: '1.25rem 1rem 3rem' }}>
      <div className="row-wrap" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div className="brand-mark">
          <Compass size={24} />
          <span>Wortweg</span>
        </div>
        <button
          type="button"
          className="pill-btn"
          onClick={() => onChangeLanguage(lang === 'bn' ? 'en' : 'bn')}
        >
          <Globe2 size={16} />
          {lang === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </div>

      {step === 'welcome' && (
        <div className="card stack-md">
          <div className="article-badge article-das" style={{ alignSelf: 'flex-start' }}>
            A1 → A2 → B1 (Goethe / telc / DTZ)
          </div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>
            {t(
              lang,
              'জার্মানিতে নতুন জীবন ও পরীক্ষায় নিশ্চিত পাসের সহজ পথ',
              'Your Interactive Path to German A1, A2 & B1 Exams'
            )}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {t(
              lang,
              'কোনো বিরক্তিকর লম্বা বই নয়! প্রতিদিন মাত্র ১৫–২০ মিনিটের ছোট ও মজার গেম, আসল জার্মান সংলাপ এবং বাংলা ব্যাখ্যার মাধ্যমে শূন্য থেকে B1 পর্যন্ত শিখুন।',
              'No heavy textbooks! Learn from zero to B1 with 15–20 minute interactive lessons, real Germany dialogues, and clear audio.'
            )}
          </p>

          <div className="stack-sm">
            <strong>{t(lang, 'প্রতিদিন কত মিনিট অনুশীলন করতে চান?', 'Daily study goal:')}</strong>
            <div className="row-wrap">
              {[15, 20].map((min) => (
                <button
                  key={min}
                  type="button"
                  className={`pill-btn ${dailyMinutes === min ? 'active' : ''}`}
                  onClick={() => setDailyMinutes(min)}
                >
                  {min} {t(lang, 'মিনিট / দিন', 'min / day')}
                </button>
              ))}
            </div>
          </div>

          <div className="stack-sm" style={{ marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setQIdx(0);
                setAnswers({});
                setStep('quiz');
              }}
            >
              <Sparkles size={18} />
              {t(
                lang,
                'ছোট লেভেল টেস্ট দিয়ে শুরু করুন (২ মিনিট)',
                'Take Quick Placement Test (2 min)'
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onComplete('A1', dailyMinutes)}
            >
              {t(
                lang,
                'আমি একদম নতুন — সরাসরি A1 (ইউনিট ১) থেকে শুরু করি',
                'I am a total beginner — Start at A1 Unit 1'
              )}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {step === 'quiz' && currentQ && (
        <div className="card stack-md">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontWeight: 700 }}>
              {t(lang, 'লেভেল যাচাই', 'Placement Test')} ({qIdx + 1}/{questions.length})
            </span>
            <span className="article-badge article-der">{currentQ.targetLevel}</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((qIdx + 1) / questions.length) * 100}%` }}
            />
          </div>

          <div className="stack-sm">
            <div className="muted" style={{ fontSize: '0.92rem' }}>
              {t(lang, currentQ.promptBn, currentQ.promptEn)}
            </div>
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{currentQ.questionDe}</h2>
              <AudioButton text={currentQ.questionDe.replace('___', '')} lang={lang} compact />
            </div>
          </div>

          <div className="stack-sm">
            {currentQ.options.map((opt) => (
              <button
                key={opt}
                type="button"
                className="option-btn"
                onClick={() => handleSelectOption(opt)}
              >
                {opt}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => onComplete('A1', dailyMinutes)}
          >
            {t(lang, 'টেস্ট বাদ দিয়ে A1 শুরু করুন', 'Skip test & start at A1')}
          </button>
        </div>
      )}

      {step === 'result' && result && (
        <div className="card stack-md">
          <div className="row-wrap">
            <CheckCircle2 size={28} color="var(--success)" />
            <h2 style={{ margin: 0 }}>
              {t(lang, 'আপনার প্রস্তাবিত শুরুর ধাপ:', 'Recommended Starting Level:')}{' '}
              <span style={{ color: 'var(--primary)' }}>{result.recommendedLevel}</span>
            </h2>
          </div>

          <p style={{ margin: 0 }}>
            {t(
              lang,
              `আপনি ${result.totalQuestions}টি প্রশ্নের মধ্যে ${result.totalCorrect}টি সঠিক উত্তর দিয়েছেন। (A1: ${result.a1Score}%, A2: ${result.a2Score}%, B1: ${result.b1Score}%)`,
              `You answered ${result.totalCorrect} of ${result.totalQuestions} correctly. (A1: ${result.a1Score}%, A2: ${result.a2Score}%, B1: ${result.b1Score}%)`
            )}
          </p>

          {result.recommendedLevel !== 'A1' && (
            <div
              className="dialogue-bubble"
              style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}
            >
              {t(
                lang,
                `আপনি ${result.recommendedLevel} লেভেলের জন্য উপযুক্ত! বর্তমান সংস্করণে সম্পূর্ণ A1 সিলেবাস (২৫ ইউনিট ও ৬৫০ শব্দ) চালু আছে; A2 এবং B1 ইউনিটগুলো পরের ধাপে যুক্ত হবে। আপনি A1 থেকে দ্রুত রিভিশন শুরু করতে পারেন।`,
                `You tested into ${result.recommendedLevel}! Full A1 content (25 units, 650 words) is live now, with A2/B1 units arriving in Stage (c). You can start reviewing A1 right away.`
              )}
            </div>
          )}

          <div className="row-wrap">
            <button
              type="button"
              className="btn-primary"
              onClick={() => onComplete(result.recommendedLevel, dailyMinutes)}
            >
              {t(lang, 'শেখা শুরু করুন', 'Start Learning')}
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
