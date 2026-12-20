import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GRAMMAR_TOPICS, buildLabQuestions, topicMastery, unitsForTopic } from '../engine/grammarLab';
import type { UnitDefinition } from '../types/content';
import type { LearningEvent } from '../types/learning';

const units = (['a1', 'a2', 'b1'] as const).flatMap(
  (l) => JSON.parse(readFileSync(`public/content/${l}/units_${l}.json`, 'utf8')) as UnitDefinition[]
);
const NOW = Date.UTC(2026, 11, 20);

const answer = (topic: string, correct: boolean, ageDays = 0): LearningEvent =>
  ({ id: `${topic}${Math.random()}`, type: 'question_answered', topic, correct, skill: 'grammar', at: NOW - ageDays * 86_400_000 }) as LearningEvent;

describe('grammar lab content', () => {
  it('every topic links to lessons of its own level and has practice questions', () => {
    for (const t of GRAMMAR_TOPICS) {
      const linked = unitsForTopic(t, units);
      expect(linked.length, t.id).toBeGreaterThan(0);
      expect(buildLabQuestions(t, units, 8).length, t.id).toBeGreaterThanOrEqual(5);
    }
  });
  it('is bilingual and each diagram has a verb', () => {
    for (const t of GRAMMAR_TOPICS) {
      expect(t.titleBn && t.titleEn && t.ruleBn && t.ruleEn && t.trapBn && t.trapEn, t.id).toBeTruthy();
      for (const d of t.diagrams) expect(d.parts.some((p) => p.role === 'verb' || p.role === 'inf'), `${t.id}/${d.labelEn}`).toBe(true);
    }
  });
  it('practice questions have the right answer among the options', () => {
    for (const t of GRAMMAR_TOPICS) {
      for (const q of buildLabQuestions(t, units, 20)) expect(q.exercise.options).toContain(q.exercise.correctAnswer);
    }
  });
});

describe('mastery', () => {
  const topic = GRAMMAR_TOPICS.find((t) => t.id === 'akkusativ')!;
  const focus = unitsForTopic(topic, units)[0].grammarFocus;
  it('stays "new" without enough evidence and never invents an accuracy', () => {
    expect(topicMastery(topic, units, [], NOW)).toEqual({ level: 'new', attempts: 0, accuracy: null });
    expect(topicMastery(topic, units, [answer(focus, true)], NOW).level).toBe('new');
  });
  it('reaches mastered with many recent correct answers and ignores other topics', () => {
    const ev = [...Array(10)].map(() => answer(focus, true)).concat([answer('something else', false), answer('something else', false)]);
    const m = topicMastery(topic, units, ev, NOW);
    expect(m.level).toBe('mastered');
    expect(m.accuracy).toBeGreaterThan(0.99);
  });
  it('recent mistakes outweigh old successes, and a weak topic is "learning"', () => {
    const ev = [...Array(8)].map(() => answer(focus, true, 60)).concat([...Array(6)].map(() => answer(focus, false, 0)));
    expect(topicMastery(topic, units, ev, NOW).level).toBe('learning');
  });
});
