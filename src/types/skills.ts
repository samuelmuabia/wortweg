import type { CEFRLevel } from '../types/content';

export type HoerenQuestionType = 'richtig_falsch' | 'multiple_choice';

export interface HoerenQuestion {
  id: string;
  type: HoerenQuestionType;
  promptBn: string;
  promptEn: string;
  questionDe: string;
  options: string[];
  correctAnswer: string;
  explanationBn: string;
  explanationEn: string;
}

export interface HoerenTask {
  id: string;
  level: CEFRLevel;
  format: 'announcement' | 'dialogue' | 'voicemail';
  titleDe: string;
  titleBn: string;
  titleEn: string;
  contextBn: string;
  contextEn: string;
  audioLines: Array<{ speaker: string; de: string; bn: string; en: string }>;
  questions: HoerenQuestion[];
}

export type LesenTaskType = 'richtig_falsch' | 'multiple_choice' | 'matching';

export interface LesenQuestion {
  id: string;
  type: LesenTaskType;
  promptBn: string;
  promptEn: string;
  questionDe: string;
  options: string[];
  correctAnswer: string;
  explanationBn: string;
  explanationEn: string;
}

export interface LesenTask {
  id: string;
  level: CEFRLevel;
  genre: 'email' | 'ad' | 'notice' | 'text';
  titleDe: string;
  titleBn: string;
  titleEn: string;
  passageTitleDe: string;
  passageDe: string;
  passageBn: string;
  passageEn: string;
  questions: LesenQuestion[];
}

export interface ShadowingItem {
  id: string;
  level: CEFRLevel;
  topicBn: string;
  topicEn: string;
  sentenceDe: string;
  meaningBn: string;
  meaningEn: string;
}

export type SpeakingCardMode = 'introduce' | 'request' | 'plan' | 'present';

export interface SpeakingCard {
  id: string;
  level: CEFRLevel;
  mode: SpeakingCardMode;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  situationBn: string;
  situationEn: string;
  promptsDe: string[];
  usefulPhrases: Array<{ de: string; bn: string; en: string }>;
  modelAnswerDe: string;
  modelAnswerBn: string;
  modelAnswerEn: string;
}

export interface SchreibenTask {
  id: string;
  level: CEFRLevel;
  register: 'informal' | 'formal';
  titleDe: string;
  titleBn: string;
  titleEn: string;
  situationBn: string;
  situationEn: string;
  situationDe: string;
  leitpunkte: Array<{ de: string; bn: string; en: string; keywords: string[] }>;
  minWords: number;
  templateDe: string;
  usefulPhrases: Array<{ de: string; bn: string; en: string }>;
  modelLetterDe: string;
}

export interface SkillsBundle {
  hoeren: HoerenTask[];
  lesen: LesenTask[];
  shadowing: ShadowingItem[];
  speakingCards: SpeakingCard[];
  schreiben: SchreibenTask[];
}
