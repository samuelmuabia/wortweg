import type { CEFRLevel } from './content';

export type MistakeCategory =
  | 'article'
  | 'case'
  | 'verb_form'
  | 'word_order'
  | 'preposition'
  | 'plural'
  | 'spelling'
  | 'vocabulary'
  | 'sentence_structure'
  | 'listening'
  | 'other';

export type LearningEventType =
  | 'lesson_started'
  | 'lesson_completed'
  | 'question_answered'
  | 'vocabulary_reviewed'
  | 'vocabulary_forgotten'
  | 'grammar_topic_practiced'
  | 'listening_completed'
  | 'reading_completed'
  | 'speaking_attempt_completed'
  | 'writing_attempt_completed'
  | 'daily_goal_completed';

export type LearningSkill = 'vocab' | 'grammar' | 'listening' | 'reading' | 'speaking' | 'writing';

/**
 * One thing the learner did. It never holds free text the learner typed, only ids, a topic tag,
 * a result and a mistake category, so the log stays small and privacy-friendly.
 */
export interface LearningEvent {
  id: string;
  type: LearningEventType;
  at: number;
  level?: CEFRLevel;
  unitId?: string;
  itemId?: string;
  skill?: LearningSkill;
  /** Grammar focus or topic tag the item belongs to. */
  topic?: string;
  correct?: boolean;
  category?: MistakeCategory;
  /** Time taken to answer, in milliseconds. */
  ms?: number;
}

export type NewLearningEvent = Omit<LearningEvent, 'id' | 'at'> & { at?: number };
