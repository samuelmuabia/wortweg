import type { CEFRLevel, ExerciseItem } from '../types/content';
import type { MistakeEntry, SRSCardProgress } from '../types/progress';
import { classifyMistake } from './feedback';

export type ReviewQuality = 'again' | 'hard' | 'good' | 'easy';

const QUALITY_SCORE: Record<ReviewQuality, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialCard(wordId: string, level: CEFRLevel, now = Date.now()): SRSCardProgress {
  return {
    wordId,
    level,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: now,
    lastReviewedAt: 0,
    lapses: 0,
  };
}

/**
 * SM-2 spaced repetition step adapted for mobile micro-sessions.
 */
export function reviewSRSCard(
  card: SRSCardProgress,
  quality: ReviewQuality,
  now = Date.now()
): SRSCardProgress {
  const q = QUALITY_SCORE[quality];
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let lapses = card.lapses;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 4;
    } else {
      intervalDays = Math.round(card.intervalDays * card.easeFactor);
    }
    if (quality === 'hard') {
      intervalDays = Math.max(1, Math.round(intervalDays * 0.75));
    } else if (quality === 'easy') {
      intervalDays = Math.max(2, Math.round(intervalDays * 1.35));
    }
    repetitions += 1;
  }

  const nextEase = Math.max(
    1.3,
    Number((card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  // If "again", schedule within 10 minutes so the learner sees it again in the same/next session.
  const dueOffset = quality === 'again' ? 10 * 60 * 1000 : intervalDays * DAY_MS;

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor: nextEase,
    dueAt: now + dueOffset,
    lastReviewedAt: now,
    lapses,
  };
}

export function getDueCards(
  cards: Record<string, SRSCardProgress>,
  now = Date.now(),
  limit = 25
): SRSCardProgress[] {
  return Object.values(cards)
    .filter((c) => c.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, limit);
}

export function recordMistake(
  existing: Record<string, MistakeEntry>,
  unitId: string,
  exercise: ExerciseItem,
  userAnswer: string,
  now = Date.now()
): Record<string, MistakeEntry> {
  const prev = existing[exercise.id];
  const found = classifyMistake(exercise, userAnswer);
  return {
    ...existing,
    [exercise.id]: {
      id: exercise.id,
      unitId,
      promptDe: exercise.promptDe || exercise.audioText || '',
      promptBn: exercise.promptBn,
      promptEn: exercise.promptEn,
      userAnswer,
      correctAnswer: exercise.correctAnswer,
      explanationBn: exercise.explanationBn,
      explanationEn: exercise.explanationEn,
      wrongCount: (prev?.wrongCount ?? 0) + 1,
      // Only a proven kind of mistake is stored; a guess would mislabel the learner's weak spots.
      ...(found.confidence === 'high' ? { category: found.category } : {}),
      resolved: false,
      updatedAt: now,
    },
  };
}

export function resolveMistake(
  existing: Record<string, MistakeEntry>,
  mistakeId: string,
  now = Date.now()
): Record<string, MistakeEntry> {
  const prev = existing[mistakeId];
  if (!prev) return existing;
  return {
    ...existing,
    [mistakeId]: {
      ...prev,
      resolved: true,
      updatedAt: now,
    },
  };
}

/** Short "when will I see it again" label for a review button, e.g. "10 min", "4 d". */
export function nextIntervalLabel(card: SRSCardProgress, quality: ReviewQuality, lang: 'bn' | 'en'): string {
  const next = reviewSRSCard(card, quality, 0);
  if (quality === 'again') return lang === 'bn' ? '১০ মি.' : '10 min';
  const d = next.intervalDays;
  if (d >= 60) return lang === 'bn' ? `${Math.round(d / 30)} মাস` : `${Math.round(d / 30)} mo`;
  return lang === 'bn' ? `${d} দিন` : `${d} d`;
}
