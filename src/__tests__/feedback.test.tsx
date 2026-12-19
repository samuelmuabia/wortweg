import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/AudioButton', () => ({ AudioButton: () => null }));
vi.mock('../ai', () => ({ explainMistakeWithAI: vi.fn() }));

import { explainMistakeWithAI } from '../ai';
import { makeExplainValidator } from '../ai/explain';
import { buildFeedback, classifyMistake, reliableArticleHint } from '../engine/feedback';
import { recordMistake } from '../engine/sm2';
import { FeedbackPanel } from '../components/FeedbackPanel';
import type { ExerciseItem, VocabWord } from '../types/content';

const base: ExerciseItem = {
  id: 'e1',
  type: 'gap_fill',
  promptBn: 'খালি জায়গা পূরণ করুন',
  promptEn: 'Fill the gap',
  promptDe: 'Ich gehe ___ Schule.',
  options: ['der', 'die', 'zur', 'das'],
  correctAnswer: 'zur',
  explanationBn: "'zu der' সংক্ষেপে 'zur'।",
  explanationEn: "'zu der' contracts to 'zur'.",
};

describe('classifyMistake', () => {
  it('names an article mistake only when both answers are base articles', () => {
    const ex = { ...base, type: 'article_tap' as const, options: ['der', 'die', 'das'], correctAnswer: 'die' };
    expect(classifyMistake(ex, 'der')).toMatchObject({ category: 'article', confidence: 'high' });
  });

  it('treats der/den/dem style answers as an uncertain case guess, not a proven one', () => {
    const ex = { ...base, options: ['der', 'den', 'dem'], correctAnswer: 'dem' };
    expect(classifyMistake(ex, 'den')).toMatchObject({ category: 'case', confidence: 'low' });
  });

  it('does not label a different kind of mistake from the zur example', () => {
    // "die" vs "zur": one is an article, the other a contraction. Not enough evidence for a specific cause.
    const found = classifyMistake(base, 'die');
    expect(found.confidence === 'high' && found.category !== 'other').toBe(false);
  });

  it('detects wrong prepositions', () => {
    const ex = { ...base, options: ['mit', 'zu', 'für'], correctAnswer: 'mit', promptDe: 'Ich fahre ___ dem Bus.' };
    expect(classifyMistake(ex, 'für')).toMatchObject({ category: 'preposition', confidence: 'high' });
  });

  it('separates word order from missing words in sentence builders', () => {
    const sb: ExerciseItem = { ...base, type: 'sentence_builder', correctAnswer: 'Heute gehe ich zur Universität.' };
    const order = classifyMistake(sb, 'Heute ich gehe zur Universität.');
    expect(order).toMatchObject({ category: 'word_order', confidence: 'high' });
    expect(order.firstDiff).toMatchObject({ at: 1, want: 'gehe', got: 'ich' });
    const missing = classifyMistake(sb, 'Heute gehe ich Universität.');
    expect(missing.category).toBe('sentence_structure');
    expect(missing.missing).toContain('zur');
  });

  it('finds typed spelling slips and listening mistakes', () => {
    const typed: ExerciseItem = { ...base, options: undefined, correctAnswer: 'Wohnung' };
    expect(classifyMistake(typed, 'Wonung')).toMatchObject({ category: 'spelling', confidence: 'high' });
    expect(classifyMistake({ ...base, type: 'audio_match' }, 'die').category).toBe('listening');
  });

  it('does not misread a Präteritum plural question as a plural mistake', () => {
    const ex: ExerciseItem = {
      ...base,
      promptDe: 'Meine Nachbarn ___ mir.',
      options: ['halfen', 'half', 'geholfen'],
      correctAnswer: 'halfen',
      explanationEn: 'Präteritum plural of helfen is halfen.',
    };
    expect(classifyMistake(ex, 'geholfen').category).toBe('verb_form');
  });

  it('falls back to other when there is no evidence', () => {
    const ex: ExerciseItem = { ...base, options: ['Haus', 'Auto', 'Buch'], correctAnswer: 'Haus', promptDe: 'Das ist mein ___.' };
    expect(classifyMistake(ex, 'Buch').category).toBe('other');
  });
});

describe('buildFeedback', () => {
  const word = {
    id: 'w1', word: 'Wohnung', article: 'die', plural: 'Wohnungen', meaningBn: 'ফ্ল্যাট', meaningEn: 'flat',
    examples: [{ de: 'Die Wohnung ist klein.', bn: 'ফ্ল্যাটটা ছোট।', en: 'The flat is small.' }, { de: 'x', bn: 'x', en: 'x' }],
  } as unknown as VocabWord;

  it('uses the word data and a reliable ending hint for article mistakes', () => {
    const ex: ExerciseItem = { ...base, type: 'article_tap', correctAnswer: 'die', options: ['der', 'die', 'das'], targetWordId: 'w1' };
    const fb = buildFeedback({ exercise: ex, userAnswer: 'der', word });
    expect(fb.whyEn).toContain('article of Wohnung is die');
    expect(fb.whyEn).toContain('-ung');
    expect(fb.example?.de).toBe('Die Wohnung ist klein.');
    expect(fb.warnBn).not.toBe('');
  });

  it('only gives ending hints that always hold', () => {
    expect(reliableArticleHint('Zeitung')?.article).toBe('die');
    expect(reliableArticleHint('Mädchen')?.article).toBe('das');
    expect(reliableArticleHint('Tisch')).toBeNull();
  });
});

describe('recordMistake categories', () => {
  it('stores a category only when it is proven', () => {
    const art = recordMistake({}, 'u', { ...base, type: 'article_tap', correctAnswer: 'die', options: ['der', 'die', 'das'] }, 'der');
    expect(art.e1.category).toBe('article');
    const guess = recordMistake({}, 'u', { ...base, options: ['der', 'den', 'dem'], correctAnswer: 'dem' }, 'den');
    expect(guess.e1.category).toBeUndefined();
  });
});

describe('AI explanation validation', () => {
  const ok = { correctAnswerEcho: 'zur', whyBn: 'a', whyEn: 'b', exampleDe: 'Ich gehe zur Uni.', exampleBn: 'c', exampleEn: 'd' };
  it('accepts a matching answer and rejects one that changes the correct answer', () => {
    const v = makeExplainValidator('zur');
    expect(v(ok)).not.toBeNull();
    expect(v({ ...ok, correctAnswerEcho: 'zum' })).toBeNull();
    expect(v({ ...ok, whyEn: '' })).toBeNull();
    expect(v('nonsense')).toBeNull();
  });
});

describe('FeedbackPanel', () => {
  it('shows the evidence in Bengali, switches to English, and works without any AI key', () => {
    render(<FeedbackPanel lang="bn" level="A1" exercise={{ ...base, type: 'article_tap', correctAnswer: 'die', options: ['der', 'die', 'das'] }} userAnswer="der" />);
    expect(screen.getByText(/আপনি "der" বেছেছেন/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /AI/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /ভাষা বদলান/ }));
    expect(screen.getByText(/You chose "der"/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /নিয়ম ও আরও দেখুন/ }));
    expect(screen.getByText(/Every German noun has a fixed article/)).toBeInTheDocument();
  });

  it('shows AI text only after asking, labelled, and shows an error when the AI fails', async () => {
    vi.mocked(explainMistakeWithAI).mockResolvedValueOnce({ ok: false, code: 'unknown', messageBn: 'bn', messageEn: 'AI down' } as never);
    render(<FeedbackPanel lang="en" level="A1" exercise={base} userAnswer="die" aiCredentials={{ apiKey: 'AIzaKEY', model: 'm' }} />);
    fireEvent.click(screen.getByRole('button', { name: /Ask AI/i }));
    expect(await screen.findByText('AI down')).toBeInTheDocument();
    expect(screen.getByText(/contracts to 'zur'/)).toBeInTheDocument();
  });
});
