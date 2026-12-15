import type { VocabWord } from '../types/content';
import type { ExtrasBundle, ThemeWord, VocabTheme } from '../types/extras';

let cached: Promise<ExtrasBundle> | null = null;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return (await res.json()) as T;
}

export function loadExtras(): Promise<ExtrasBundle> {
  if (!cached) {
    cached = Promise.all([
      getJson<{ themes: VocabTheme[] }>('./content/extras/themes.json'),
      getJson<Pick<ExtrasBundle, 'families' | 'compounds'>>('./content/extras/word_families.json'),
      getJson<Pick<ExtrasBundle, 'stories'>>('./content/extras/stories.json'),
    ])
      .then(([t, f, s]) => ({ themes: t.themes, families: f.families, compounds: f.compounds, stories: s.stories }))
      .catch((err) => {
        cached = null; // allow a retry
        throw err;
      });
  }
  return cached;
}

/** Turns a theme word into a VocabWord so the shared quiz generator can use it. */
export function themeWordToVocab(theme: VocabTheme, w: ThemeWord, index: number): VocabWord {
  const example = { de: w.exampleDe, bn: w.exampleBn, en: w.exampleEn };
  return {
    id: `theme-${theme.id}-${index}`,
    level: theme.level,
    unitId: `theme-${theme.id}`,
    word: w.word,
    article: w.article,
    plural: w.plural,
    partOfSpeech: w.partOfSpeech,
    meaningBn: w.meaningBn,
    meaningEn: w.meaningEn,
    examples: [example, example],
  };
}

/** Finds the meaning of a tapped word: story glossary first, then the main vocabulary. */
export function lookupWord(
  token: string,
  glossary: Record<string, { bn: string; en: string }>,
  vocab: VocabWord[]
): { label: string; bn: string; en: string } | null {
  const lower = token.toLowerCase();
  const key = Object.keys(glossary).find((k) => k === lower || k.split(' ').includes(lower));
  if (key) return { label: key === lower ? token : key, ...glossary[key] };
  const hit = vocab.find((v) => v.word.toLowerCase() === lower || v.plural?.toLowerCase().endsWith(lower));
  if (hit) {
    return { label: hit.article ? `${hit.article} ${hit.word}` : hit.word, bn: hit.meaningBn, en: hit.meaningEn };
  }
  return null;
}
