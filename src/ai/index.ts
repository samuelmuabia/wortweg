import type { CEFRLevel } from '../types/content';
import type { MockExamDefinition } from '../types/exams';
import type { HoerenTask, LesenTask, SchreibenTask } from '../types/skills';
import { geminiProvider } from './geminiProvider';
import {
  buildDailyGreetingPrompt,
  buildDynamicHoerenPrompt,
  buildDynamicLesenPrompt,
  buildFixSentencePrompt,
  buildMockExamGeneratorPrompt,
  buildMockExamOpenGraderPrompt,
  buildPersonalisedDrillsPrompt,
  buildSpeakingReportPrompt,
  buildSpeakingTurnPrompt,
  buildSystemInstruction,
  buildTutorChatPrompt,
  buildWritingRubricPrompt,
  type LearnerProfileContext,
} from './prompts';
import type { AIProvider, AIStructuredResult } from './provider';
import { buildExplainPrompt, EXPLAIN_RESPONSE_SCHEMA, makeExplainValidator, type AIMistakeExplanation } from './explain';
import {
  buildUnitScenePrompt,
  UNIT_SCENE_RESPONSE_SCHEMA,
  validateUnitScene,
  type UnitScene,
} from './unitScene';
import {
  DAILY_GREETING_RESPONSE_SCHEMA,
  DYNAMIC_HOEREN_RESPONSE_SCHEMA,
  DYNAMIC_LESEN_RESPONSE_SCHEMA,
  EXERCISE_PACK_RESPONSE_SCHEMA,
  FIX_SENTENCE_RESPONSE_SCHEMA,
  MOCK_EXAM_GENERATOR_RESPONSE_SCHEMA,
  MOCK_EXAM_GRADER_RESPONSE_SCHEMA,
  SPEAKING_REPORT_RESPONSE_SCHEMA,
  SPEAKING_TURN_RESPONSE_SCHEMA,
  TUTOR_CHAT_RESPONSE_SCHEMA,
  WRITING_RUBRIC_RESPONSE_SCHEMA,
  type AIExercisePack,
  type MockExamOpenGradeResult,
  type SentenceFixResult,
  type SmartGreetingResult,
  type SpeakingReportResult,
  type SpeakingTurnResult,
  type TutorChatReply,
  type WritingRubricAIResult,
  validateDynamicHoeren,
  validateDynamicLesen,
  validateExercisePack,
  validateGeneratedMockExam,
  validateMockExamOpenGrade,
  validateSentenceFixResult,
  validateSmartGreeting,
  validateSpeakingReportResult,
  validateSpeakingTurnResult,
  validateTutorChatReply,
  validateWritingRubricResult,
} from './schemas';

let activeProvider: AIProvider = geminiProvider;

export function setAIProvider(provider: AIProvider): void {
  activeProvider = provider;
}

export interface AICredentials {
  apiKey: string;
  model: string;
}

export async function testAICredentials(creds: AICredentials) {
  return activeProvider.testKey(creds);
}

export async function runTutorChat(
  creds: AICredentials,
  profile: LearnerProfileContext,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  userMessage: string
): Promise<AIStructuredResult<TutorChatReply>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildTutorChatPrompt({ level: profile.level, history, userMessage }),
    responseSchema: TUTOR_CHAT_RESPONSE_SCHEMA,
    temperature: 0.35,
    validator: validateTutorChatReply,
  });
}

export async function runFixSentence(
  creds: AICredentials,
  profile: LearnerProfileContext,
  learnerSentence: string
): Promise<AIStructuredResult<SentenceFixResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildFixSentencePrompt(profile.level, learnerSentence),
    responseSchema: FIX_SENTENCE_RESPONSE_SCHEMA,
    temperature: 0.25,
    validator: validateSentenceFixResult,
  });
}

export async function runSpeakingTurn(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: {
    sceneTitle: string;
    sceneContextDe: string;
    turns: Array<{ speaker: 'AI' | 'Learner'; text: string }>;
    learnerUtterance: string;
  }
): Promise<AIStructuredResult<SpeakingTurnResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildSpeakingTurnPrompt({
      level: profile.level,
      ...params,
    }),
    responseSchema: SPEAKING_TURN_RESPONSE_SCHEMA,
    temperature: 0.35,
    validator: validateSpeakingTurnResult,
  });
}

export async function runSpeakingReport(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: {
    sceneTitle: string;
    turns: Array<{ speaker: 'AI' | 'Learner'; text: string }>;
  }
): Promise<AIStructuredResult<SpeakingReportResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildSpeakingReportPrompt({ level: profile.level, ...params }),
    responseSchema: SPEAKING_REPORT_RESPONSE_SCHEMA,
    temperature: 0.25,
    validator: validateSpeakingReportResult,
  });
}

export async function generatePersonalisedDrills(
  creds: AICredentials,
  profile: LearnerProfileContext,
  mistakes: Array<{ promptDe: string; userAnswer: string; correctAnswer: string }>
): Promise<AIStructuredResult<AIExercisePack>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildPersonalisedDrillsPrompt({
      level: profile.level,
      mistakes,
      weakTopics: profile.weakTopics,
    }),
    responseSchema: EXERCISE_PACK_RESPONSE_SCHEMA,
    temperature: 0.25,
    validator: (raw) => validateExercisePack(raw, profile.level),
  });
}

export async function generateDynamicHoeren(
  creds: AICredentials,
  profile: LearnerProfileContext,
  topic: string
): Promise<AIStructuredResult<HoerenTask>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildDynamicHoerenPrompt({ level: profile.level, topic }),
    responseSchema: DYNAMIC_HOEREN_RESPONSE_SCHEMA,
    temperature: 0.3,
    validator: (raw) => validateDynamicHoeren(raw, profile.level),
  });
}

export async function generateDynamicLesen(
  creds: AICredentials,
  profile: LearnerProfileContext,
  topic: string,
  genre: LesenTask['genre']
): Promise<AIStructuredResult<LesenTask>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildDynamicLesenPrompt({ level: profile.level, topic, genre }),
    responseSchema: DYNAMIC_LESEN_RESPONSE_SCHEMA,
    temperature: 0.3,
    validator: (raw) => validateDynamicLesen(raw, profile.level, genre),
  });
}

export async function evaluateWritingWithAIRubric(
  creds: AICredentials,
  profile: LearnerProfileContext,
  task: SchreibenTask,
  draft: string
): Promise<AIStructuredResult<WritingRubricAIResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildWritingRubricPrompt({ level: profile.level, task, draft }),
    responseSchema: WRITING_RUBRIC_RESPONSE_SCHEMA,
    temperature: 0.25,
    validator: (raw) => validateWritingRubricResult(raw, task.leitpunkte.length),
  });
}

export async function generateSmartDailyGreeting(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: {
    dueCards: number;
    openMistakes: number;
    weeklyMinutes: number;
    targetExamDate?: string;
    stepTitlesEn: string[];
  }
): Promise<AIStructuredResult<SmartGreetingResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildDailyGreetingPrompt({ level: profile.level, ...params }),
    responseSchema: DAILY_GREETING_RESPONSE_SCHEMA,
    temperature: 0.3,
    validator: validateSmartGreeting,
  });
}

export async function generateAIMockExam(
  creds: AICredentials,
  profile: LearnerProfileContext,
  validUnitIds: string[]
): Promise<AIStructuredResult<MockExamDefinition>> {
  const validSet = new Set(validUnitIds);
  const levelUnits = validUnitIds.filter((id) =>
    id.startsWith(`${profile.level.toLowerCase()}-`)
  );
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildMockExamGeneratorPrompt({
      level: profile.level,
      validUnitIds: levelUnits.length > 0 ? levelUnits : validUnitIds,
      weakTopics: profile.weakTopics,
    }),
    responseSchema: MOCK_EXAM_GENERATOR_RESPONSE_SCHEMA,
    temperature: 0.25,
    timeoutMs: 35_000,
    validator: (raw) => validateGeneratedMockExam(raw, profile.level, validSet),
  });
}

export async function gradeMockExamOpenAnswers(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: {
    exam: MockExamDefinition;
    schreibenDraft: string;
    sprechenAnswers: Array<{ id: string; titleDe: string; transcript: string }>;
  }
): Promise<AIStructuredResult<MockExamOpenGradeResult>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildMockExamOpenGraderPrompt(params),
    responseSchema: MOCK_EXAM_GRADER_RESPONSE_SCHEMA,
    temperature: 0.2,
    validator: validateMockExamOpenGrade,
  });
}

export async function generateUnitScene(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: {
    unitTitleDe: string;
    topicTag: string;
    grammarFocus: string;
    words: string[];
    variant: number;
    avoidTitles: string[];
  }
): Promise<AIStructuredResult<UnitScene>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildUnitScenePrompt({ level: profile.level, ...params }),
    responseSchema: UNIT_SCENE_RESPONSE_SCHEMA,
    temperature: 0.7,
    timeoutMs: 60_000,
    validator: validateUnitScene,
  });
}

export async function explainMistakeWithAI(
  creds: AICredentials,
  profile: LearnerProfileContext,
  params: { question: string; correctAnswer: string; userAnswer: string; detectedKind: string }
): Promise<AIStructuredResult<AIMistakeExplanation>> {
  return activeProvider.generateStructured(creds, {
    systemInstruction: buildSystemInstruction(profile),
    userPrompt: buildExplainPrompt({ level: profile.level, ...params }),
    responseSchema: EXPLAIN_RESPONSE_SCHEMA,
    temperature: 0.2,
    maxOutputTokens: 600,
    validator: makeExplainValidator(params.correctAnswer),
  });
}

export type { AIMistakeExplanation };
export type { UnitScene };
export type { CEFRLevel };
