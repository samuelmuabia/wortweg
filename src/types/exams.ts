import type { CEFRLevel } from './content';
import type { SpeakingCardMode } from './skills';

export interface ExamTipSection {
  moduleDe: string;
  durationBn: string;
  durationEn: string;
  weightPoints: number;
  partsBn: string[];
  partsEn: string[];
  examinerExpectsBn: string[];
  examinerExpectsEn: string[];
}

export interface LevelExamGuide {
  level: CEFRLevel;
  examTitleDe: string;
  passingRuleBn: string;
  passingRuleEn: string;
  tips: ExamTipSection[];
}

export interface MockExamQuestion {
  id: string;
  promptDe: string;
  promptBn: string;
  promptEn: string;
  options: string[];
  correctAnswer: string;
  weakTopicBn: string;
  weakTopicEn: string;
  recommendedUnitId: string;
  explanationBn: string;
  explanationEn: string;
}

export interface MockExamHoerenItem {
  id: string;
  partLabelDe: string;
  titleBn: string;
  titleEn: string;
  audioLines: Array<{ speaker: string; de: string }>;
  playLimit: 1 | 2;
  questions: MockExamQuestion[];
}

export interface MockExamLesenItem {
  id: string;
  partLabelDe: string;
  passageTitleDe: string;
  passageDe: string;
  questions: MockExamQuestion[];
}

export interface MockExamSchreibenPrompt {
  id: string;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  register: 'informal' | 'formal';
  situationDe: string;
  situationBn: string;
  situationEn: string;
  leitpunkte: Array<{ de: string; bn: string; en: string; keywords: string[] }>;
  minWords: number;
  recommendedUnitId: string;
}

export interface MockExamSprechenPrompt {
  id: string;
  mode: SpeakingCardMode;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  promptsDe: string[];
  sampleExpectedDe: string;
  checklistBn: string[];
  checklistEn: string[];
  recommendedUnitId: string;
}

export interface MockExamDefinition {
  id: string;
  level: CEFRLevel;
  titleDe: string;
  titleBn: string;
  titleEn: string;
  durationsMinutes: {
    hoeren: number;
    lesen: number;
    schreiben: number;
    sprechen: number;
  };
  hoeren: MockExamHoerenItem[];
  lesen: MockExamLesenItem[];
  schreiben: MockExamSchreibenPrompt;
  sprechen: MockExamSprechenPrompt[];
}

export interface MockExamBundle {
  guides: LevelExamGuide[];
  exams: MockExamDefinition[];
}

export interface WeakTopicItem {
  topicBn: string;
  topicEn: string;
  recommendedUnitId: string;
  missedCount: number;
}

export interface MockExamAttemptResult {
  id: string;
  examId: string;
  level: CEFRLevel;
  completedAt: number;
  totalScore: number; // 0-100
  passed: boolean;
  gradeDe: string;
  moduleScores: {
    hoeren: number; // 0-25
    lesen: number; // 0-25
    schreiben: number; // 0-25
    sprechen: number; // 0-25
  };
  weakTopics: WeakTopicItem[];
}
