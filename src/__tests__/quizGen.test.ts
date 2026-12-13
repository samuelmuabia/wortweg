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
