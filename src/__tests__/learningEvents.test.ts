import { describe, expect, it } from 'vitest';
import { appendEvent, categoryCounts, MAX_LEARNING_EVENTS, mergeEvents, topicStats } from '../engine/learningEvents';
import { mergeProgressStates } from '../services/cloudSync';
import { DEFAULT_PROGRESS } from '../services/storage';
import type { LearningEvent } from '../types/learning';

describe('learning events', () => {
  it('appends with an id and timestamp, and keeps only the newest events', () => {
    let log: LearningEvent[] | undefined;
    for (let i = 0; i < MAX_LEARNING_EVENTS + 25; i += 1) {
      log = appendEvent(log, { type: 'question_answered', correct: true, itemId: `q${i}` }, 1000 + i);
    }
    expect(log).toHaveLength(MAX_LEARNING_EVENTS);
    expect(log![0].itemId).toBe('q25');
    expect(new Set(log!.map((e) => e.id)).size).toBe(log!.length);
  });

  it('merges two devices without duplicates or losing newer events', () => {
    const a = appendEvent(undefined, { type: 'lesson_started' }, 1);
    const b = appendEvent(a, { type: 'lesson_completed' }, 5);
    const other = appendEvent(a, { type: 'question_answered', correct: false }, 3);
    const merged = mergeEvents(b, other);
    expect(merged.map((e) => e.at)).toEqual([1, 3, 5]);
    expect(mergeEvents(undefined, undefined)).toEqual([]);
  });

  it('computes topic accuracy only once there are enough attempts', () => {
    let log: LearningEvent[] | undefined;
    const add = (topic: string, correct: boolean) => {
      log = appendEvent(log, { type: 'question_answered', topic, correct });
    };
    [true, false, false, false].forEach((c) => add('Akkusativ', c));
    [true, true, true].forEach((c) => add('Perfekt', c));
    add('Dativ', false);
    const stats = topicStats(log);
    expect(stats.map((s) => s.topic)).toEqual(['Akkusativ', 'Perfekt']);
    expect(stats[0].accuracy).toBeCloseTo(0.25);
  });

  it('counts wrong answers per category', () => {
    let log: LearningEvent[] | undefined;
    log = appendEvent(log, { type: 'question_answered', correct: false, category: 'article' });
    log = appendEvent(log, { type: 'question_answered', correct: false, category: 'article' });
    log = appendEvent(log, { type: 'question_answered', correct: true });
    expect(categoryCounts(log)).toEqual({ article: 2 });
  });
});

describe('upgrade safety', () => {
  it('keeps an old save (no events, no categories) working', () => {
    const old = { ...DEFAULT_PROGRESS, events: undefined, xp: 120, mistakes: { m1: { id: 'm1', unitId: 'u', promptDe: '', promptBn: '', promptEn: '', userAnswer: 'a', correctAnswer: 'b', explanationBn: '', explanationEn: '', wrongCount: 2, resolved: false, updatedAt: 5 } } };
    const merged = mergeProgressStates(old, { ...DEFAULT_PROGRESS, events: [{ id: 'x', type: 'lesson_started', at: 9 }] });
    expect(merged.xp).toBe(120);
    expect(merged.mistakes.m1.wrongCount).toBe(2);
    expect(merged.mistakes.m1.category).toBeUndefined();
    expect(merged.events).toHaveLength(1);
  });
});

describe('cloud sync safety', () => {
  it('strips undefined fields so Firestore accepts the save', async () => {
    const { stripUndefined } = await import('../services/cloudSync');
    const out = stripUndefined({ mistakes: { a: { wrongCount: 1, category: undefined } } });
    expect('category' in out.mistakes.a).toBe(false);
  });
});
