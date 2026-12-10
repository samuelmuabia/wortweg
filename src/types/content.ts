export type CEFRLevel = 'A1' | 'A2' | 'B1';
export type Article = 'der' | 'die' | 'das' | null;
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'preposition'
  | 'pronoun'
  | 'conjunction'
  | 'phrase'
  | 'number';

export type AppLanguage = 'bn' | 'en';

export interface BilingualText {
  bn: string;
  en: string;
}

export interface VocabExample {
  de: string;
  bn: string;
  en: string;
}

export interface VocabWord {
  id: string;
  level: CEFRLevel;
  unitId: string;
  word: string;
  article: Article;
  plural: string | null;
  partOfSpeech: PartOfSpeech;
  meaningBn: string;
  meaningEn: string;
  examples: [VocabExample, VocabExample];
}

export interface GrammarTerm {
  id: string;
  termDe: string;
  termLabelBn: string;
  termLabelEn: string;
  plainDefinitionBn: string;
  plainDefinitionEn: string;
  exampleDe: string;
  exampleBn: string;
  exampleEn: string;
}

export interface DialogueTurn {
  speaker: string;
  de: string;
  bn: string;
  en: string;
}

export interface UnitDialogue {
  titleDe: string;
  titleBn: string;
  titleEn: string;
  contextBn: string;
  contextEn: string;
  turns: DialogueTurn[];
}

export interface GrammarTip {
  titleDe: string;
  titleBn: string;
  titleEn: string;
  termIds: string[];
  explanationBn: string;
  explanationEn: string;
  tableRows?: Array<{
    left: string;
    right: string;
    noteBn: string;
    noteEn: string;
  }>;
  examples: VocabExample[];
}

export type ExerciseType =
  | 'article_tap'
  | 'multiple_choice'
  | 'gap_fill'
  | 'sentence_builder'
  | 'audio_match'
  | 'dialogue_complete'
  | 'error_spot';

export interface ExerciseItem {
  id: string;
  type: ExerciseType;
  promptBn: string;
  promptEn: string;
  promptDe?: string;
  audioText?: string;
  targetWordId?: string;
  options?: string[];
  tiles?: string[];
  correctAnswer: string;
  explanationBn: string;
  explanationEn: string;
}

export interface UnitDefinition {
  id: string;
  level: CEFRLevel;
  unitNumber: number;
  topicTag: string;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  grammarFocus: string;
  wordIds: string[];
  dialogue: UnitDialogue;
  grammarTip: GrammarTip;
  exercises: ExerciseItem[];
  unitTest: ExerciseItem[];
}

export interface PlacementQuestion {
  id: string;
  targetLevel: CEFRLevel;
  promptBn: string;
  promptEn: string;
  questionDe: string;
  audioText?: string;
  options: string[];
  correctAnswer: string;
  grammarTermId?: string;
}
