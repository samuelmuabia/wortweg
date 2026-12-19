import { describe, expect, it } from 'vitest';
import { buildQuiz, sameAnswer, shuffle, weightWords } from '../engine/quizGen';
import type { VocabWord } from '../types/content';
import type { SRSCardProgress } from '../types/progress';

const mk = (i: number, article: 'der' | 'die' | 'das' | null = 'der'): VocabWord =>
  ({
    id: `w${i}`,
    level: 'A1',
    unitId: 'a1-u1',
    word: `Wort${i}`,
    article,
    plural: null,
    partOfSpeech: article ? 'noun' : 'verb',
    meaningBn: `বাংলা${i}`,
    meaningEn: `english${i}`,
    examples: [{ de: 'a', bn: 'a', en: 'a' }, { de: 'b', bn: 'b', en: 'b' }],
  }) as unknown as VocabWord;

const vocab = Array.from({ length: 20 }, (_, i) => mk(i));

describe('quizGen', () => {
  it('builds questions whose answer is always among unique options', () => {
    const qs = buildQuiz({ vocab, cards: {}, levels: ['A1'], lang: 'en', count: 10 });
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(q.options).toContain(q.answer);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
  });

  it('returns nothing when the level has too few words', () => {
    expect(buildQuiz({ vocab: vocab.slice(0, 3), cards: {}, levels: ['A1'], lang: 'bn' })).toEqual([]);
    expect(buildQuiz({ vocab, cards: {}, levels: ['B1'], lang: 'bn' })).toEqual([]);
  });

  it('puts weak words ahead of well-known ones', () => {
    const card = (wordId: string, over: Partial<SRSCardProgress>): SRSCardProgress => ({
      wordId, level: 'A1', repetitions: 6, intervalDays: 30, easeFactor: 2.5,
      dueAt: Date.now() + 1e9, lastReviewedAt: 0, lapses: 0, ...over,
    });
    const cards = {
      w0: card('w0', {}),
      w1: card('w1', { lapses: 3, repetitions: 0, dueAt: 0 }),
    };
    const ordered = weightWords([vocab[0], vocab[1]], cards, Date.now(), () => 0.5);
    expect(ordered[0].id).toBe('w1');
  });

  it('shuffle keeps all items, sameAnswer ignores case and trailing punctuation', () => {
    expect(shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
    expect(sameAnswer(' Ich  bin müde. ', 'ich bin müde')).toBe(true);
    expect(sameAnswer('der', 'die')).toBe(false);
  });
});

import { buildSessionQuestions, sameGerman } from '../engine/quizGen';
import type { MistakeEntry } from '../types/progress';

describe('typed answers and daily session', () => {
  it('accepts ae/oe/ue/ss for umlauts and ß, ignores case and final dot', () => {
    expect(sameGerman('Maedchen', 'Mädchen')).toBe(true);
    expect(sameGerman('die strasse.', 'die Straße')).toBe(true);
    expect(sameGerman('der Tisch', 'die Tisch')).toBe(false);
  });

  it('builds typed questions in typed mode', () => {
    const qs = buildQuiz({ vocab, cards: {}, levels: ['A1'], lang: 'en', count: 20, typed: true, rand: () => 0.9 });
    expect(qs.some((q) => q.kind === 'type_de' && q.options.length === 0)).toBe(true);
  });

  it('mixes open mistakes (typed) with word questions and skips resolved ones', () => {
    const m = (id: string, resolved: boolean): MistakeEntry => ({
      id, unitId: 'u', promptDe: 'Ich ___ müde.', promptBn: 'x', promptEn: 'I am tired', userAnswer: 'a',
      correctAnswer: 'bin', explanationBn: '', explanationEn: '', wrongCount: 1, resolved, updatedAt: 1,
    });
    const qs = buildSessionQuestions({
      vocab, cards: {}, mistakes: [m('m1', false), m('m2', true)], levels: ['A1'], lang: 'en', count: 15,
    });
    const mistakeQs = qs.filter((q) => q.kind === 'type_mistake');
    expect(mistakeQs).toHaveLength(1);
    expect(mistakeQs[0].mistakeId).toBe('m1');
    expect(qs.length).toBeLessThanOrEqual(15);
    expect(qs.length).toBeGreaterThan(5);
  });
});

describe('mistake review without a German prompt', () => {
  it('turns a choice-style mistake into a choice, not a blind typing task', () => {
    const m = (id: string, correct: string, wrong: string, de = ''): MistakeEntry => ({
      id, unitId: 'u', promptDe: de, promptBn: 'সঠিক প্রশ্ন:', promptEn: 'Which question is correct?',
      userAnswer: wrong, correctAnswer: correct, explanationBn: '', explanationEn: '', wrongCount: 1, resolved: false, updatedAt: 1,
    });
    const qs = buildSessionQuestions({
      vocab: [], cards: {}, levels: ['A1'], lang: 'en', count: 15,
      mistakes: [m('a', 'Wie heißt du?', 'Wie du heißt?'), m('b', 'Ich komme aus Indien.', 'Ich aus Indien komme.'), m('c', 'Gern', 'gern', 'Typ: ___')],
    }).filter((q) => q.kind === 'type_mistake');
    const a = qs.find((q) => q.mistakeId === 'a')!;
    expect(a.options).toContain('Wie heißt du?');
    expect(a.options).toContain('Wie du heißt?');
    // a mistake that has its own German prompt is still typed
    expect(qs.find((q) => q.mistakeId === 'c')!.options).toEqual([]);
  });
});
