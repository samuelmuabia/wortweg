import type { CEFRLevel, VocabWord } from '../types/content';
import type { SRSCardProgress } from '../types/progress';

export type QuizKind = 'de_to_meaning' | 'meaning_to_de' | 'article';

export interface QuizQuestion {
  id: string;
  kind: QuizKind;
  wordId: string;
  prompt: string;
  options: string[];
  answer: string;
}

export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function displayWord(w: VocabWord): string {
  return w.article ? `${w.article} ${w.word}` : w.word;
}

/** Words the learner knows least come first: wrong/lapsed cards, then due, then new, then the rest. */
export function weightWords(
  words: VocabWord[],
  cards: Record<string, SRSCardProgress>,
  now: number,
  rand: () => number = Math.random
): VocabWord[] {
  const score = (w: VocabWord) => {
    const c = cards[w.id];
    let s = 1;
    if (!c) s = 2;
    else {
      if (c.dueAt <= now) s += 2;
      if (c.lapses > 0) s += 2;
      if (c.repetitions < 2) s += 1;
    }
    return s * (0.5 + rand());
  };
  return [...words].sort((a, b) => score(b) - score(a));
}

export function buildQuiz(opts: {
  vocab: VocabWord[];
  cards: Record<string, SRSCardProgress>;
  levels: CEFRLevel[];
  lang: 'bn' | 'en';
  count?: number;
  now?: number;
  rand?: () => number;
}): QuizQuestion[] {
  const { vocab, cards, levels, lang, count = 10, now = Date.now(), rand = Math.random } = opts;
  const pool = vocab.filter((w) => levels.includes(w.level));
  if (pool.length < 4) return [];
  const meaning = (w: VocabWord) => (lang === 'bn' ? w.meaningBn : w.meaningEn);
  const picks = weightWords(pool, cards, now, rand).slice(0, count);
  const questions: QuizQuestion[] = [];

  picks.forEach((w, i) => {
    const hasArticle = Boolean(w.article);
    const roll = rand();
    const kind: QuizKind = hasArticle && roll < 0.25 ? 'article' : roll < 0.65 ? 'de_to_meaning' : 'meaning_to_de';

    if (kind === 'article') {
      questions.push({
        id: `q${i}-${w.id}`,
        kind,
        wordId: w.id,
        prompt: w.word,
        options: ['der', 'die', 'das'],
        answer: w.article as string,
      });
      return;
    }

    const sameKind = pool.filter(
      (o) => o.id !== w.id && o.partOfSpeech === w.partOfSpeech && meaning(o) !== meaning(w) && displayWord(o) !== displayWord(w)
    );
    const others = (sameKind.length >= 3 ? sameKind : pool.filter((o) => o.id !== w.id && meaning(o) !== meaning(w) && displayWord(o) !== displayWord(w)));
    const distractors = shuffle(others, rand).slice(0, 3);
    if (kind === 'de_to_meaning') {
      questions.push({
        id: `q${i}-${w.id}`,
        kind,
        wordId: w.id,
        prompt: displayWord(w),
        options: shuffle([meaning(w), ...distractors.map(meaning)], rand),
        answer: meaning(w),
      });
    } else {
      questions.push({
        id: `q${i}-${w.id}`,
        kind,
        wordId: w.id,
        prompt: meaning(w),
        options: shuffle([displayWord(w), ...distractors.map(displayWord)], rand),
        answer: displayWord(w),
      });
    }
  });

  // options must be unique
  return questions.filter((q) => new Set(q.options).size === q.options.length);
}

/** Case/spacing/trailing-punctuation tolerant comparison for typed-style answers. */
export function sameAnswer(a: string, b: string): boolean {
  const n = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/u, '').toLowerCase();
  return n(a) === n(b);
}
