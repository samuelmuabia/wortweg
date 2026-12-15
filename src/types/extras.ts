import type { Article, CEFRLevel, PartOfSpeech } from './content';

export interface ThemeWord {
  article: Article;
  word: string;
  plural: string | null;
  partOfSpeech: PartOfSpeech;
  meaningBn: string;
  meaningEn: string;
  exampleDe: string;
  exampleBn: string;
  exampleEn: string;
}

export interface VocabTheme {
  id: string;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  level: CEFRLevel;
  icon: string;
  words: ThemeWord[];
}

export interface WordFamily {
  id: string;
  root: string;
  titleBn: string;
  members: Array<{ word: string; meaningBn: string; meaningEn: string }>;
}

export interface CompoundWord {
  word: string;
  article: Article;
  parts: Array<{ de: string; bn: string; en: string }>;
  meaningBn: string;
  meaningEn: string;
}

export interface StoryQuestion {
  promptDe: string;
  options: string[];
  correctIndex: number;
  explanationBn: string;
  explanationEn: string;
}

export interface Story {
  id: string;
  level: CEFRLevel;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  paragraphs: string[];
  glossary: Record<string, { bn: string; en: string }>;
  questions: StoryQuestion[];
}

export interface ExtrasBundle {
  themes: VocabTheme[];
  families: WordFamily[];
  compounds: CompoundWord[];
  stories: Story[];
}
