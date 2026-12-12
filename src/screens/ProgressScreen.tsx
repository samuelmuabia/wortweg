import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  FileText,
  Flame,
  Headphones,
  Layers,
  Mic,
  PenTool,
  Star,
  Zap,
} from 'lucide-react';
import type { CEFRLevel, GrammarTerm, UnitDefinition, VocabWord } from '../types/content';
import type { SkillKey, UserProgressState, UserSettings } from '../types/progress';
import { getDateKey, getDisplayStreak } from '../engine/dailyPlan';
import { t } from '../i18n/labels';

interface ProgressScreenProps {
  settings: UserSettings;
  progress: UserProgressState;
  units: UnitDefinition[];
  vocab: VocabWord[];
  glossary: GrammarTerm[];
  onOpenSkill: (skill: SkillKey) => void;
  onOpenLevel: (level: CEFRLevel) => void;
  onOpenMistakes: () => void;
  onOpenGrammar: () => void;
}

const LEVELS: Array<{ level: CEFRLevel; color: string; descBn: string; descEn: string }> = [
  {
    level: 'A1',
    color: 'var(--primary)',
    descBn: 'দৈনন্দিন ভিত্তি • ৬৫০ শব্দ • ২৫ ইউনিট',
    descEn: 'Everyday Basics • 650 words • 25 units',
  },
  {
    level: 'A2',
    color: 'var(--accent)',
    descBn: 'অফিস ও জীবনযাত্রা • +৬৫০ (মোট ১৩০০) • ২৫ ইউনিট',
    descEn: 'Work & Daily Life • +650 (1,300 total) • 25 units',
  },
  {
    level: 'B1',
    color: 'var(--success)',
    descBn: 'স্বাধীন ও পরীক্ষামুখী • +১১০০ (মোট ২৪০০) • ২৫ ইউনিট',
    descEn: 'Independent & Exam-Ready • +1,100 (2,400 total) • 25 units',
  },
];

const SKILL_META: Array<{
  key: SkillKey;
  titleDe: string;
  labelBn: string;
  labelEn: string;
  icon: typeof Headphones;
  color: string;
}> = [
  {
    key: 'hoeren',
    titleDe: 'Hören',
    labelBn: 'শুনে বোঝা',
    labelEn: 'Listening',
    icon: Headphones,
    color: 'var(--primary)',
  },
  {
    key: 'lesen',
    titleDe: 'Lesen',
    labelBn: 'পড়ে বোঝা',
    labelEn: 'Reading',
    icon: FileText,
    color: 'var(--success)',
  },
  {
    key: 'sprechen',
    titleDe: 'Sprechen',
    labelBn: 'বলা ও উচ্চারণ',
    labelEn: 'Speaking',
    icon: Mic,
    color: 'var(--accent)',
  },
  {
    key: 'schreiben',
    titleDe: 'Schreiben',
    labelBn: 'চিঠি ও লেখা',
    labelEn: 'Writing',
    icon: PenTool,
    color: 'var(--danger)',
  },
];

export function ProgressScreen({
  settings,
  progress,
  units,
  vocab,
  glossary,
  onOpenSkill,
  onOpenLevel,
  onOpenMistakes,
  onOpenGrammar,
}: ProgressScreenProps) {
  const lang = settings.language;
  const [anchorTs] = useState(() => Date.now());

  const summary = useMemo(() => {
    const unitList = Object.values(progress.units);
    const completedUnits = unitList.filter((u) => u.stars > 0).length;
    const totalStars = unitList.reduce((acc, u) => acc + u.stars, 0);
    const srsEnrolled = Object.keys(progress.srsCards).length;
    const openMistakes = Object.values(progress.mistakes).filter((m) => !m.resolved).length;

    const last7Days: Array<{ dateKey: string; label: string; minutes: number; xp: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const ts = anchorTs - offset * 86_400_000;
      const key = getDateKey(new Date(ts));
      const log = progress.dailyLogs[key];
      const dayLabel = new Date(ts).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        weekday: 'short',
      });
      last7Days.push({
        dateKey: key,
        label: dayLabel,
        minutes: log?.minutesStudied ?? 0,
        xp: log?.xpEarned ?? 0,
      });
    }

    const weeklyMinutes = last7Days.reduce((s, d) => s + d.minutes, 0);
    const maxDayMinutes = Math.max(settings.dailyGoalMinutes, ...last7Days.map((d) => d.minutes), 1);

    return {
      completedUnits,
      totalStars,
      srsEnrolled,
      openMistakes,
      last7Days,
      weeklyMinutes,
      maxDayMinutes,
    };
  }, [anchorTs, lang, progress.dailyLogs, progress.mistakes, progress.srsCards, progress.units, settings.dailyGoalMinutes]);

  const weeklyGoalPct = Math.min(
    100,
    Math.round((summary.weeklyMinutes / Math.max(1, settings.weeklyGoalMinutes)) * 100)
  );

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0 }}>
            {t(lang, 'অগ্রগতি ড্যাশবোর্ড', 'Progress Dashboard')}
          </h2>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.9rem' }}>
            {t(
              lang,
              'চারটি দক্ষতা ও A1–B1 স্তরে আপনার প্রস্তুতি এক নজরে দেখুন।',
              'Track your readiness across all four skills and A1–B1 levels.'
            )}
          </p>
        </div>

        <button type="button" className="pill-btn" onClick={onOpenGrammar}>
          <BookOpen size={15} />
          {t(lang, 'ব্যাকরণ শব্দকোষ', 'Grammar Glossary')} ({progress.seenGrammarTerms.length}/{glossary.length})
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className="grid-2">
        <div className="card stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Zap size={18} color="var(--primary)" />
              <strong>{progress.xp} XP</strong>
            </div>
            <div className="row-wrap">
              <Flame size={18} color="var(--accent)" />
              <strong>
                {getDisplayStreak(progress.lastActiveDate, progress.streakDays)} {t(lang, 'দিনের স্ট্রিক', 'day streak')}
              </strong>
            </div>
            <div className="row-wrap">
              <Star size={18} color="var(--accent)" fill="var(--accent)" />
              <strong>
                {summary.totalStars} / {units.length * 3}
              </strong>
            </div>
          </div>
          <div className="muted" style={{ fontSize: '0.88rem' }}>
            {t(
              lang,
              `সম্পন্ন ইউনিট: ${summary.completedUnits}/${units.length} • রিভিশনে যুক্ত শব্দ: ${summary.srsEnrolled}/${vocab.length}`,
              `Units passed: ${summary.completedUnits}/${units.length} • SRS vocab: ${summary.srsEnrolled}/${vocab.length}`
            )}
          </div>
        </div>

        <div className="card row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="stack-sm" style={{ gap: '0.25rem' }}>
            <div className="row-wrap">
              <AlertCircle size={18} color={summary.openMistakes > 0 ? 'var(--danger)' : 'var(--success)'} />
              <strong>
                {t(lang, 'সক্রিয় ভুলের তালিকা', 'Mistakes Deck')}: {summary.openMistakes}
              </strong>
            </div>
            <div className="muted" style={{ fontSize: '0.86rem' }}>
              {summary.openMistakes === 0
                ? t(lang, 'দারুণ! কোনো অমীমাংসিত ভুল বাকি নেই।', 'Great! No unresolved mistakes left.')
                : t(lang, 'ভুলগুলো ঝালিয়ে নিলে মনে থাকবে দীর্ঘদিন।', 'Review mistakes to lock rules into memory.')}
            </div>
          </div>
          <button type="button" className="pill-btn" onClick={onOpenMistakes}>
            {t(lang, 'খুলুন', 'Open')}
          </button>
        </div>
      </div>

      {/* Skill Mastery (Hören, Lesen, Sprechen, Schreiben) */}
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <Award size={19} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              {t(lang, 'চার দক্ষতার অগ্রগতি (পরীক্ষার ৪ অংশ)', 'Four Exam Skills Progress')}
            </h3>
          </div>
        </div>

        <div className="grid-2">
          {SKILL_META.map((item) => {
            const Icon = item.icon;
            const score = progress.skills[item.key] ?? 0;
            return (
              <div
                key={item.key}
                className="dialogue-bubble stack-sm"
                style={{ justifyContent: 'space-between' }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div className="row-wrap">
                    <Icon size={17} color={item.color} />
                    <strong>
                      {item.titleDe} ({t(lang, item.labelBn, item.labelEn)})
                    </strong>
                  </div>
                  <strong style={{ color: item.color }}>{score}%</strong>
                </div>

                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${Math.min(100, score)}%`, background: item.color }}
                  />
                </div>

                <div>
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
                    onClick={() => onOpenSkill(item.key)}
                  >
                    {t(lang, 'অনুশীলন করুন', 'Practice')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Level Mastery (A1, A2, B1) */}
      <div className="card stack-sm">
        <div className="row-wrap">
          <Layers size={19} color="var(--primary)" />
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
            {t(lang, 'স্তর অনুযায়ী অগ্রগতি (A1 • A2 • B1)', 'Level Progress (A1 • A2 • B1)')}
          </h3>
        </div>

        <div className="stack-sm">
          {LEVELS.map(({ level, color, descBn, descEn }) => {
            const lvlUnits = units.filter((u) => u.level === level);
            const lvlVocab = vocab.filter((w) => w.level === level);
            const doneCount = lvlUnits.filter((u) => (progress.units[u.id]?.stars ?? 0) > 0).length;
            const stars = lvlUnits.reduce((s, u) => s + (progress.units[u.id]?.stars ?? 0), 0);
            const maxStars = Math.max(1, lvlUnits.length * 3);
            const pct = lvlUnits.length > 0 ? Math.round((doneCount / lvlUnits.length) * 100) : 0;
            const srsForLevel = lvlVocab.filter((w) => Boolean(progress.srsCards[w.id])).length;

            return (
              <div key={level} className="dialogue-bubble stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="row-wrap">
                      <span
                        className="article-badge"
                        style={{ background: color, color: '#fff', borderColor: color }}
                      >
                        {level}
                      </span>
                      <strong>
                        {doneCount} / {lvlUnits.length} {t(lang, 'ইউনিট', 'units')}
                      </strong>
                      <span className="muted" style={{ fontSize: '0.85rem' }}>
                        ({stars} / {maxStars} ★)
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
                      {t(lang, descBn, descEn)} •{' '}
                      {t(
                        lang,
                        `কার্ড চালু: ${srsForLevel}/${lvlVocab.length}`,
                        `SRS active: ${srsForLevel}/${lvlVocab.length}`
                      )}
                    </div>
                  </div>
                  <button type="button" className="pill-btn" onClick={() => onOpenLevel(level)}>
                    {t(lang, `${level} পাঠ`, `Open ${level}`)}
                  </button>
                </div>

                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly Activity Chart */}
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <BarChart3 size={19} color="var(--primary)" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              {t(lang, 'শেষ ৭ দিনের অধ্যয়ন', 'Last 7 Days Activity')}
            </h3>
          </div>
          <span className="muted" style={{ fontSize: '0.86rem' }}>
            {summary.weeklyMinutes} / {settings.weeklyGoalMinutes} {t(lang, 'মিনিট', 'min')} ({weeklyGoalPct}%)
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: '0.5rem',
            alignItems: 'end',
            height: '130px',
            paddingTop: '0.75rem',
          }}
        >
          {summary.last7Days.map((day) => {
            const barHeightPct =
              day.minutes > 0 ? Math.max(14, Math.round((day.minutes / summary.maxDayMinutes) * 100)) : 6;
            return (
              <div
                key={day.dateKey}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  height: '100%',
                  gap: '0.25rem',
                }}
                title={`${day.dateKey}: ${day.minutes} min, ${day.xp} XP`}
              >
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {day.minutes > 0 ? `${day.minutes}m` : ''}
                </span>
                <div
                  style={{
                    width: '70%',
                    maxWidth: '34px',
                    height: `${barHeightPct}%`,
                    borderRadius: '8px 8px 4px 4px',
                    background: day.minutes > 0 ? 'var(--primary)' : 'var(--border)',
                    transition: 'height 0.25s ease',
                  }}
                />
                <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{day.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
