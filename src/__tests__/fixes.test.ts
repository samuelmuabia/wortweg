import { describe, expect, it } from 'vitest';
import { getDisplayStreak } from '../engine/dailyPlan';
import { mergeProgressStates } from '../services/cloudSync';
import { DEFAULT_PROGRESS } from '../services/storage';
import type { MistakeEntry } from '../types/progress';

const mistake = (over: Partial<MistakeEntry>): MistakeEntry => ({
  id: 'm1',
  unitId: 'a1-u1',
  promptDe: 'x',
  promptBn: 'x',
  promptEn: 'x',
  userAnswer: 'a',
  correctAnswer: 'b',
  explanationBn: '',
  explanationEn: '',
  wrongCount: 1,
  resolved: false,
  updatedAt: 1,
  ...over,
});

describe('getDisplayStreak', () => {
  it('keeps the streak for today and yesterday, resets after a gap', () => {
    expect(getDisplayStreak('2026-12-11', 5, '2026-12-11')).toBe(5);
    expect(getDisplayStreak('2026-12-10', 5, '2026-12-11')).toBe(5);
    expect(getDisplayStreak('2026-12-08', 5, '2026-12-11')).toBe(0);
    expect(getDisplayStreak(null, 5, '2026-12-11')).toBe(0);
  });
});

describe('mergeProgressStates fixes', () => {
  it('keeps a mistake open when it was missed again after being resolved', () => {
    const local = { ...DEFAULT_PROGRESS, mistakes: { m1: mistake({ resolved: true, updatedAt: 1 }) } };
    const remote = { mistakes: { m1: mistake({ resolved: false, wrongCount: 2, updatedAt: 5 }) } };
    const merged = mergeProgressStates(local, remote);
    expect(merged.mistakes.m1.resolved).toBe(false);
    expect(merged.mistakes.m1.wrongCount).toBe(2);
  });

  it('caps mock exam history at 20', () => {
    const attempts = Array.from({ length: 15 }, (_, i) => ({ id: `x${i}`, completedAt: i }) as never);
    const other = Array.from({ length: 15 }, (_, i) => ({ id: `y${i}`, completedAt: 100 + i }) as never);
    const merged = mergeProgressStates(
      { ...DEFAULT_PROGRESS, mockExams: attempts },
      { mockExams: other }
    );
    expect((merged.mockExams ?? []).length).toBeLessThanOrEqual(20);
  });
});

import { stableStringify } from '../services/cloudSync';

describe('auto sync stability', () => {
  it('stableStringify ignores key order, and merging the same data twice changes nothing', () => {
    expect(stableStringify({ a: 1, b: { y: 2, x: 3 } })).toBe(stableStringify({ b: { x: 3, y: 2 }, a: 1 }));
    const remote = { xp: 50, mistakes: { m1: mistake({ updatedAt: 3 }) } };
    const once = mergeProgressStates(DEFAULT_PROGRESS, remote);
    const twice = mergeProgressStates(once, remote);
    expect(stableStringify(twice)).toBe(stableStringify(once));
  });
});
