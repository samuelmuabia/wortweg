import type { AppLanguage, CEFRLevel } from './content';
import type { MockExamAttemptResult } from './exams';
import type { LearningEvent, MistakeCategory } from './learning';

export type ThemeMode = 'light' | 'dark';
export type FontScale = 'normal' | 'large' | 'xlarge';
export type SkillKey = 'hoeren' | 'lesen' | 'sprechen' | 'schreiben';

export interface UserSettings {
  language: AppLanguage;
  theme: ThemeMode;
  fontScale: FontScale;
  ttsSpeed: 'normal' | 'slow';
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string; // HH:mm
  geminiModel?: string;
  targetExamDate?: string; // YYYY-MM-DD
  firebaseConfigJson?: string;
  googleWebClientId?: string;
  lastSyncedAt?: number | null;
  onboardingCompleted: boolean;
  startLevel: CEFRLevel;
}

export interface SRSCardProgress {
  wordId: string;
  level: CEFRLevel;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: number; // epoch ms
  lastReviewedAt: number;
  lapses: number;
}

export interface MistakeEntry {
  id: string;
  unitId: string;
  promptDe: string;
  promptBn: string;
  promptEn: string;
  userAnswer: string;
  correctAnswer: string;
  explanationBn: string;
  explanationEn: string;
  wrongCount: number;
  /** Evidence-based kind of mistake, when the answer gave enough evidence. */
  category?: MistakeCategory;
  resolved: boolean;
  updatedAt: number;
}

export interface UnitProgress {
  unitId: string;
  level: CEFRLevel;
  wordsCompleted: boolean;
  dialogueCompleted: boolean;
  grammarCompleted: boolean;
  exercisesScore: number; // 0-100
  testScore: number; // 0-100
  stars: 0 | 1 | 2 | 3;
  completedAt: number | null;
}

export interface DailyActivity {
  dateKey: string; // YYYY-MM-DD
  minutesStudied: number;
  xpEarned: number;
  wordsReviewed: number;
  exercisesDone: number;
}

export interface SkillProgressSummary {
  hoeren: number; // 0-100
  lesen: number;
  sprechen: number;
  schreiben: number;
}

export interface UserProgressState {
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  seenGrammarTerms: string[];
  units: Record<string, UnitProgress>;
  srsCards: Record<string, SRSCardProgress>;
  mistakes: Record<string, MistakeEntry>;
  dailyLogs: Record<string, DailyActivity>;
  skills: SkillProgressSummary;
  mockExams?: MockExamAttemptResult[];
  /** Shared learning-event log (bounded). Older saves simply do not have it. */
  events?: LearningEvent[];
}
