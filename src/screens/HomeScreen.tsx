import { useEffect, useState } from 'react';
import {
  Flame,
  Star,
  Zap,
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
} from 'lucide-react';
import type { UnitDefinition } from '../types/content';
import type { SkillKey, UserProgressState, UserSettings } from '../types/progress';
import { buildDailyPlan, getDateKey, getDisplayStreak } from '../engine/dailyPlan';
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
  onNavigate: (
    tab: 'path' | 'skills' | 'review' | 'grammar' | 'progress' | 'exam' | 'ai' | 'settings' | 'explore',
    subTab?: 'srs' | 'mistakes' | 'quiz' | 'session',
    skill?: SkillKey
  ) => void;
}

export function HomeScreen({
  settings,
  aiCredentials,
  progress,
  units,
  onStartUnit,
  onNavigate,
}: HomeScreenProps) {
  const lang = settings.language;
  const { steps, todayMinutes, weeklyMinutes, nextUnit } = buildDailyPlan(
    progress,
    settings,
    units
  );

  const [todayKey] = useState(() => getDateKey());
  const [aiGreeting, setAiGreeting] = useState<SmartGreetingResult | null>(
    () => loadAICache().dailyGreetings[`${todayKey}:${settings.startLevel}`] ?? null
  );

  useEffect(() => {
    const key = aiCredentials.apiKey.trim();
    if (!key) return;
    const cached = loadAICache().dailyGreetings[`${todayKey}:${settings.startLevel}`];
    if (cached) return;
    let active = true;
    const openMistakes = Object.values(progress.mistakes).filter((m) => !m.resolved).length;
    const dueCards = Object.keys(progress.srsCards).length;
    const weakTopics = Array.from(
      new Set((progress.mockExams ?? []).flatMap((m) => m.weakTopics.map((w) => w.topicEn)))
    );

    void generateSmartDailyGreeting(
      aiCredentials,
      { level: settings.startLevel, appLang: lang, weakTopics },
      {
        dueCards,
        openMistakes,
        weeklyMinutes,
        targetExamDate: settings.targetExamDate,
        stepTitlesEn: steps.map((s) => s.titleEn),
      }
    ).then((res) => {
      if (!active || !res.ok) return;
      saveDailyGreetingToCache(todayKey, settings.startLevel, res.data);
      setAiGreeting(res.data);
    });

    return () => {
      active = false;
    };
  }, [
    aiCredentials,
    lang,
    progress.mistakes,
    progress.mockExams,
    progress.srsCards,
    settings.startLevel,
    settings.targetExamDate,
    steps,
    todayKey,
    weeklyMinutes,
  ]);

  const completedUnits = Object.values(progress.units).filter((u) => u.stars > 0).length;
  const totalStars = Object.values(progress.units).reduce((sum, u) => sum + u.stars, 0);
  const dailyPct = Math.min(100, Math.round((todayMinutes / settings.dailyGoalMinutes) * 100));
  const weeklyPct = Math.min(100, Math.round((weeklyMinutes / settings.weeklyGoalMinutes) * 100));

  return (
    <div className="stack-md">
      {/* Top Stats Row */}
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Flame size={22} color="var(--accent)" />
              <strong>
                {getDisplayStreak(progress.lastActiveDate, progress.streakDays)} {t(lang, 'দিনের স্ট্রিক', 'day streak')}
              </strong>
            </div>
            <div className="row-wrap">
              <Zap size={20} color="var(--primary)" />
              <strong>{progress.xp} XP</strong>
            </div>
            <div className="row-wrap">
              <Star size={20} color="var(--accent)" fill="var(--accent)" />
              <strong>
                {totalStars} / {units.length * 3}
              </strong>
            </div>
          </div>
          <div style={{ fontSize: '0.88rem' }} className="muted">
            {t(
              lang,
              `আজকের লক্ষ্য: ${todayMinutes} / ${settings.dailyGoalMinutes} মিনিট (${completedUnits}/${units.length} ইউনিট সম্পন্ন)`,
              `Today: ${todayMinutes} / ${settings.dailyGoalMinutes} min (${completedUnits}/${units.length} units passed)`
            )}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${dailyPct}%` }} />
          </div>
        </div>

        <div className="card stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>{t(lang, 'সাপ্তাহিক লক্ষ্য', 'Weekly Goal')}</strong>
            <span className="muted" style={{ fontSize: '0.88rem' }}>
              {weeklyMinutes} / {settings.weeklyGoalMinutes} {t(lang, 'মিনিট', 'min')}
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${weeklyPct}%`, background: 'var(--accent)' }}
            />
          </div>
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              {t(
                lang,
                'নীল = der | লাল = die | সবুজ = das',
                'Blue = der | Red = die | Green = das'
              )}
            </span>
            <button
              type="button"
              className="pill-btn"
              style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
              onClick={() => onNavigate('progress')}
            >
              {t(lang, 'অগ্রগতি ড্যাশবোর্ড', 'Progress Dashboard')}
            </button>
          </div>
        </div>
      </div>

      {/* Continue Hero */}
      {nextUnit && (
        <div
          className="card stack-sm"
          style={{
            borderColor: 'var(--primary)',
            background: 'linear-gradient(135deg, var(--surface) 0%, var(--primary-soft) 160%)',
          }}
        >
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="article-badge article-das">
              {nextUnit.level} • {t(lang, `ইউনিট ${nextUnit.unitNumber}`, `Unit ${nextUnit.unitNumber}`)}
            </span>
            <span className="muted" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              {nextUnit.topicTag}
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.3rem' }}>
            {nextUnit.titleDe} — {t(lang, nextUnit.titleBn, nextUnit.titleEn)}
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            {t(lang, nextUnit.subtitleBn, nextUnit.subtitleEn)}
          </p>
          <div className="row-wrap" style={{ marginTop: '0.25rem' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onStartUnit(nextUnit.id)}
            >
              {t(lang, 'এখনই শুরু করুন', 'Continue Lesson')}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onNavigate('path')}
            >
              {t(lang, 'সব ২৫টি ইউনিট দেখুন', 'View All 25 Units')}
            </button>
          </div>
        </div>
      )}

      {/* Daily 15-20 min Plan */}
      <div className="card stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>
            {t(lang, 'আজকের ১৫–২০ মিনিটের পরিকল্পনা', 'Today’s 15–20 Min Study Plan')}
          </h3>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            {steps.filter((s) => s.done).length}/{steps.length} {t(lang, 'সম্পন্ন', 'done')}
          </span>
        </div>

        {aiGreeting && aiCredentials.apiKey && (
          <div className="dialogue-bubble stack-sm" style={{ background: 'var(--primary-soft)' }}>
            <div style={{ fontWeight: 600 }}>
              <Sparkles size={14} color="var(--primary)" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
              {t(lang, aiGreeting.greetingBn, aiGreeting.greetingEn)}
            </div>
            <AIDisclaimerBar lang={lang} feature="daily_greeting" snippet={aiGreeting.greetingEn} />
          </div>
        )}

        <div className="stack-sm">
          <button type="button" className="btn-primary" onClick={() => onNavigate('review', 'session')}>
            {t(lang, '▶ আজকের সেশন শুরু (~১৫ মিনিট)', "▶ Start today's session (~15 min)")}
          </button>
          <button type="button" className="pill-btn" onClick={() => onNavigate('explore')}>
            {t(lang, '🧭 থিম শব্দ, শব্দ-পরিবার ও গল্প', '🧭 Theme words, word families and stories')}
          </button>
          {steps.map((step) => {
            const Icon = step.done
              ? CheckCircle2
              : step.id === 'srs'
              ? RotateCcw
              : step.id === 'mistakes'
              ? AlertCircle
              : ArrowRight;

            return (
              <div
                key={step.id}
                className="dialogue-bubble row-wrap"
                style={{ justifyContent: 'space-between' }}
              >
                <div className="row-wrap" style={{ flex: '1 1 220px' }}>
                  <Icon
                    size={20}
                    color={step.done ? 'var(--success)' : 'var(--primary)'}
                  />
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {t(lang, step.titleBn, step.titleEn)}
                    </div>
                    <div className="muted" style={{ fontSize: '0.85rem' }}>
                      {t(lang, step.subtitleBn, step.subtitleEn)} • ~{step.estimatedMinutes}{' '}
                      {t(lang, 'মি.', 'min')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    if (step.id === 'srs') onNavigate('review', 'srs');
                    else if (step.id === 'mistakes') onNavigate('review', 'mistakes');
                    else if (step.targetUnitId) onStartUnit(step.targetUnitId);
                    else onNavigate('path');
                  }}
                >
                  {t(lang, 'যান', 'Go')}
                </button>
              </div>
            );
          })}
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
