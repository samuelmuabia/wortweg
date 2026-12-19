import type { CEFRLevel, VocabWord } from '../types/content';
import type { MistakeEntry, SRSCardProgress } from '../types/progress';

export type QuizKind = 'de_to_meaning' | 'meaning_to_de' | 'article' | 'type_de' | 'type_mistake';

export interface QuizQuestion {
  id: string;
  kind: QuizKind;
  wordId: string;
  prompt: string;
  options: string[]; // empty = the learner types the answer
  answer: string;
  hint?: string;
  mistakeId?: string;
  exampleDe?: string;
  exampleTr?: string;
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

function exampleOf(w: VocabWord, lang: 'bn' | 'en') {
  const ex = w.examples?.[0];
  return { exampleDe: ex?.de, exampleTr: ex ? (lang === 'bn' ? ex.bn : ex.en) : undefined };
}

export function buildQuiz(opts: {
  vocab: VocabWord[];
  cards: Record<string, SRSCardProgress>;
  levels: CEFRLevel[];
  lang: 'bn' | 'en';
  count?: number;
  typed?: boolean;
  now?: number;
  rand?: () => number;
}): QuizQuestion[] {
  const { vocab, cards, levels, lang, count = 10, typed = false, now = Date.now(), rand = Math.random } = opts;
  const pool = vocab.filter((w) => levels.includes(w.level));
  if (pool.length < 4) return [];
  const picks = weightWords(pool, cards, now, rand).slice(0, count);
  const questions: QuizQuestion[] = [];
  picks.forEach((w, i) => {
    const q = questionForWord(w, i, pool, lang, typed, rand);
    if (q) questions.push(q);
  });
  return questions;
}

function questionForWord(
  w: VocabWord,
  i: number,
  pool: VocabWord[],
  lang: 'bn' | 'en',
  typed: boolean,
  rand: () => number
): QuizQuestion | null {
  const meaning = (x: VocabWord) => (lang === 'bn' ? x.meaningBn : x.meaningEn);
  const roll = rand();
  let kind: QuizKind =
    w.article && roll < 0.25 ? 'article' : roll < 0.65 ? 'de_to_meaning' : 'meaning_to_de';
  if (typed && kind === 'meaning_to_de') kind = 'type_de';
  const base = { id: `q${i}-${w.id}`, wordId: w.id, ...exampleOf(w, lang) };

  if (kind === 'article') {
    return { ...base, kind, prompt: w.word, options: ['der', 'die', 'das'], answer: w.article as string };
  }
  if (kind === 'type_de') {
    return { ...base, kind, prompt: meaning(w), options: [], answer: displayWord(w) };
  }
  const others = pool.filter(
    (o) => o.id !== w.id && meaning(o) !== meaning(w) && displayWord(o) !== displayWord(w)
  );
  const sameKind = others.filter((o) => o.partOfSpeech === w.partOfSpeech);
  const distractors = shuffle(sameKind.length >= 3 ? sameKind : others, rand).slice(0, 3);
  const options =
    kind === 'de_to_meaning'
      ? shuffle([meaning(w), ...distractors.map(meaning)], rand)
      : shuffle([displayWord(w), ...distractors.map(displayWord)], rand);
  if (new Set(options).size !== options.length) return null;
  return {
    ...base,
    kind,
    prompt: kind === 'de_to_meaning' ? displayWord(w) : meaning(w),
    options,
    answer: kind === 'de_to_meaning' ? meaning(w) : displayWord(w),
  };
}

/** A mixed daily session: missed items (typed), due cards, then weak or new words. */
export function buildSessionQuestions(opts: {
  vocab: VocabWord[];
  cards: Record<string, SRSCardProgress>;
  mistakes: MistakeEntry[];
  levels: CEFRLevel[];
  lang: 'bn' | 'en';
  count?: number;
  now?: number;
  rand?: () => number;
}): QuizQuestion[] {
  const { vocab, cards, mistakes, levels, lang, count = 15, now = Date.now(), rand = Math.random } = opts;
  const out: QuizQuestion[] = [];

  const openMistakes = mistakes.filter((m) => !m.resolved);
  shuffle(openMistakes, rand)
    .slice(0, Math.min(5, Math.floor(count / 3)))
    .forEach((m, i) => {
      // A choice exercise has no German prompt to type against. Typing a bare answer without its
      // options is unfair, so those come back as a choice between the right answer, the learner's
      // earlier wrong answer, and answers from other mistakes.
      const hasContext = Boolean(m.promptDe);
      let options: string[] = [];
      if (!hasContext && m.userAnswer && m.userAnswer.trim() !== m.correctAnswer.trim()) {
        const extras = openMistakes
          .filter((o) => o.id !== m.id)
          .flatMap((o) => [o.correctAnswer, o.userAnswer])
          .filter((x) => x && x.trim() !== m.correctAnswer.trim() && x.trim() !== m.userAnswer.trim());
        options = shuffle(
          Array.from(new Set([m.correctAnswer, m.userAnswer, ...shuffle(extras, rand).slice(0, 2)])),
          rand
        );
      }
      out.push({
        id: `m${i}-${m.id}`,
        kind: 'type_mistake',
        wordId: '',
        mistakeId: m.id,
        prompt: m.promptDe || m.promptEn || m.promptBn,
        hint: m.promptDe ? m.promptEn || m.promptBn : undefined,
        options,
        answer: m.correctAnswer,
      });
    });

  const pool = vocab.filter((w) => levels.includes(w.level));
  if (pool.length >= 4) {
    const dueIds = new Set(
      Object.values(cards)
        .filter((c) => c.dueAt <= now)
        .map((c) => c.wordId)
    );
    const due = pool.filter((w) => dueIds.has(w.id));
    const rest = weightWords(
      pool.filter((w) => !dueIds.has(w.id)),
      cards,
      now,
      rand
    );
    const words = [...shuffle(due, rand).slice(0, 6), ...rest].slice(0, count - out.length);
    words.forEach((w, i) => {
      const q = questionForWord(w, 100 + i, pool, lang, i % 3 === 0, rand);
      if (q) out.push(q);
    });
  }
  return shuffle(out, rand).slice(0, count);
}

/** German typing tolerance: ä=ae, ö=oe, ü=ue, ß=ss so learners without a German keyboard are not punished. */
export function foldGerman(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/u, '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

export function sameGerman(a: string, b: string): boolean {
  return foldGerman(a) === foldGerman(b);
}

/** Case/spacing/trailing-punctuation tolerant comparison for typed-style answers. */
export function sameAnswer(a: string, b: string): boolean {
  const n = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/u, '').toLowerCase();
  return n(a) === n(b);
}
