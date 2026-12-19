import { useEffect, useState } from 'react';
import {
  Flame,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  GraduationCap,
  Headphones,
  FileText,
  Mic,
  PenTool,
  Sparkles,
  BookOpen,
  Target,
  Circle,
} from 'lucide-react';
import type { UnitDefinition } from '../types/content';
import type { SkillKey, UserProgressState, UserSettings } from '../types/progress';
import { getDateKey } from '../engine/dailyPlan';
import { areaLabel, buildSmartPlan, STUDY_DURATIONS, type PlanActivity } from '../engine/smartPlan';
import { generateSmartDailyGreeting, type AICredentials } from '../ai';
import { loadAICache, saveDailyGreetingToCache } from '../ai/aiCache';
import type { SmartGreetingResult } from '../ai/schemas';
import { AIDisclaimerBar } from '../components/AIDisclaimerBar';
import { t } from '../i18n/labels';

interface HomeScreenProps {
  settings: UserSettings;
  aiCredentials: AICredentials;
  progress: UserProgressState;
  units: UnitDefinition[];
  onStartUnit: (unitId: string) => void;
  onChangeDailyMinutes: (minutes: number) => void;
  onNavigate: (
    tab: 'path' | 'skills' | 'review' | 'grammar' | 'progress' | 'exam' | 'ai' | 'settings' | 'explore',
    subTab?: 'srs' | 'mistakes' | 'quiz' | 'session',
    skill?: SkillKey
  ) => void;
}

const ACTIVITY_ICON: Record<PlanActivity['id'], typeof RotateCcw> = {
  vocab_review: RotateCcw,
  mistakes: AlertCircle,
  grammar_focus: Target,
  new_lesson: BookOpen,
  listening: Headphones,
  reading: FileText,
  output: Mic,
  exam: GraduationCap,
};

function greeting(lang: 'bn' | 'en', hour: number): string {
  if (hour < 12) return t(lang, 'সুপ্রভাত', 'Good morning');
  if (hour < 18) return t(lang, 'শুভ অপরাহ্ন', 'Good afternoon');
  return t(lang, 'শুভ সন্ধ্যা', 'Good evening');
}

export function HomeScreen({
  settings,
  aiCredentials,
  progress,
  units,
  onStartUnit,
  onChangeDailyMinutes,
  onNavigate,
}: HomeScreenProps) {
  const lang = settings.language;
  const plan = buildSmartPlan(progress, settings, units);
  const weeklyMinutes = plan.weekDays.length
    ? Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        return progress.dailyLogs[getDateKey(d)]?.minutesStudied ?? 0;
      }).reduce((a, b) => a + b, 0)
    : 0;

  const [todayKey] = useState(() => getDateKey());
  const [hour] = useState(() => new Date().getHours());
  const [aiGreeting, setAiGreeting] = useState<SmartGreetingResult | null>(
    () => loadAICache().dailyGreetings[`${todayKey}:${settings.startLevel}`] ?? null
  );

  const stepTitles = plan.activities.map((a) => a.titleEn).join('|');
  useEffect(() => {
    const key = aiCredentials.apiKey.trim();
    if (!key) return;
    const cached = loadAICache().dailyGreetings[`${todayKey}:${settings.startLevel}`];
    if (cached) return;
    let active = true;
    const openMistakes = Object.values(progress.mistakes).filter((m) => !m.resolved).length;
    const dueCards = Object.keys(progress.srsCards).length;
    const weakTopics = Array.from(
      new Set([
        ...plan.weakTopics.map((w) => w.topic),
        ...(progress.mockExams ?? []).flatMap((m) => m.weakTopics.map((w) => w.topicEn)),
      ])
    );

    void generateSmartDailyGreeting(
      aiCredentials,
      { level: settings.startLevel, appLang: lang, weakTopics },
      {
        dueCards,
        openMistakes,
        weeklyMinutes,
        targetExamDate: settings.targetExamDate,
        stepTitlesEn: stepTitles.split('|').filter(Boolean),
      }
    ).then((res) => {
      if (!active || !res.ok) return;
      saveDailyGreetingToCache(todayKey, settings.startLevel, res.data);
      setAiGreeting(res.data);
    });

    return () => {
      active = false;
    };
    // The greeting is requested once a day; only the inputs that define "today" matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiCredentials.apiKey, lang, settings.startLevel, todayKey]);

  const weeklyPct = Math.min(100, Math.round((weeklyMinutes / Math.max(1, settings.weeklyGoalMinutes)) * 100));

  const open = (a: PlanActivity) => {
    if (a.target.type === 'unit') onStartUnit(a.target.unitId);
    else onNavigate(a.target.tab, a.target.subTab, a.target.skill);
  };

  return (
    <div className="stack-md">
      {/* Greeting, goal and the one big action */}
      <section className="plan-hero stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <div className="plan-greet">{greeting(lang, hour)}!</div>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              {t(lang, 'আপনার বর্তমান স্তর', 'Your current level')}: <strong>{plan.level}</strong>
            </div>
          </div>
          <div className="plan-streak">
            <Flame size={18} color="var(--accent)" />
            <strong>{plan.streak}</strong>
            <span>{t(lang, 'দিন', 'days')}</span>
          </div>
        </div>

        <div>
          <div className="row-wrap" style={{ justifyContent: 'space-between', fontSize: '0.88rem' }}>
            <strong>{t(lang, `আজকের প্ল্যান ${plan.completedPct}% সম্পন্ন`, `Today's plan ${plan.completedPct}% done`)}</strong>
            <span className="muted">
              {plan.allDone
                ? t(lang, 'লক্ষ্য পূর্ণ', 'Goal reached')
                : t(lang, `বাকি ~${plan.remainingMinutes} মিনিট`, `~${plan.remainingMinutes} min left`)}
            </span>
          </div>
          <div className="progress-track" role="progressbar" aria-valuenow={plan.completedPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${plan.completedPct}%` }} />
          </div>
          <div className="muted" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
            {t(
              lang,
              `আজ পড়েছেন ${plan.todayMinutes} মিনিট, লক্ষ্য ${plan.goalMinutes} মিনিট`,
              `Studied ${plan.todayMinutes} min today, goal ${plan.goalMinutes} min`
            )}
          </div>
        </div>

        <div className="row-wrap" role="group" aria-label={t(lang, 'দৈনিক সময়', 'Daily time')}>
          {STUDY_DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              className={`pill-btn ${settings.dailyGoalMinutes === m ? 'active' : ''}`}
              aria-pressed={settings.dailyGoalMinutes === m}
              onClick={() => onChangeDailyMinutes(m)}
            >
              {m} {t(lang, 'মি.', 'min')}
            </button>
          ))}
        </div>

        {plan.recommended ? (
          <button type="button" className="btn-primary plan-cta" onClick={() => open(plan.recommended!)}>
            <span>
              {t(lang, 'শেখা চালিয়ে যান', 'Continue learning')}
              <small>{t(lang, plan.recommended.titleBn, plan.recommended.titleEn)}</small>
            </span>
            <ArrowRight size={20} />
          </button>
        ) : (
          <div className="plan-done">
            <CheckCircle2 size={20} color="var(--success)" />
            <span>{t(lang, 'আজকের প্ল্যান শেষ! চাইলে আরও অনুশীলন করুন।', 'Today\'s plan is done! Practise more if you like.')}</span>
            <button type="button" className="pill-btn" onClick={() => onNavigate('review', 'session')}>
              {t(lang, 'আরও অনুশীলন', 'More practice')}
            </button>
          </div>
        )}
      </section>

      {aiGreeting && aiCredentials.apiKey && (
        <div className="dialogue-bubble stack-sm" style={{ background: 'var(--primary-soft)' }}>
          <div style={{ fontWeight: 600 }}>
            <Sparkles size={14} color="var(--primary)" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
            {t(lang, aiGreeting.greetingBn, aiGreeting.greetingEn)}
          </div>
          <AIDisclaimerBar lang={lang} feature="daily_greeting" snippet={aiGreeting.greetingEn} />
        </div>
      )}

      {/* Today's plan */}
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>{t(lang, 'আজকের প্ল্যান', "Today's plan")}</h3>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            {plan.activities.filter((a) => a.done).length}/{plan.activities.length} {t(lang, 'সম্পন্ন', 'done')}
          </span>
        </div>
        {plan.activities.map((a) => {
          const Icon = ACTIVITY_ICON[a.id];
          return (
            <button
              key={a.id}
              type="button"
              className={`plan-item ${a.done ? 'done' : ''}`}
              onClick={() => open(a)}
            >
              <span className="plan-item-icon">
                {a.done ? <CheckCircle2 size={20} color="var(--success)" /> : <Icon size={20} color="var(--primary)" />}
              </span>
              <span className="plan-item-body">
                <strong>{t(lang, a.titleBn, a.titleEn)}</strong>
                <span className="muted">{t(lang, a.reasonBn, a.reasonEn)}</span>
                {!a.done && a.doneItems > 0 && (
                  <span className="plan-item-prog">
                    {a.doneItems}/{a.targetItems}
                  </span>
                )}
              </span>
              <span className="plan-item-min">~{a.minutes} {t(lang, 'মি.', 'min')}</span>
            </button>
          );
        })}
        <div className="row-wrap">
          <button type="button" className="pill-btn" onClick={() => onNavigate('review', 'session')}>
            {t(lang, '▶ মিশ্র সেশন', '▶ Mixed session')}
          </button>
          <button type="button" className="pill-btn" onClick={() => onNavigate('explore')}>
            {t(lang, '🧭 থিম শব্দ ও গল্প', '🧭 Themes and stories')}
          </button>
          <button type="button" className="pill-btn" onClick={() => onNavigate('path')}>
            {t(lang, 'সব ইউনিট', 'All units')}
          </button>
        </div>
      </div>

      {/* What needs attention */}
      <div className="plan-stats">
        <button type="button" className="plan-stat" onClick={() => onNavigate('review', 'srs')}>
          <strong>{plan.dueCount}</strong>
          <span>{t(lang, 'রিভিশনের শব্দ', 'Words due')}</span>
        </button>
        <button type="button" className="plan-stat" onClick={() => onNavigate('review', 'mistakes')}>
          <strong>{plan.openMistakes}</strong>
          <span>{t(lang, 'খোলা ভুল', 'Open mistakes')}</span>
        </button>
        <div className="plan-stat">
          <strong>{plan.weakest ? t(lang, areaLabel(plan.weakest).bn, areaLabel(plan.weakest).en) : '–'}</strong>
          <span>{t(lang, 'সবচেয়ে দুর্বল', 'Weakest skill')}</span>
        </div>
      </div>

      {/* Weekly consistency */}
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <strong>{t(lang, 'এই সপ্তাহের ধারাবাহিকতা', 'This week')}</strong>
          <span className="muted" style={{ fontSize: '0.88rem' }}>
            {plan.weekDaysActive}/7 {t(lang, 'দিন', 'days')} · {weeklyMinutes}/{settings.weeklyGoalMinutes} {t(lang, 'মিনিট', 'min')}
          </span>
        </div>
        <div className="week-dots" aria-hidden="true">
          {plan.weekDays.map((on, i) => (
            <span key={i} className={on ? 'on' : ''}>
              {on ? <CheckCircle2 size={18} /> : <Circle size={18} />}
            </span>
          ))}
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${weeklyPct}%`, background: 'var(--accent)' }} />
        </div>
        <div className="row-wrap">
          <button type="button" className="pill-btn" onClick={() => onNavigate('progress')}>
            {t(lang, 'অগ্রগতি ড্যাশবোর্ড', 'Progress Dashboard')}
          </button>
        </div>
      </div>

      {/* 4 Exam Skills Readiness */}
      <div className="card stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>
            {t(lang, 'চারটি পরীক্ষার দক্ষতা (Hören · Lesen · Sprechen · Schreiben)', 'Four Exam Skills Readiness')}
          </h3>
          <div className="row-wrap">
            <button
              type="button"
              className="pill-btn"
              onClick={() => onNavigate('ai')}
            >
              <Sparkles size={15} />
              {t(lang, 'AI টিউটর', 'AI Tutor')}
            </button>
            <button
              type="button"
              className="pill-btn active"
              onClick={() => onNavigate('exam')}
            >
              <GraduationCap size={15} />
              {t(lang, 'মক পরীক্ষা', 'Mock Exam')}
            </button>
            <button
              type="button"
              className="pill-btn"
              onClick={() => onNavigate('skills', undefined, 'hoeren')}
            >
              {t(lang, 'সবগুলো দেখুন', 'Open Skills')}
            </button>
          </div>
        </div>

        <div className="grid-2">
          {(
            [
              ['hoeren', 'Hören', 'শোনা (Audio)', Headphones],
              ['lesen', 'Lesen', 'পড়া (Texts)', FileText],
              ['sprechen', 'Sprechen', 'বলা (Mic)', Mic],
              ['schreiben', 'Schreiben', 'লেখা (Email)', PenTool],
            ] as Array<[SkillKey, string, string, typeof Headphones]>
          ).map(([key, titleDe, titleBn, Icon]) => {
            const pct = progress.skills[key];
            return (
              <button
                key={key}
                type="button"
                className="dialogue-bubble stack-sm"
                style={{ textAlign: 'left', border: '1px solid var(--border)', cursor: 'pointer' }}
                onClick={() => onNavigate('skills', undefined, key)}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between', width: '100%' }}>
                  <div className="row-wrap">
                    <Icon size={18} color="var(--primary)" />
                    <strong>
                      {titleDe} {lang === 'bn' ? `(${titleBn})` : ''}
                    </strong>
                  </div>
                  <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{pct}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
