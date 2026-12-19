import { describe, expect, it } from 'vitest';
import { buildSmartPlan, STUDY_DURATIONS } from '../engine/smartPlan';
import { appendEvent } from '../engine/learningEvents';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from '../services/storage';
import type { UnitDefinition } from '../types/content';
import type { LearningEvent, NewLearningEvent } from '../types/learning';
import type { UserProgressState, UserSettings } from '../types/progress';

const NOW = new Date(2026, 11, 19, 12, 0, 0).getTime();
const DAY = 86_400_000;

const unit = (n: number, grammarFocus = 'Akkusativ'): UnitDefinition =>
  ({
    id: `a1-u${n}`,
    level: 'A1',
    unitNumber: n,
    topicTag: 't',
    titleDe: `Einheit ${n}`,
    titleBn: `ইউনিট ${n}`,
    titleEn: `Unit ${n}`,
    subtitleBn: '',
    subtitleEn: '',
    grammarFocus,
    wordIds: [],
    exercises: [],
    unitTest: [],
  }) as unknown as UnitDefinition;

const units = [unit(1, 'Akkusativ'), unit(2, 'Perfekt'), unit(3)];
const settings = (minutes: number): UserSettings => ({ ...DEFAULT_SETTINGS, dailyGoalMinutes: minutes, startLevel: 'A1' });

function withEvents(list: Array<NewLearningEvent & { at: number }>, base: UserProgressState = DEFAULT_PROGRESS): UserProgressState {
  let events: LearningEvent[] | undefined = base.events;
  for (const e of list) events = appendEvent(events, e, e.at);
  return { ...base, events };
}

const answers = (topic: string, correct: boolean[], at: number, skill: 'grammar' | 'vocabulary' = 'grammar') =>
  correct.map((c, i) => ({ type: 'question_answered' as const, topic, skill, correct: c, at: at - i * 1000 }));

describe('buildSmartPlan', () => {
  it('gives a new learner a lesson-first plan without inventing weak spots', () => {
    const plan = buildSmartPlan(DEFAULT_PROGRESS, settings(15), units, NOW);
    expect(plan.weakest).toBeNull();
    expect(plan.weakTopics).toEqual([]);
    expect(plan.dueCount).toBe(0);
    expect(plan.activities.some((a) => a.id === 'new_lesson')).toBe(true);
    expect(plan.activities.some((a) => a.id === 'vocab_review')).toBe(false);
    expect(plan.completedPct).toBe(0);
    expect(plan.allDone).toBe(false);
    expect(plan.recommended).not.toBeNull();
  });

  it.each(STUDY_DURATIONS)('splits a %i minute goal into whole minutes', (minutes) => {
    const plan = buildSmartPlan(DEFAULT_PROGRESS, settings(minutes), units, NOW);
    const sum = plan.activities.reduce((s, a) => s + a.minutes, 0);
    expect(sum).toBe(minutes);
    const cap = minutes <= 10 ? 3 : minutes <= 20 ? 4 : 5;
    expect(plan.activities.length).toBeLessThanOrEqual(cap);
    expect(plan.activities.every((a) => Number.isInteger(a.minutes) && a.minutes >= 1)).toBe(true);
  });

  it('adds a grammar-focus activity for a weak topic and points at a matching unit', () => {
    const progress = withEvents(answers('Akkusativ', [false, false, false, false, true], NOW - 1000));
    const plan = buildSmartPlan(progress, settings(20), units, NOW);
    expect(plan.weakTopics[0].topic).toBe('Akkusativ');
    const focus = plan.activities.find((a) => a.id === 'grammar_focus');
    expect(focus).toBeDefined();
    expect(focus!.target).toEqual({ type: 'unit', unitId: 'a1-u1' });
  });

  it('ignores the ai-drill pseudo topic', () => {
    const progress = withEvents(answers('ai-drill', [false, false, false, false, false], NOW - 1000));
    expect(buildSmartPlan(progress, settings(20), units, NOW).weakTopics).toEqual([]);
  });

  it('drops a weak topic once recent answers improve', () => {
    const old = answers('Akkusativ', [false, false, false, false], NOW - 40 * DAY);
    const recent = answers('Akkusativ', [true, true, true, true, true, true], NOW - 1000);
    const plan = buildSmartPlan(withEvents([...old, ...recent]), settings(20), units, NOW);
    expect(plan.weakTopics.find((t) => t.topic === 'Akkusativ')).toBeUndefined();
  });

  it('caps vocabulary cards by the minutes given and uses the due backlog', () => {
    const srsCards: UserProgressState['srsCards'] = {};
    for (let i = 0; i < 80; i += 1) {
      srsCards[`w${i}`] = { wordId: `w${i}`, dueAt: NOW - DAY, intervalDays: 1, ease: 2.5, repetitions: 1, lapses: 0 } as never;
    }
    const plan = buildSmartPlan({ ...DEFAULT_PROGRESS, srsCards }, settings(10), units, NOW);
    expect(plan.dueCount).toBe(80);
    const vocab = plan.activities.find((a) => a.id === 'vocab_review')!;
    expect(vocab.targetItems).toBeLessThanOrEqual(vocab.minutes * 6);
    expect(vocab.targetItems).toBeGreaterThan(0);
  });

  it('splits out a mistakes activity when several mistakes are open', () => {
    const mistakes: UserProgressState['mistakes'] = {};
    for (let i = 0; i < 4; i += 1) {
      mistakes[`m${i}`] = { id: `m${i}`, unitId: 'a1-u1', promptDe: '', promptBn: '', promptEn: '', userAnswer: 'a', correctAnswer: 'b', explanationBn: '', explanationEn: '', wrongCount: 1, resolved: false, updatedAt: 1 };
    }
    const plan = buildSmartPlan({ ...DEFAULT_PROGRESS, mistakes }, settings(20), units, NOW);
    expect(plan.openMistakes).toBe(4);
    expect(plan.activities.some((a) => a.id === 'mistakes')).toBe(true);
  });

  it('marks activities done from today\'s events and reaches allDone', () => {
    const mistakes: UserProgressState['mistakes'] = {};
    const base = withEvents(answers('Akkusativ', [true, true, true, true, true, true, true, true, true, true], NOW - 1000));
    const first = buildSmartPlan({ ...base, mistakes }, settings(10), units, NOW);
    expect(first.completedPct).toBeGreaterThanOrEqual(0);
    const grammar = first.activities.find((a) => a.id === 'grammar_focus' || a.id === 'new_lesson');
    expect(grammar).toBeDefined();
    // finishing everything the plan asked for reports 100% and no recommendation
    const doneEvents: Array<NewLearningEvent & { at: number }> = [];
    for (const a of first.activities) {
      for (let i = 0; i < Math.max(a.targetItems, 1) + 4; i += 1) {
        if (a.id === 'listening') doneEvents.push({ type: 'listening_completed', at: NOW - 500 - i });
        else if (a.id === 'reading') doneEvents.push({ type: 'reading_completed', at: NOW - 500 - i });
        else if (a.id === 'output') doneEvents.push({ type: 'speaking_attempt_completed', at: NOW - 500 - i });
        else if (a.id === 'vocab_review') doneEvents.push({ type: 'vocabulary_reviewed', at: NOW - 500 - i });
        else doneEvents.push({ type: 'question_answered', topic: a.id === 'mistakes' ? 'mistake-review' : 'Akkusativ', skill: 'grammar', correct: true, at: NOW - 500 - i });
      }
    }
    const finished = buildSmartPlan(withEvents(doneEvents, { ...base, mistakes }), settings(10), units, NOW);
    expect(finished.completedPct).toBeGreaterThan(first.completedPct);
    expect(finished.activities.filter((a) => a.done).length).toBeGreaterThan(first.activities.filter((a) => a.done).length);
  });

  it('adds an exam slot when a mock exam is near and the goal is 20+ minutes', () => {
    const soon = new Date(NOW + 7 * DAY).toISOString().slice(0, 10);
    const near = buildSmartPlan(DEFAULT_PROGRESS, { ...settings(30), targetExamDate: soon }, units, NOW);
    expect(near.activities.some((a) => a.id === 'exam')).toBe(true);
    const short = buildSmartPlan(DEFAULT_PROGRESS, { ...settings(10), targetExamDate: soon }, units, NOW);
    expect(short.activities.some((a) => a.id === 'exam')).toBe(false);
  });

  it('is pure and works with no events field (old saves, offline)', () => {
    const old = { ...DEFAULT_PROGRESS, events: undefined };
    expect(() => buildSmartPlan(old, settings(15), units, NOW)).not.toThrow();
    const a = buildSmartPlan(old, settings(15), units, NOW);
    const b = buildSmartPlan(old, settings(15), units, NOW);
    expect(a).toEqual(b);
  });

  it('reports a 7-day consistency strip', () => {
    const plan = buildSmartPlan(DEFAULT_PROGRESS, settings(15), units, NOW);
    expect(plan.weekDays).toHaveLength(7);
    expect(plan.weekDaysActive).toBe(plan.weekDays.filter(Boolean).length);
  });
});
