import type { CEFRLevel, UnitDefinition } from '../types/content';
import type { LearningEvent } from '../types/learning';
import type { SkillKey, UserProgressState, UserSettings } from '../types/progress';
import { getDateKey, getDisplayStreak } from './dailyPlan';
import { getDueCards } from './sm2';

export const STUDY_DURATIONS = [10, 15, 20, 30, 45] as const;

export type ActivityKind =
  | 'vocab_review'
  | 'mistakes'
  | 'grammar_focus'
  | 'new_lesson'
  | 'listening'
  | 'reading'
  | 'output'
  | 'exam';

export type PlanTarget =
  | { type: 'unit'; unitId: string }
  | { type: 'tab'; tab: 'review' | 'skills' | 'exam'; subTab?: 'srs' | 'mistakes'; skill?: SkillKey };

export interface PlanActivity {
  id: ActivityKind;
  minutes: number;
  done: boolean;
  /** How much of today's target is finished, in "items". */
  doneItems: number;
  targetItems: number;
  titleBn: string;
  titleEn: string;
  reasonBn: string;
  reasonEn: string;
  target: PlanTarget;
  priority: number;
}

export type SkillArea = 'vocab' | 'grammar' | 'listening' | 'reading' | 'output';

export interface SmartPlan {
  level: CEFRLevel;
  goalMinutes: number;
  todayMinutes: number;
  activities: PlanActivity[];
  recommended: PlanActivity | null;
  remainingMinutes: number;
  completedPct: number;
  allDone: boolean;
  dueCount: number;
  openMistakes: number;
  weakest: SkillArea | null;
  weakTopics: Array<{ topic: string; accuracy: number; attempts: number }>;
  weekDays: boolean[];
  weekDaysActive: number;
  streak: number;
  nextUnit: UnitDefinition | null;
}

const HALF_LIFE_DAYS = 10;
const DAY_MS = 86_400_000;

function startOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Recency-weighted accuracy: recent answers count more, so improvement shows up quickly. */
function weightedAccuracy(
  events: LearningEvent[],
  pick: (e: LearningEvent) => boolean,
  now: number
): { accuracy: number; weight: number } | null {
  let right = 0;
  let total = 0;
  for (const e of events) {
    if (e.type !== 'question_answered' || typeof e.correct !== 'boolean' || !pick(e)) continue;
    const w = Math.pow(0.5, Math.max(0, now - e.at) / DAY_MS / HALF_LIFE_DAYS);
    total += w;
    if (e.correct) right += w;
  }
  return total > 0 ? { accuracy: right / total, weight: total } : null;
}

export function estimateLevel(units: UnitDefinition[], progress: UserProgressState, startLevel: CEFRLevel): CEFRLevel {
  const order: CEFRLevel[] = ['A1', 'A2', 'B1'];
  let level: CEFRLevel = startLevel;
  for (const lvl of order.slice(order.indexOf(startLevel))) {
    const inLevel = units.filter((u) => u.level === lvl);
    if (inLevel.length === 0) continue;
    const passed = inLevel.filter((u) => (progress.units[u.id]?.stars ?? 0) > 0).length;
    level = lvl;
    if (passed / inLevel.length < 0.8) break;
  }
  return level;
}

const AREA_LABEL: Record<SkillArea, { bn: string; en: string }> = {
  vocab: { bn: 'শব্দভান্ডার', en: 'Vocabulary' },
  grammar: { bn: 'ব্যাকরণ', en: 'Grammar' },
  listening: { bn: 'শোনা', en: 'Listening' },
  reading: { bn: 'পড়া', en: 'Reading' },
  output: { bn: 'বলা ও লেখা', en: 'Speaking and writing' },
};
export const areaLabel = (a: SkillArea) => AREA_LABEL[a];

/** Accuracy per skill area from real evidence only: answered questions and the latest mock exam. */
export function skillEvidence(progress: UserProgressState, now: number): Partial<Record<SkillArea, number>> {
  const events = progress.events ?? [];
  const out: Partial<Record<SkillArea, number>> = {};
  const MIN_WEIGHT = 4;
  const pickers: Array<[SkillArea, (e: LearningEvent) => boolean]> = [
    ['vocab', (e) => e.skill === 'vocab'],
    ['grammar', (e) => e.skill === 'grammar'],
    ['listening', (e) => e.skill === 'listening'],
  ];
  for (const [area, pick] of pickers) {
    const r = weightedAccuracy(events, pick, now);
    if (r && r.weight >= MIN_WEIGHT) out[area] = r.accuracy;
  }
  const exams = [...(progress.mockExams ?? [])].sort((a, b) => b.completedAt - a.completedAt);
  const last = exams[0];
  if (last) {
    const m = last.moduleScores;
    if (out.listening === undefined) out.listening = m.hoeren / 25;
    out.reading = m.lesen / 25;
    out.output = Math.min(m.schreiben, m.sprechen) / 25;
  }
  return out;
}

export function weakGrammarTopics(
  progress: UserProgressState,
  now: number
): Array<{ topic: string; accuracy: number; attempts: number }> {
  const events = progress.events ?? [];
  const topics = new Set<string>();
  for (const e of events) if (e.type === 'question_answered' && e.topic && e.topic !== 'ai-drill') topics.add(e.topic);
  const out: Array<{ topic: string; accuracy: number; attempts: number }> = [];
  for (const topic of topics) {
    const r = weightedAccuracy(events, (e) => e.topic === topic, now);
    const attempts = events.filter((e) => e.type === 'question_answered' && e.topic === topic).length;
    // Needs a few recent answers; once accuracy is back above 70% it leaves the list.
    if (r && r.weight >= 3 && r.accuracy < 0.7) out.push({ topic, accuracy: r.accuracy, attempts });
  }
  return out.sort((a, b) => a.accuracy - b.accuracy);
}

const DEFAULT_SHARES: Record<SkillArea, number> = {
  vocab: 0.25,
  grammar: 0.25,
  listening: 0.2,
  reading: 0.15,
  output: 0.15,
};

function maxActivities(minutes: number): number {
  if (minutes <= 10) return 3;
  if (minutes <= 20) return 4;
  return 5;
}

/** Splits `total` minutes by weight in whole minutes, giving the rest to the largest shares. */
function splitMinutes(total: number, weights: Array<[string, number]>): Record<string, number> {
  const sum = weights.reduce((s, [, w]) => s + w, 0) || 1;
  const out: Record<string, number> = {};
  let used = 0;
  const parts = weights.map(([k, w]) => {
    const exact = (w / sum) * total;
    const base = Math.floor(exact);
    out[k] = base;
    used += base;
    return { k, frac: exact - base };
  });
  parts.sort((a, b) => b.frac - a.frac);
  for (let i = 0; used < total && parts.length > 0; i = (i + 1) % parts.length) {
    out[parts[i].k] += 1;
    used += 1;
  }
  return out;
}

export function buildSmartPlan(
  progress: UserProgressState,
  settings: UserSettings,
  units: UnitDefinition[],
  now = Date.now()
): SmartPlan {
  const events = progress.events ?? [];
  const dayStart = startOfDay(now);
  const today = events.filter((e) => e.at >= dayStart);
  const countToday = (pick: (e: LearningEvent) => boolean) => today.filter(pick).length;

  const goal = settings.dailyGoalMinutes > 0 ? settings.dailyGoalMinutes : 15;
  const todayKey = getDateKey(new Date(now));
  const todayMinutes = progress.dailyLogs[todayKey]?.minutesStudied ?? 0;
  const level = estimateLevel(units, progress, settings.startLevel);

  const dueCount = getDueCards(progress.srsCards, now, 500).length;
  const openList = Object.values(progress.mistakes).filter((m) => !m.resolved);
  const openMistakes = openList.length;

  const evidence = skillEvidence(progress, now);
  const known = (Object.entries(evidence) as Array<[SkillArea, number]>).sort((a, b) => a[1] - b[1]);
  const weakest: SkillArea | null = known.length >= 2 && known[0][1] < 0.75 ? known[0][0] : known.length === 1 && known[0][1] < 0.6 ? known[0][0] : null;
  const weakTopics = weakGrammarTopics(progress, now);

  // ----- shares: start from the defaults, then follow the learner's actual needs -----
  const shares: Record<SkillArea, number> = { ...DEFAULT_SHARES };
  if (dueCount === 0) {
    // Nothing is due: new words arrive through lessons, so this slot goes to grammar.
    shares.grammar += shares.vocab;
    shares.vocab = 0;
  } else if (dueCount >= goal * 2) {
    shares.vocab = 0.4; // a big backlog gets more time, but never more than 40%
  }
  if (weakest && shares[weakest] > 0) {
    const bonus = 0.1;
    const others = (Object.keys(shares) as SkillArea[]).filter((k) => k !== weakest && shares[k] > 0.1);
    const take = bonus / (others.length || 1);
    for (const k of others) shares[k] = Math.max(0.1, shares[k] - take);
    shares[weakest] += bonus;
  }

  const nextUnit =
    units.find((u) => u.level === level && (progress.units[u.id]?.stars ?? 0) === 0) ??
    units.find((u) => (progress.units[u.id]?.stars ?? 0) === 0) ??
    null;

  const topicUnit = (topic: string): UnitDefinition | null => {
    const matches = units.filter((u) => u.grammarFocus === topic);
    matches.sort((a, b) => (progress.units[a.id]?.stars ?? 0) - (progress.units[b.id]?.stars ?? 0));
    return matches[0] ?? null;
  };

  // ----- turn shares into activities (the keys of `weights` are activity ids) -----
  const weights: Array<[ActivityKind, number, number]> = []; // id, weight, priority
  if (shares.vocab > 0) weights.push(['vocab_review', shares.vocab, dueCount > 0 ? 90 : 20]);

  const grammarTopic = weakTopics[0];
  const grammarUnit = grammarTopic ? topicUnit(grammarTopic.topic) : null;
  if (openMistakes >= 3) {
    weights.push(['mistakes', shares.grammar * 0.4, 70 + Math.min(10, openMistakes)]);
    weights.push([grammarUnit ? 'grammar_focus' : 'new_lesson', shares.grammar * 0.6, grammarUnit ? 80 : 60]);
  } else {
    weights.push([grammarUnit ? 'grammar_focus' : 'new_lesson', shares.grammar, grammarUnit ? 80 : 60]);
  }
  weights.push(['listening', shares.listening, weakest === 'listening' ? 85 : 50]);
  weights.push(['reading', shares.reading, weakest === 'reading' ? 85 : 40]);
  weights.push(['output', shares.output, weakest === 'output' ? 85 : 45]);

  // A near exam date brings in a short mock-exam slot when there is time for it.
  const examDays = settings.targetExamDate
    ? Math.ceil((new Date(`${settings.targetExamDate}T00:00:00`).getTime() - now) / DAY_MS)
    : null;
  const examSoon = examDays !== null && examDays >= 0 && examDays <= 14 && goal >= 20;
  if (examSoon) weights.push(['exam', 0.2, 55]);

  const keep = weights
    .slice()
    .sort((a, b) => b[1] * 100 + b[2] / 10 - (a[1] * 100 + a[2] / 10))
    .slice(0, maxActivities(goal));
  const minutes = splitMinutes(goal, keep.map(([id, w]) => [id, w]));

  // Order of presentation follows priority.
  const ordered = keep.slice().sort((a, b) => b[2] - a[2]);
  const activities: PlanActivity[] = [];

  const lowerOutput: SkillKey =
    (progress.skills.sprechen ?? 0) <= (progress.skills.schreiben ?? 0) ? 'sprechen' : 'schreiben';
  const pctText = (x: number) => `${Math.round(x * 100)}%`;

  for (const [id, , priority] of ordered) {
    const m = Math.max(1, minutes[id] ?? 1);
    if ((minutes[id] ?? 0) < 1) continue;

    if (id === 'vocab_review') {
      const target = Math.max(1, Math.min(dueCount, m * 6));
      const doneItems = countToday((e) => e.type === 'vocabulary_reviewed' || e.type === 'vocabulary_forgotten');
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= target,
        doneItems: Math.min(doneItems, target), targetItems: target,
        titleBn: 'শব্দ রিভিশন', titleEn: 'Vocabulary review',
        reasonBn: `${dueCount}টি শব্দ রিভিশনের সময় পেরিয়েছে, আজ ${target}টি করুন`,
        reasonEn: `${dueCount} words are due, review ${target} today`,
        target: { type: 'tab', tab: 'review', subTab: 'srs' },
      });
    } else if (id === 'mistakes') {
      const target = Math.min(5, openMistakes);
      const doneItems = countToday((e) => e.topic === 'mistake-review' && e.correct === true);
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= target,
        doneItems: Math.min(doneItems, target), targetItems: target,
        titleBn: 'ভুলগুলো শুধরে নিন', titleEn: 'Fix your mistakes',
        reasonBn: `${openMistakes}টি ভুল এখনও খোলা আছে`,
        reasonEn: `${openMistakes} mistakes are still open`,
        target: { type: 'tab', tab: 'review', subTab: 'mistakes' },
      });
    } else if (id === 'grammar_focus' && grammarTopic && grammarUnit) {
      const doneItems = countToday((e) => e.type === 'question_answered' && e.skill === 'grammar' && e.topic === grammarTopic.topic);
      const target = Math.max(4, m * 2);
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= target,
        doneItems: Math.min(doneItems, target), targetItems: target,
        titleBn: `${grammarTopic.topic}: লক্ষ্যভিত্তিক অনুশীলন`, titleEn: `${grammarTopic.topic}: focused practice`,
        reasonBn: `সাম্প্রতিক উত্তরে ${pctText(grammarTopic.accuracy)} সঠিক, তাই আবার অনুশীলন`,
        reasonEn: `${pctText(grammarTopic.accuracy)} correct lately, so more practice`,
        target: { type: 'unit', unitId: grammarUnit.id },
      });
    } else if (id === 'new_lesson' || id === 'grammar_focus') {
      const doneToday = countToday((e) => e.type === 'lesson_completed') > 0;
      const doneItems = countToday((e) => e.type === 'question_answered' && (e.skill === 'grammar' || e.skill === 'vocab'));
      const target = Math.max(6, m * 2);
      activities.push({
        id: 'new_lesson', minutes: m, priority,
        done: doneToday || doneItems >= target,
        doneItems: Math.min(doneItems, target), targetItems: target,
        titleBn: nextUnit ? `ইউনিট ${nextUnit.unitNumber}: ${nextUnit.titleBn}` : 'পরবর্তী পাঠ',
        titleEn: nextUnit ? `Unit ${nextUnit.unitNumber}: ${nextUnit.titleEn}` : 'Next lesson',
        reasonBn: nextUnit ? nextUnit.subtitleBn : 'নতুন পাঠ শুরু করুন',
        reasonEn: nextUnit ? nextUnit.subtitleEn : 'Start your next unit',
        target: nextUnit ? { type: 'unit', unitId: nextUnit.id } : { type: 'tab', tab: 'skills', skill: 'lesen' },
      });
    } else if (id === 'listening') {
      const done = countToday((e) => e.type === 'listening_completed');
      const answers = countToday((e) => e.type === 'question_answered' && e.skill === 'listening');
      const doneItems = done * 4 + answers;
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= 4,
        doneItems: Math.min(doneItems, 4), targetItems: 4,
        titleBn: 'শোনার অনুশীলন', titleEn: 'Listening practice',
        reasonBn: weakest === 'listening' ? 'শোনায় আপনার ফল সবচেয়ে কম, তাই আজ বেশি সময়' : 'প্রতিদিন অল্প শুনলে কান তৈরি হয়',
        reasonEn: weakest === 'listening' ? 'Listening is your weakest area, so it gets more time' : 'A little listening every day trains your ear',
        target: { type: 'tab', tab: 'skills', skill: 'hoeren' },
      });
    } else if (id === 'reading') {
      const doneItems = countToday((e) => e.type === 'reading_completed');
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= 1, doneItems: Math.min(doneItems, 1), targetItems: 1,
        titleBn: 'পড়ার অনুশীলন', titleEn: 'Reading practice',
        reasonBn: weakest === 'reading' ? 'পড়ায় আপনার ফল সবচেয়ে কম' : 'ছোট একটা পাঠ্য পড়ুন ও প্রশ্নের উত্তর দিন',
        reasonEn: weakest === 'reading' ? 'Reading is your weakest area' : 'Read a short text and answer the questions',
        target: { type: 'tab', tab: 'skills', skill: 'lesen' },
      });
    } else if (id === 'output') {
      const doneItems = countToday((e) => e.type === 'speaking_attempt_completed' || e.type === 'writing_attempt_completed');
      activities.push({
        id, minutes: m, priority,
        done: doneItems >= 1, doneItems: Math.min(doneItems, 1), targetItems: 1,
        titleBn: lowerOutput === 'sprechen' ? 'কথা বলার অনুশীলন' : 'লেখার অনুশীলন',
        titleEn: lowerOutput === 'sprechen' ? 'Speaking practice' : 'Writing practice',
        reasonBn: 'ইনপুটের সাথে আউটপুটও দরকার: নিজে বলুন বা লিখুন',
        reasonEn: 'Input needs output: speak or write yourself',
        target: { type: 'tab', tab: 'skills', skill: lowerOutput },
      });
    } else if (id === 'exam') {
      const doneToday = (progress.mockExams ?? []).some((x) => x.completedAt >= dayStart);
      activities.push({
        id, minutes: m, priority,
        done: doneToday, doneItems: doneToday ? 1 : 0, targetItems: 1,
        titleBn: 'পরীক্ষার অনুশীলন', titleEn: 'Exam practice',
        reasonBn: `পরীক্ষা ${examDays} দিন পরে`, reasonEn: `Your exam is in ${examDays} days`,
        target: { type: 'tab', tab: 'exam' },
      });
    }
  }

  const totalMinutes = activities.reduce((s, a) => s + a.minutes, 0) || 1;
  const doneMinutes = activities.filter((a) => a.done).reduce((s, a) => s + a.minutes, 0);
  const remainingMinutes = activities.filter((a) => !a.done).reduce((s, a) => s + a.minutes, 0);
  const recommended = activities.filter((a) => !a.done).sort((a, b) => b.priority - a.priority)[0] ?? null;

  const weekDays: boolean[] = [];
  const cursor = new Date(now);
  cursor.setDate(cursor.getDate() - 6);
  for (let i = 0; i < 7; i += 1) {
    weekDays.push((progress.dailyLogs[getDateKey(cursor)]?.minutesStudied ?? 0) > 0);
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    level,
    goalMinutes: goal,
    todayMinutes,
    activities,
    recommended,
    remainingMinutes,
    completedPct: Math.round((doneMinutes / totalMinutes) * 100),
    allDone: activities.length > 0 && activities.every((a) => a.done),
    dueCount,
    openMistakes,
    weakest,
    weakTopics,
    weekDays,
    weekDaysActive: weekDays.filter(Boolean).length,
    streak: getDisplayStreak(progress.lastActiveDate, progress.streakDays, todayKey),
    nextUnit,
  };
}
