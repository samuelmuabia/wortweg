import type { CEFRLevel, UnitDefinition } from '../types/content';
import type { DailyActivity, UserProgressState, UserSettings } from '../types/progress';
import { getDueCards } from './sm2';

export function getDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getDateKey(dt);
}

export function computeUpdatedStreak(
  lastActiveDate: string | null,
  currentStreak: number,
  todayKey = getDateKey()
): number {
  if (!lastActiveDate) return 1;
  if (lastActiveDate === todayKey) return Math.max(1, currentStreak);
  if (lastActiveDate === getPreviousDateKey(todayKey)) return currentStreak + 1;
  return 1;
}

/**
 * The streak to show on screen. A streak that was not continued yesterday or today is already broken,
 * even though the stored number only resets on the next study session.
 */
export function getDisplayStreak(
  lastActiveDate: string | null,
  streakDays: number,
  todayKey = getDateKey()
): number {
  if (!lastActiveDate) return 0;
  if (lastActiveDate === todayKey || lastActiveDate === getPreviousDateKey(todayKey)) {
    return Math.max(0, streakDays);
  }
  return 0;
}

export function logStudyProgress(
  state: UserProgressState,
  delta: { xp?: number; minutes?: number; words?: number; exercises?: number },
  todayKey = getDateKey()
): UserProgressState {
  const prevLog: DailyActivity = state.dailyLogs[todayKey] ?? {
    dateKey: todayKey,
    minutesStudied: 0,
    xpEarned: 0,
    wordsReviewed: 0,
    exercisesDone: 0,
  };

  const xpAdd = delta.xp ?? 0;
  const nextStreak = computeUpdatedStreak(state.lastActiveDate, state.streakDays, todayKey);

  return {
    ...state,
    xp: state.xp + xpAdd,
    streakDays: nextStreak,
    lastActiveDate: todayKey,
    dailyLogs: {
      ...state.dailyLogs,
      [todayKey]: {
        dateKey: todayKey,
        minutesStudied: prevLog.minutesStudied + (delta.minutes ?? 0),
        xpEarned: prevLog.xpEarned + xpAdd,
        wordsReviewed: prevLog.wordsReviewed + (delta.words ?? 0),
        exercisesDone: prevLog.exercisesDone + (delta.exercises ?? 0),
      },
    },
  };
}

export interface DailyPlanStep {
  id: 'srs' | 'mistakes' | 'next_unit' | 'skill';
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  estimatedMinutes: number;
  done: boolean;
  targetUnitId?: string;
}

export function buildDailyPlan(
  state: UserProgressState,
  settings: UserSettings,
  units: UnitDefinition[],
  now = Date.now()
): {
  steps: DailyPlanStep[];
  todayMinutes: number;
  weeklyMinutes: number;
  nextUnit: UnitDefinition | null;
} {
  const todayKey = getDateKey(new Date(now));
  const todayLog = state.dailyLogs[todayKey];
  const todayMinutes = todayLog?.minutesStudied ?? 0;

  let weeklyMinutes = 0;
  const cursor = new Date(now);
  for (let i = 0; i < 7; i++) {
    const key = getDateKey(cursor);
    weeklyMinutes += state.dailyLogs[key]?.minutesStudied ?? 0;
    cursor.setDate(cursor.getDate() - 1);
  }

  const dueCount = getDueCards(state.srsCards, now, 50).length;
  const openMistakes = Object.values(state.mistakes).filter((m) => !m.resolved).length;

  const preferredLevel: CEFRLevel = settings.startLevel;
  const levelUnits = units.filter((u) => u.level === preferredLevel);
  const candidatePool = levelUnits.length > 0 ? levelUnits : units;
  const nextUnit =
    candidatePool.find((u) => (state.units[u.id]?.stars ?? 0) === 0) ??
    units.find((u) => (state.units[u.id]?.stars ?? 0) === 0) ??
    candidatePool[0] ??
    null;

  const steps: DailyPlanStep[] = [
    {
      id: 'srs',
      titleBn: 'শব্দ রিভিশন (SM-2)',
      titleEn: 'Vocabulary Review (SM-2)',
      subtitleBn:
        dueCount > 0
          ? `আজ ${dueCount}টি শব্দ রিভাইজ করার সময় হয়েছে`
          : 'আজকের সব নির্ধারিত শব্দ রিভিশন শেষ',
      subtitleEn:
        dueCount > 0
          ? `${dueCount} words due for spaced repetition`
          : 'All due flashcards reviewed for today',
      estimatedMinutes: 5,
      done: dueCount === 0 && (todayLog?.wordsReviewed ?? 0) > 0,
    },
    {
      id: 'next_unit',
      titleBn: nextUnit ? `ইউনিট ${nextUnit.unitNumber}: ${nextUnit.titleBn}` : 'পরবর্তী পাঠ',
      titleEn: nextUnit ? `Unit ${nextUnit.unitNumber}: ${nextUnit.titleEn}` : 'Next Lesson',
      subtitleBn: nextUnit ? nextUnit.subtitleBn : 'নতুন পাঠ শুরু করুন',
      subtitleEn: nextUnit ? nextUnit.subtitleEn : 'Start your next unit',
      estimatedMinutes: 10,
      done: nextUnit ? (state.units[nextUnit.id]?.stars ?? 0) > 0 : false,
      targetUnitId: nextUnit?.id,
    },
    {
      id: 'mistakes',
      titleBn: 'ভুলের ঝুড়ি পরিষ্কার',
      titleEn: 'Clear Mistakes Deck',
      subtitleBn:
        openMistakes > 0
          ? `${openMistakes}টি ভুল উত্তর আবার অনুশীলন করুন`
          : 'কোনো বাকি ভুল নেই — চমৎকার!',
      subtitleEn:
        openMistakes > 0
          ? `${openMistakes} missed items waiting to master`
          : 'Mistakes deck is clear!',
      estimatedMinutes: 4,
      done: openMistakes === 0,
    },
  ];

  return {
    steps,
    todayMinutes,
    weeklyMinutes,
    nextUnit,
  };
}

export function calculateUnitStars(scorePercent: number): 0 | 1 | 2 | 3 {
  if (scorePercent >= 90) return 3;
  if (scorePercent >= 75) return 2;
  if (scorePercent >= 60) return 1;
  return 0;
}
