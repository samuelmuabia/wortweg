import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { buildQuiz } from '../engine/quizGen';
import { clearExamSnapshot, loadExamSnapshot, saveExamSnapshot } from '../services/examSnapshot';
import { lookupWord, themeWordToVocab } from '../services/extrasLoader';
import type { CompoundWord, Story, VocabTheme, WordFamily } from '../types/extras';

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/content/extras/${file}`, 'utf8')) as T;
const { themes } = read<{ themes: VocabTheme[] }>('themes.json');
const { families, compounds } = read<{ families: WordFamily[]; compounds: CompoundWord[] }>('word_families.json');
const { stories } = read<{ stories: Story[] }>('stories.json');

describe('extra content', () => {
  it('themes are complete and unique', () => {
    expect(themes.length).toBeGreaterThanOrEqual(8);
    for (const th of themes) {
      expect(th.words.length).toBeGreaterThanOrEqual(8);
      const seen = new Set<string>();
      for (const w of th.words) {
        expect(w.word && w.meaningBn && w.meaningEn && w.exampleDe && w.exampleBn && w.exampleEn).toBeTruthy();
        if (w.partOfSpeech === 'noun') expect(['der', 'die', 'das']).toContain(w.article);
        expect(seen.has(w.word)).toBe(false);
        seen.add(w.word);
      }
    }
  });

  it('every theme can produce a quiz with valid options', () => {
    for (const th of themes) {
      const vocab = th.words.map((w, i) => themeWordToVocab(th, w, i));
      const qs = buildQuiz({ vocab, cards: {}, levels: ['A1', 'A2', 'B1'], lang: 'bn', count: 10 });
      expect(qs.length).toBeGreaterThan(5);
      for (const q of qs) if (q.options.length) expect(q.options).toContain(q.answer);
    }
  });

  it('families and compounds have meanings; compound article matches a noun', () => {
    for (const f of families) expect(f.members.length).toBeGreaterThanOrEqual(5);
    for (const c of compounds) {
      expect(['der', 'die', 'das']).toContain(c.article);
      expect(c.parts.length).toBeGreaterThanOrEqual(2);
      expect(c.meaningBn && c.meaningEn).toBeTruthy();
    }
  });

  it('stories have valid questions and tapped words resolve', () => {
    for (const s of stories) {
      expect(s.paragraphs.length).toBeGreaterThanOrEqual(3);
      for (const q of s.questions) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
      }
      for (const key of Object.keys(s.glossary)) expect(key).toBe(key.toLowerCase());
    }
    const s = stories.find((x) => x.id === 's-a1-berlin') as Story;
    expect(lookupWord('Brötchen', s.glossary, [])?.en).toBe('bread roll');
    expect(lookupWord('steht', s.glossary, [])?.label).toBe('steht auf');
    expect(lookupWord('unbekannt', s.glossary, [])).toBeNull();
  });
});

describe('exam snapshot', () => {
  it('saves, loads, expires and clears', () => {
    const store: Record<string, string> = {};
    const fake = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => void (store[k] = v),
      removeItem: (k: string) => void delete store[k],
    };
    vi.stubGlobal('localStorage', fake);
    saveExamSnapshot({
      examId: 'e1', level: 'A1', isAi: false, section: 'lesen', secondsLeft: 600, hoerenPlays: {},
      hoerenAnswers: { a: 'b' }, lesenAnswers: {}, schreibenDraft: 'Hallo', sprechenTranscripts: {},
      sprechenScores: {}, sprechenChecklists: {},
    });
    expect(loadExamSnapshot()?.hoerenAnswers).toEqual({ a: 'b' });
    expect(loadExamSnapshot(Date.now() + 49 * 3600 * 1000)).toBeNull();
    clearExamSnapshot();
    expect(loadExamSnapshot()).toBeNull();
  });
});
