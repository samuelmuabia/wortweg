import type { CEFRLevel, ExerciseItem, ExerciseType } from '../types/content';
import type { MockExamDefinition } from '../types/exams';
import type { HoerenTask, LesenTask, SpeakingCardMode } from '../types/skills';

// =========================================================================
// Gemini JSON Response Schemas (passed via generationConfig.responseSchema)
// =========================================================================

export const TUTOR_CHAT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['replyDe', 'germanSentences', 'explanationBn', 'explanationEn', 'followUpQuestionDe'],
  properties: {
    replyDe: { type: 'STRING' },
    germanSentences: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['de', 'bn', 'en'],
        properties: {
          de: { type: 'STRING' },
          bn: { type: 'STRING' },
          en: { type: 'STRING' },
        },
      },
    },
    explanationBn: { type: 'STRING' },
    explanationEn: { type: 'STRING' },
    followUpQuestionDe: { type: 'STRING' },
  },
};

export const FIX_SENTENCE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'isAlreadyCorrect',
    'correctedDe',
    'summaryBn',
    'summaryEn',
    'mistakes',
    'practiceSentenceDe',
    'practiceSentenceBn',
    'practiceSentenceEn',
  ],
  properties: {
    isAlreadyCorrect: { type: 'BOOLEAN' },
    correctedDe: { type: 'STRING' },
    summaryBn: { type: 'STRING' },
    summaryEn: { type: 'STRING' },
    mistakes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['wrongPart', 'fixedPart', 'reasonBn', 'reasonEn'],
        properties: {
          wrongPart: { type: 'STRING' },
          fixedPart: { type: 'STRING' },
          reasonBn: { type: 'STRING' },
          reasonEn: { type: 'STRING' },
        },
      },
    },
    practiceSentenceDe: { type: 'STRING' },
    practiceSentenceBn: { type: 'STRING' },
    practiceSentenceEn: { type: 'STRING' },
  },
};

export const SPEAKING_TURN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['partnerReplyDe', 'partnerReplyBn', 'partnerReplyEn', 'hintDe', 'sceneCompleted'],
  properties: {
    partnerReplyDe: { type: 'STRING' },
    partnerReplyBn: { type: 'STRING' },
    partnerReplyEn: { type: 'STRING' },
    hintDe: { type: 'STRING' },
    sceneCompleted: { type: 'BOOLEAN' },
  },
};

export const SPEAKING_REPORT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'scores',
    'mistakes',
    'betterPhrases',
    'pronunciationNotesBn',
    'pronunciationNotesEn',
    'overallSummaryBn',
    'overallSummaryEn',
  ],
  properties: {
    scores: {
      type: 'OBJECT',
      required: ['taskFulfilment', 'vocabulary', 'grammar'],
      properties: {
        taskFulfilment: { type: 'INTEGER' },
        vocabulary: { type: 'INTEGER' },
        grammar: { type: 'INTEGER' },
      },
    },
    mistakes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['saidDe', 'betterDe', 'reasonBn', 'reasonEn'],
        properties: {
          saidDe: { type: 'STRING' },
          betterDe: { type: 'STRING' },
          reasonBn: { type: 'STRING' },
          reasonEn: { type: 'STRING' },
        },
      },
    },
    betterPhrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['de', 'bn', 'en'],
        properties: {
          de: { type: 'STRING' },
          bn: { type: 'STRING' },
          en: { type: 'STRING' },
        },
      },
    },
    pronunciationNotesBn: { type: 'STRING' },
    pronunciationNotesEn: { type: 'STRING' },
    overallSummaryBn: { type: 'STRING' },
    overallSummaryEn: { type: 'STRING' },
  },
};

// Note: sentence_builder tiles are intentionally NOT requested from the AI!
// Code generates tiles deterministically from correctAnswer.
export const EXERCISE_PACK_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['titleBn', 'titleEn', 'exercises'],
  properties: {
    titleBn: { type: 'STRING' },
    titleEn: { type: 'STRING' },
    exercises: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'type',
          'promptBn',
          'promptEn',
          'promptDe',
          'audioText',
          'options',
          'correctAnswer',
          'explanationBn',
          'explanationEn',
          'focusWordDe',
        ],
        properties: {
          id: { type: 'STRING' },
          type: {
            type: 'STRING',
            enum: ['multiple_choice', 'gap_fill', 'sentence_builder', 'translation'],
          },
          promptBn: { type: 'STRING' },
          promptEn: { type: 'STRING' },
          promptDe: { type: 'STRING' },
          audioText: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctAnswer: { type: 'STRING' },
          explanationBn: { type: 'STRING' },
          explanationEn: { type: 'STRING' },
          focusWordDe: { type: 'STRING' },
        },
      },
    },
  },
};

export const DYNAMIC_HOEREN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'titleDe',
    'titleBn',
    'titleEn',
    'contextBn',
    'contextEn',
    'audioLines',
    'questions',
  ],
  properties: {
    titleDe: { type: 'STRING' },
    titleBn: { type: 'STRING' },
    titleEn: { type: 'STRING' },
    contextBn: { type: 'STRING' },
    contextEn: { type: 'STRING' },
    audioLines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['speaker', 'de', 'bn', 'en'],
        properties: {
          speaker: { type: 'STRING' },
          de: { type: 'STRING' },
          bn: { type: 'STRING' },
          en: { type: 'STRING' },
        },
      },
    },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'type',
          'promptBn',
          'promptEn',
          'questionDe',
          'options',
          'correctAnswer',
          'explanationBn',
          'explanationEn',
        ],
        properties: {
          id: { type: 'STRING' },
          type: { type: 'STRING', enum: ['richtig_falsch', 'multiple_choice'] },
          promptBn: { type: 'STRING' },
          promptEn: { type: 'STRING' },
          questionDe: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctAnswer: { type: 'STRING' },
          explanationBn: { type: 'STRING' },
          explanationEn: { type: 'STRING' },
        },
      },
    },
  },
};

export const DYNAMIC_LESEN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'titleDe',
    'titleBn',
    'titleEn',
    'passageTitleDe',
    'passageDe',
    'passageBn',
    'passageEn',
    'questions',
  ],
  properties: {
    titleDe: { type: 'STRING' },
    titleBn: { type: 'STRING' },
    titleEn: { type: 'STRING' },
    passageTitleDe: { type: 'STRING' },
    passageDe: { type: 'STRING' },
    passageBn: { type: 'STRING' },
    passageEn: { type: 'STRING' },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'type',
          'promptBn',
          'promptEn',
          'questionDe',
          'options',
          'correctAnswer',
          'explanationBn',
          'explanationEn',
        ],
        properties: {
          id: { type: 'STRING' },
          type: { type: 'STRING', enum: ['richtig_falsch', 'multiple_choice', 'matching'] },
          promptBn: { type: 'STRING' },
          promptEn: { type: 'STRING' },
          questionDe: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctAnswer: { type: 'STRING' },
          explanationBn: { type: 'STRING' },
          explanationEn: { type: 'STRING' },
        },
      },
    },
  },
};

export const WRITING_RUBRIC_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'rubricScoreOutOf25',
    'subScores',
    'coveredLeitpunkte',
    'registerOk',
    'feedbackBn',
    'feedbackEn',
    'correctedLetterDe',
    'changes',
  ],
  properties: {
    rubricScoreOutOf25: { type: 'INTEGER' },
    subScores: {
      type: 'OBJECT',
      required: ['taskAndLeitpunkte', 'coherenceAndRegister', 'grammarAndSpelling'],
      properties: {
        taskAndLeitpunkte: { type: 'INTEGER' },
        coherenceAndRegister: { type: 'INTEGER' },
        grammarAndSpelling: { type: 'INTEGER' },
      },
    },
    coveredLeitpunkte: { type: 'ARRAY', items: { type: 'BOOLEAN' } },
    registerOk: { type: 'BOOLEAN' },
    feedbackBn: { type: 'STRING' },
    feedbackEn: { type: 'STRING' },
    correctedLetterDe: { type: 'STRING' },
    changes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['original', 'corrected', 'reasonBn', 'reasonEn'],
        properties: {
          original: { type: 'STRING' },
          corrected: { type: 'STRING' },
          reasonBn: { type: 'STRING' },
          reasonEn: { type: 'STRING' },
        },
      },
    },
  },
};

export const DAILY_GREETING_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['greetingBn', 'greetingEn'],
  properties: {
    greetingBn: { type: 'STRING' },
    greetingEn: { type: 'STRING' },
  },
};

const MOCK_QUESTION_SCHEMA = {
  type: 'OBJECT',
  required: [
    'id',
    'promptDe',
    'promptBn',
    'promptEn',
    'options',
    'correctAnswer',
    'weakTopicBn',
    'weakTopicEn',
    'recommendedUnitId',
    'explanationBn',
    'explanationEn',
  ],
  properties: {
    id: { type: 'STRING' },
    promptDe: { type: 'STRING' },
    promptBn: { type: 'STRING' },
    promptEn: { type: 'STRING' },
    options: { type: 'ARRAY', items: { type: 'STRING' } },
    correctAnswer: { type: 'STRING' },
    weakTopicBn: { type: 'STRING' },
    weakTopicEn: { type: 'STRING' },
    recommendedUnitId: { type: 'STRING' },
    explanationBn: { type: 'STRING' },
    explanationEn: { type: 'STRING' },
  },
};

export const MOCK_EXAM_GENERATOR_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['titleDe', 'titleBn', 'titleEn', 'hoeren', 'lesen', 'schreiben', 'sprechen'],
  properties: {
    titleDe: { type: 'STRING' },
    titleBn: { type: 'STRING' },
    titleEn: { type: 'STRING' },
    hoeren: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['id', 'partLabelDe', 'titleBn', 'titleEn', 'playLimit', 'audioLines', 'questions'],
        properties: {
          id: { type: 'STRING' },
          partLabelDe: { type: 'STRING' },
          titleBn: { type: 'STRING' },
          titleEn: { type: 'STRING' },
          playLimit: { type: 'INTEGER' },
          audioLines: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['speaker', 'de'],
              properties: { speaker: { type: 'STRING' }, de: { type: 'STRING' } },
            },
          },
          questions: { type: 'ARRAY', items: MOCK_QUESTION_SCHEMA },
        },
      },
    },
    lesen: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['id', 'partLabelDe', 'passageTitleDe', 'passageDe', 'questions'],
        properties: {
          id: { type: 'STRING' },
          partLabelDe: { type: 'STRING' },
          passageTitleDe: { type: 'STRING' },
          passageDe: { type: 'STRING' },
          questions: { type: 'ARRAY', items: MOCK_QUESTION_SCHEMA },
        },
      },
    },
    schreiben: {
      type: 'OBJECT',
      required: [
        'id',
        'titleDe',
        'titleBn',
        'titleEn',
        'register',
        'situationDe',
        'situationBn',
        'situationEn',
        'leitpunkte',
        'minWords',
        'recommendedUnitId',
      ],
      properties: {
        id: { type: 'STRING' },
        titleDe: { type: 'STRING' },
        titleBn: { type: 'STRING' },
        titleEn: { type: 'STRING' },
        register: { type: 'STRING', enum: ['informal', 'formal'] },
        situationDe: { type: 'STRING' },
        situationBn: { type: 'STRING' },
        situationEn: { type: 'STRING' },
        leitpunkte: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            required: ['de', 'bn', 'en', 'keywords'],
            properties: {
              de: { type: 'STRING' },
              bn: { type: 'STRING' },
              en: { type: 'STRING' },
              keywords: { type: 'ARRAY', items: { type: 'STRING' } },
            },
          },
        },
        minWords: { type: 'INTEGER' },
        recommendedUnitId: { type: 'STRING' },
      },
    },
    sprechen: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: [
          'id',
          'mode',
          'titleDe',
          'titleBn',
          'titleEn',
          'promptsDe',
          'sampleExpectedDe',
          'checklistBn',
          'checklistEn',
          'recommendedUnitId',
        ],
        properties: {
          id: { type: 'STRING' },
          mode: { type: 'STRING', enum: ['introduce', 'request', 'plan', 'present'] },
          titleDe: { type: 'STRING' },
          titleBn: { type: 'STRING' },
          titleEn: { type: 'STRING' },
          promptsDe: { type: 'ARRAY', items: { type: 'STRING' } },
          sampleExpectedDe: { type: 'STRING' },
          checklistBn: { type: 'ARRAY', items: { type: 'STRING' } },
          checklistEn: { type: 'ARRAY', items: { type: 'STRING' } },
          recommendedUnitId: { type: 'STRING' },
        },
      },
    },
  },
};

export const MOCK_EXAM_GRADER_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'schreibenScore',
    'schreibenFeedbackBn',
    'schreibenFeedbackEn',
    'sprechenScore',
    'sprechenFeedbackBn',
    'sprechenFeedbackEn',
    'pronunciationNotesBn',
    'pronunciationNotesEn',
  ],
  properties: {
    schreibenScore: { type: 'INTEGER' },
    schreibenFeedbackBn: { type: 'STRING' },
    schreibenFeedbackEn: { type: 'STRING' },
    sprechenScore: { type: 'INTEGER' },
    sprechenFeedbackBn: { type: 'STRING' },
    sprechenFeedbackEn: { type: 'STRING' },
    pronunciationNotesBn: { type: 'STRING' },
    pronunciationNotesEn: { type: 'STRING' },
  },
};

// =========================================================================
// Output TypeScript Interfaces + Runtime Schema Validators
// =========================================================================

export interface TutorChatReply {
  replyDe: string;
  germanSentences: Array<{ de: string; bn: string; en: string }>;
  explanationBn: string;
  explanationEn: string;
  followUpQuestionDe: string;
}

export interface SentenceFixResult {
  isAlreadyCorrect: boolean;
  correctedDe: string;
  summaryBn: string;
  summaryEn: string;
  mistakes: Array<{ wrongPart: string; fixedPart: string; reasonBn: string; reasonEn: string }>;
  practiceSentenceDe: string;
  practiceSentenceBn: string;
  practiceSentenceEn: string;
}

export interface SpeakingTurnResult {
  partnerReplyDe: string;
  partnerReplyBn: string;
  partnerReplyEn: string;
  hintDe: string;
  sceneCompleted: boolean;
}

export interface SpeakingReportResult {
  scores: {
    taskFulfilment: number;
    vocabulary: number;
    grammar: number;
  };
  mistakes: Array<{ saidDe: string; betterDe: string; reasonBn: string; reasonEn: string }>;
  betterPhrases: Array<{ de: string; bn: string; en: string }>;
  pronunciationNotesBn: string;
  pronunciationNotesEn: string;
  overallSummaryBn: string;
  overallSummaryEn: string;
}

export interface AIExerciseItem extends ExerciseItem {
  focusWordDe: string;
  sourceKind: 'translation' | ExerciseType;
}

export interface AIExercisePack {
  id: string;
  level: CEFRLevel;
  createdAt: number;
  titleBn: string;
  titleEn: string;
  exercises: AIExerciseItem[];
}

export interface WritingRubricAIResult {
  rubricScoreOutOf25: number;
  subScores: {
    taskAndLeitpunkte: number;
    coherenceAndRegister: number;
    grammarAndSpelling: number;
  };
  coveredLeitpunkte: boolean[];
  registerOk: boolean;
  feedbackBn: string;
  feedbackEn: string;
  correctedLetterDe: string;
  changes: Array<{ original: string; corrected: string; reasonBn: string; reasonEn: string }>;
}

export interface SmartGreetingResult {
  greetingBn: string;
  greetingEn: string;
}

export interface MockExamOpenGradeResult {
  schreibenScore: number;
  schreibenFeedbackBn: string;
  schreibenFeedbackEn: string;
  sprechenScore: number;
  sprechenFeedbackBn: string;
  sprechenFeedbackEn: string;
  pronunciationNotesBn: string;
  pronunciationNotesEn: string;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmptyStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const clampInt = (v: unknown, min: number, max: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : min;
  return Math.max(min, Math.min(max, n));
};

/**
 * Generates deterministically shuffled tiles from a German sentence in code.
 */
export function buildSentenceTilesFromAnswer(correctAnswer: string): string[] {
  const tokens = correctAnswer.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 3) return [];
  const rotated = [...tokens];
  // Deterministic non-identical shuffle so UI pills don't start already solved
  for (let i = rotated.length - 1; i > 0; i--) {
    const j = (i * 3 + 1) % (i + 1);
    const tmp = rotated[i];
    rotated[i] = rotated[j];
    rotated[j] = tmp;
  }
  if (rotated.join(' ') === tokens.join(' ')) {
    const first = rotated.shift();
    if (first) rotated.push(first);
  }
  return rotated;
}

export function validateTutorChatReply(raw: unknown): TutorChatReply | null {
  if (!isObj(raw)) return null;
  if (!isNonEmptyStr(raw.replyDe) || !isNonEmptyStr(raw.explanationBn)) return null;
  const sentsRaw = Array.isArray(raw.germanSentences) ? raw.germanSentences : [];
  const germanSentences = sentsRaw
    .filter(isObj)
    .filter((s) => isNonEmptyStr(s.de))
    .map((s) => ({
      de: String(s.de).trim(),
      bn: isNonEmptyStr(s.bn) ? String(s.bn).trim() : '',
      en: isNonEmptyStr(s.en) ? String(s.en).trim() : '',
    }));
  if (germanSentences.length === 0) {
    germanSentences.push({
      de: String(raw.replyDe).trim(),
      bn: String(raw.explanationBn).trim(),
      en: isNonEmptyStr(raw.explanationEn) ? String(raw.explanationEn).trim() : '',
    });
  }
  return {
    replyDe: String(raw.replyDe).trim(),
    germanSentences,
    explanationBn: String(raw.explanationBn).trim(),
    explanationEn: isNonEmptyStr(raw.explanationEn)
      ? String(raw.explanationEn).trim()
      : String(raw.explanationBn).trim(),
    followUpQuestionDe: isNonEmptyStr(raw.followUpQuestionDe)
      ? String(raw.followUpQuestionDe).trim()
      : 'Wie finden Sie das?',
  };
}

export function validateSentenceFixResult(raw: unknown): SentenceFixResult | null {
  if (!isObj(raw)) return null;
  if (
    !isNonEmptyStr(raw.correctedDe) ||
    !isNonEmptyStr(raw.summaryBn) ||
    !isNonEmptyStr(raw.practiceSentenceDe)
  ) {
    return null;
  }
  const mistakesRaw = Array.isArray(raw.mistakes) ? raw.mistakes : [];
  const mistakes = mistakesRaw
    .filter(isObj)
    .filter((m) => isNonEmptyStr(m.reasonBn))
    .map((m) => ({
      wrongPart: typeof m.wrongPart === 'string' ? m.wrongPart : '',
      fixedPart: typeof m.fixedPart === 'string' ? m.fixedPart : '',
      reasonBn: String(m.reasonBn).trim(),
      reasonEn: isNonEmptyStr(m.reasonEn) ? String(m.reasonEn).trim() : String(m.reasonBn).trim(),
    }));
  return {
    isAlreadyCorrect: Boolean(raw.isAlreadyCorrect),
    correctedDe: String(raw.correctedDe).trim(),
    summaryBn: String(raw.summaryBn).trim(),
    summaryEn: isNonEmptyStr(raw.summaryEn)
      ? String(raw.summaryEn).trim()
      : String(raw.summaryBn).trim(),
    mistakes,
    practiceSentenceDe: String(raw.practiceSentenceDe).trim(),
    practiceSentenceBn: isNonEmptyStr(raw.practiceSentenceBn)
      ? String(raw.practiceSentenceBn).trim()
      : '',
    practiceSentenceEn: isNonEmptyStr(raw.practiceSentenceEn)
      ? String(raw.practiceSentenceEn).trim()
      : '',
  };
}

export function validateSpeakingTurnResult(raw: unknown): SpeakingTurnResult | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.partnerReplyDe)) return null;
  return {
    partnerReplyDe: String(raw.partnerReplyDe).trim(),
    partnerReplyBn: isNonEmptyStr(raw.partnerReplyBn) ? String(raw.partnerReplyBn).trim() : '',
    partnerReplyEn: isNonEmptyStr(raw.partnerReplyEn) ? String(raw.partnerReplyEn).trim() : '',
    hintDe: typeof raw.hintDe === 'string' ? raw.hintDe.trim() : '',
    sceneCompleted: Boolean(raw.sceneCompleted),
  };
}

export function validateSpeakingReportResult(raw: unknown): SpeakingReportResult | null {
  if (!isObj(raw) || !isObj(raw.scores) || !isNonEmptyStr(raw.overallSummaryBn)) return null;
  const mistakes = (Array.isArray(raw.mistakes) ? raw.mistakes : [])
    .filter(isObj)
    .filter((m) => isNonEmptyStr(m.saidDe) && isNonEmptyStr(m.betterDe))
    .map((m) => ({
      saidDe: String(m.saidDe).trim(),
      betterDe: String(m.betterDe).trim(),
      reasonBn: isNonEmptyStr(m.reasonBn) ? String(m.reasonBn).trim() : '',
      reasonEn: isNonEmptyStr(m.reasonEn) ? String(m.reasonEn).trim() : '',
    }));
  const betterPhrases = (Array.isArray(raw.betterPhrases) ? raw.betterPhrases : [])
    .filter(isObj)
    .filter((p) => isNonEmptyStr(p.de))
    .map((p) => ({
      de: String(p.de).trim(),
      bn: isNonEmptyStr(p.bn) ? String(p.bn).trim() : '',
      en: isNonEmptyStr(p.en) ? String(p.en).trim() : '',
    }));

  return {
    scores: {
      taskFulfilment: clampInt(raw.scores.taskFulfilment, 0, 10),
      vocabulary: clampInt(raw.scores.vocabulary, 0, 10),
      grammar: clampInt(raw.scores.grammar, 0, 10),
    },
    mistakes,
    betterPhrases,
    pronunciationNotesBn: isNonEmptyStr(raw.pronunciationNotesBn)
      ? String(raw.pronunciationNotesBn).trim()
      : 'উচ্চারণ স্পষ্ট রাখার জন্য ধীর গতিতে শব্দের শেষে মনোযোগ দিন।',
    pronunciationNotesEn: isNonEmptyStr(raw.pronunciationNotesEn)
      ? String(raw.pronunciationNotesEn).trim()
      : 'Focus on steady pacing and clear word endings.',
    overallSummaryBn: String(raw.overallSummaryBn).trim(),
    overallSummaryEn: isNonEmptyStr(raw.overallSummaryEn)
      ? String(raw.overallSummaryEn).trim()
      : String(raw.overallSummaryBn).trim(),
  };
}

export function validateExercisePack(
  raw: unknown,
  level: CEFRLevel,
  nowTs = Date.now()
): AIExercisePack | null {
  if (!isObj(raw) || !Array.isArray(raw.exercises) || raw.exercises.length === 0) return null;

  const validated: AIExerciseItem[] = [];
  for (let i = 0; i < raw.exercises.length; i++) {
    const item = raw.exercises[i];
    if (!isObj(item)) continue;
    if (
      !isNonEmptyStr(item.promptBn) ||
      !isNonEmptyStr(item.correctAnswer) ||
      !isNonEmptyStr(item.explanationBn)
    ) {
      continue;
    }

    const rawType = String(item.type ?? '');
    const correctAnswer = String(item.correctAnswer).trim();
    const id = `ai-ex-${nowTs}-${i + 1}`;

    if (rawType === 'sentence_builder') {
      const tiles = buildSentenceTilesFromAnswer(correctAnswer);
      if (tiles.length < 3) continue;
      validated.push({
        id,
        type: 'sentence_builder',
        sourceKind: 'sentence_builder',
        promptBn: String(item.promptBn).trim(),
        promptEn: isNonEmptyStr(item.promptEn)
          ? String(item.promptEn).trim()
          : String(item.promptBn).trim(),
        promptDe: typeof item.promptDe === 'string' ? item.promptDe.trim() : undefined,
        audioText: isNonEmptyStr(item.audioText) ? String(item.audioText).trim() : correctAnswer,
        tiles,
        correctAnswer,
        explanationBn: String(item.explanationBn).trim(),
        explanationEn: isNonEmptyStr(item.explanationEn)
          ? String(item.explanationEn).trim()
          : String(item.explanationBn).trim(),
        focusWordDe: isNonEmptyStr(item.focusWordDe)
          ? String(item.focusWordDe).trim()
          : correctAnswer.split(/\s+/)[0] ?? correctAnswer,
      });
    } else if (rawType === 'multiple_choice' || rawType === 'gap_fill' || rawType === 'translation') {
      const opts = Array.isArray(item.options)
        ? item.options.filter(isNonEmptyStr).map((o) => String(o).trim())
        : [];
      // Strict requirement: correctAnswer MUST exist in options
      if (opts.length < 2 || !opts.includes(correctAnswer)) continue;
      validated.push({
        id,
        type: rawType === 'gap_fill' ? 'gap_fill' : 'multiple_choice',
        sourceKind: rawType,
        promptBn: String(item.promptBn).trim(),
        promptEn: isNonEmptyStr(item.promptEn)
          ? String(item.promptEn).trim()
          : String(item.promptBn).trim(),
        promptDe: typeof item.promptDe === 'string' ? item.promptDe.trim() : undefined,
        audioText: isNonEmptyStr(item.audioText) ? String(item.audioText).trim() : correctAnswer,
        options: opts,
        correctAnswer,
        explanationBn: String(item.explanationBn).trim(),
        explanationEn: isNonEmptyStr(item.explanationEn)
          ? String(item.explanationEn).trim()
          : String(item.explanationBn).trim(),
        focusWordDe: isNonEmptyStr(item.focusWordDe)
          ? String(item.focusWordDe).trim()
          : correctAnswer,
      });
    }
  }

  if (validated.length < 5) return null;

  return {
    id: `ai-pack-${level.toLowerCase()}-${nowTs}`,
    level,
    createdAt: nowTs,
    titleBn: isNonEmptyStr(raw.titleBn) ? String(raw.titleBn).trim() : `${level} ব্যক্তিগত অনুশীলন`,
    titleEn: isNonEmptyStr(raw.titleEn) ? String(raw.titleEn).trim() : `${level} Personalised Drills`,
    exercises: validated,
  };
}

export function validateDynamicHoeren(
  raw: unknown,
  level: CEFRLevel,
  nowTs = Date.now()
): HoerenTask | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.titleDe) || !Array.isArray(raw.audioLines) || !Array.isArray(raw.questions)) {
    return null;
  }
  const audioLines = raw.audioLines
    .filter(isObj)
    .filter((l) => isNonEmptyStr(l.de))
    .map((l) => ({
      speaker: isNonEmptyStr(l.speaker) ? String(l.speaker).trim() : 'Sprecher',
      de: String(l.de).trim(),
      bn: isNonEmptyStr(l.bn) ? String(l.bn).trim() : '',
      en: isNonEmptyStr(l.en) ? String(l.en).trim() : '',
    }));
  const questions = raw.questions
    .filter(isObj)
    .filter((q) => {
      const opts = Array.isArray(q.options) ? q.options.filter(isNonEmptyStr).map(String) : [];
      return (
        isNonEmptyStr(q.questionDe) &&
        isNonEmptyStr(q.correctAnswer) &&
        opts.includes(String(q.correctAnswer).trim())
      );
    })
    .map((q, idx) => ({
      id: `ai-hq-${nowTs}-${idx + 1}`,
      type: (q.type === 'richtig_falsch' ? 'richtig_falsch' : 'multiple_choice') as
        | 'richtig_falsch'
        | 'multiple_choice',
      promptBn: isNonEmptyStr(q.promptBn) ? String(q.promptBn).trim() : 'অডিও শুনে উত্তর দিন:',
      promptEn: isNonEmptyStr(q.promptEn) ? String(q.promptEn).trim() : 'Listen and answer:',
      questionDe: String(q.questionDe).trim(),
      options: (q.options as unknown[]).map((o) => String(o).trim()),
      correctAnswer: String(q.correctAnswer).trim(),
      explanationBn: isNonEmptyStr(q.explanationBn) ? String(q.explanationBn).trim() : '',
      explanationEn: isNonEmptyStr(q.explanationEn) ? String(q.explanationEn).trim() : '',
    }));

  if (audioLines.length === 0 || questions.length === 0) return null;

  return {
    id: `ai-hoeren-${nowTs}`,
    level,
    format: 'dialogue',
    titleDe: String(raw.titleDe).trim(),
    titleBn: isNonEmptyStr(raw.titleBn) ? String(raw.titleBn).trim() : String(raw.titleDe).trim(),
    titleEn: isNonEmptyStr(raw.titleEn) ? String(raw.titleEn).trim() : String(raw.titleDe).trim(),
    contextBn: isNonEmptyStr(raw.contextBn) ? String(raw.contextBn).trim() : '',
    contextEn: isNonEmptyStr(raw.contextEn) ? String(raw.contextEn).trim() : '',
    audioLines,
    questions,
  };
}

export function validateDynamicLesen(
  raw: unknown,
  level: CEFRLevel,
  genre: LesenTask['genre'],
  nowTs = Date.now()
): LesenTask | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.passageDe) || !Array.isArray(raw.questions)) {
    return null;
  }
  const questions = raw.questions
    .filter(isObj)
    .filter((q) => {
      const opts = Array.isArray(q.options) ? q.options.filter(isNonEmptyStr).map(String) : [];
      return (
        isNonEmptyStr(q.questionDe) &&
        isNonEmptyStr(q.correctAnswer) &&
        opts.includes(String(q.correctAnswer).trim())
      );
    })
    .map((q, idx) => ({
      id: `ai-lq-${nowTs}-${idx + 1}`,
      type: (q.type === 'richtig_falsch' || q.type === 'matching'
        ? q.type
        : 'multiple_choice') as LesenTask['questions'][number]['type'],
      promptBn: isNonEmptyStr(q.promptBn) ? String(q.promptBn).trim() : 'পড়ে সঠিক উত্তর বেছে নিন:',
      promptEn: isNonEmptyStr(q.promptEn) ? String(q.promptEn).trim() : 'Read and choose:',
      questionDe: String(q.questionDe).trim(),
      options: (q.options as unknown[]).map((o) => String(o).trim()),
      correctAnswer: String(q.correctAnswer).trim(),
      explanationBn: isNonEmptyStr(q.explanationBn) ? String(q.explanationBn).trim() : '',
      explanationEn: isNonEmptyStr(q.explanationEn) ? String(q.explanationEn).trim() : '',
    }));

  if (questions.length === 0) return null;

  return {
    id: `ai-lesen-${nowTs}`,
    level,
    genre,
    titleDe: isNonEmptyStr(raw.titleDe) ? String(raw.titleDe).trim() : `${level} Lesetext`,
    titleBn: isNonEmptyStr(raw.titleBn) ? String(raw.titleBn).trim() : 'ডায়নামিক রিডিং অনুশীলন',
    titleEn: isNonEmptyStr(raw.titleEn) ? String(raw.titleEn).trim() : 'Dynamic Reading Practice',
    passageTitleDe: isNonEmptyStr(raw.passageTitleDe)
      ? String(raw.passageTitleDe).trim()
      : String(raw.titleDe ?? 'Text').trim(),
    passageDe: String(raw.passageDe).trim(),
    passageBn: isNonEmptyStr(raw.passageBn) ? String(raw.passageBn).trim() : '',
    passageEn: isNonEmptyStr(raw.passageEn) ? String(raw.passageEn).trim() : '',
    questions,
  };
}

export function validateWritingRubricResult(
  raw: unknown,
  expectedLpCount: number
): WritingRubricAIResult | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.feedbackBn) || !isNonEmptyStr(raw.correctedLetterDe)) {
    return null;
  }
  const sub = isObj(raw.subScores) ? raw.subScores : {};
  const taskAndLeitpunkte = clampInt(sub.taskAndLeitpunkte, 0, 10);
  const coherenceAndRegister = clampInt(sub.coherenceAndRegister, 0, 7);
  const grammarAndSpelling = clampInt(sub.grammarAndSpelling, 0, 8);
  const coveredRaw = Array.isArray(raw.coveredLeitpunkte) ? raw.coveredLeitpunkte : [];
  const coveredLeitpunkte = Array.from({ length: expectedLpCount }, (_, i) =>
    Boolean(coveredRaw[i])
  );
  const changes = (Array.isArray(raw.changes) ? raw.changes : [])
    .filter(isObj)
    .filter((c) => isNonEmptyStr(c.corrected))
    .map((c) => ({
      original: typeof c.original === 'string' ? c.original.trim() : '',
      corrected: String(c.corrected).trim(),
      reasonBn: isNonEmptyStr(c.reasonBn) ? String(c.reasonBn).trim() : '',
      reasonEn: isNonEmptyStr(c.reasonEn) ? String(c.reasonEn).trim() : '',
    }));

  return {
    rubricScoreOutOf25: clampInt(
      raw.rubricScoreOutOf25,
      0,
      25
    ),
    subScores: {
      taskAndLeitpunkte,
      coherenceAndRegister,
      grammarAndSpelling,
    },
    coveredLeitpunkte,
    registerOk: Boolean(raw.registerOk),
    feedbackBn: String(raw.feedbackBn).trim(),
    feedbackEn: isNonEmptyStr(raw.feedbackEn)
      ? String(raw.feedbackEn).trim()
      : String(raw.feedbackBn).trim(),
    correctedLetterDe: String(raw.correctedLetterDe).trim(),
    changes,
  };
}

export function validateSmartGreeting(raw: unknown): SmartGreetingResult | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.greetingBn) || !isNonEmptyStr(raw.greetingEn)) {
    return null;
  }
  return {
    greetingBn: String(raw.greetingBn).trim(),
    greetingEn: String(raw.greetingEn).trim(),
  };
}

export function validateGeneratedMockExam(
  raw: unknown,
  level: CEFRLevel,
  validUnitIds: Set<string>,
  nowTs = Date.now()
): MockExamDefinition | null {
  if (
    !isObj(raw) ||
    !Array.isArray(raw.hoeren) ||
    !Array.isArray(raw.lesen) ||
    !isObj(raw.schreiben) ||
    !Array.isArray(raw.sprechen)
  ) {
    return null;
  }

  const fallbackUnit =
    [...validUnitIds].find((id) => id.startsWith(level.toLowerCase())) ?? `${level.toLowerCase()}-u01`;

  const cleanUnit = (uid: unknown): string => {
    const s = typeof uid === 'string' ? uid.trim() : '';
    return validUnitIds.has(s) ? s : '';
  };

  const mapQuestions = (qList: unknown[]) => {
    const out = [];
    for (let i = 0; i < qList.length; i++) {
      const q = qList[i];
      if (!isObj(q)) continue;
      const opts = Array.isArray(q.options) ? q.options.filter(isNonEmptyStr).map((o) => String(o).trim()) : [];
      const ans = isNonEmptyStr(q.correctAnswer) ? String(q.correctAnswer).trim() : '';
      const unitId = cleanUnit(q.recommendedUnitId);
      if (!isNonEmptyStr(q.promptDe) || !ans || !opts.includes(ans) || !unitId) {
        return null; // Reject ungrounded or invalid unitId/options cleanly
      }
      out.push({
        id: isNonEmptyStr(q.id) ? String(q.id).trim() : `ai-q-${nowTs}-${i}`,
        promptDe: String(q.promptDe).trim(),
        promptBn: isNonEmptyStr(q.promptBn) ? String(q.promptBn).trim() : '',
        promptEn: isNonEmptyStr(q.promptEn) ? String(q.promptEn).trim() : '',
        options: opts,
        correctAnswer: ans,
        weakTopicBn: isNonEmptyStr(q.weakTopicBn) ? String(q.weakTopicBn).trim() : level,
        weakTopicEn: isNonEmptyStr(q.weakTopicEn) ? String(q.weakTopicEn).trim() : level,
        recommendedUnitId: unitId,
        explanationBn: isNonEmptyStr(q.explanationBn) ? String(q.explanationBn).trim() : '',
        explanationEn: isNonEmptyStr(q.explanationEn) ? String(q.explanationEn).trim() : '',
      });
    }
    return out;
  };

  const hoeren = [];
  for (let i = 0; i < raw.hoeren.length; i++) {
    const h = raw.hoeren[i];
    if (!isObj(h) || !Array.isArray(h.audioLines) || !Array.isArray(h.questions)) return null;
    const qs = mapQuestions(h.questions);
    if (!qs || qs.length === 0) return null;
    const lines = h.audioLines
      .filter(isObj)
      .filter((l) => isNonEmptyStr(l.de))
      .map((l) => ({
        speaker: isNonEmptyStr(l.speaker) ? String(l.speaker).trim() : 'Sprecher',
        de: String(l.de).trim(),
      }));
    if (lines.length === 0) return null;
    hoeren.push({
      id: `ai-mh-${nowTs}-${i + 1}`,
      partLabelDe: isNonEmptyStr(h.partLabelDe) ? String(h.partLabelDe).trim() : `Teil ${i + 1}`,
      titleBn: isNonEmptyStr(h.titleBn) ? String(h.titleBn).trim() : `Hören ${i + 1}`,
      titleEn: isNonEmptyStr(h.titleEn) ? String(h.titleEn).trim() : `Listening ${i + 1}`,
      playLimit: (h.playLimit === 1 ? 1 : 2) as 1 | 2,
      audioLines: lines,
      questions: qs,
    });
  }

  const lesen = [];
  for (let i = 0; i < raw.lesen.length; i++) {
    const l = raw.lesen[i];
    if (!isObj(l) || !isNonEmptyStr(l.passageDe) || !Array.isArray(l.questions)) return null;
    const qs = mapQuestions(l.questions);
    if (!qs || qs.length === 0) return null;
    lesen.push({
      id: `ai-ml-${nowTs}-${i + 1}`,
      partLabelDe: isNonEmptyStr(l.partLabelDe) ? String(l.partLabelDe).trim() : `Teil ${i + 1}`,
      passageTitleDe: isNonEmptyStr(l.passageTitleDe)
        ? String(l.passageTitleDe).trim()
        : 'Lesetext',
      passageDe: String(l.passageDe).trim(),
      questions: qs,
    });
  }

  const sc = raw.schreiben;
  const lpList = Array.isArray(sc.leitpunkte)
    ? sc.leitpunkte
        .filter(isObj)
        .filter((lp) => isNonEmptyStr(lp.de))
        .map((lp) => ({
          de: String(lp.de).trim(),
          bn: isNonEmptyStr(lp.bn) ? String(lp.bn).trim() : '',
          en: isNonEmptyStr(lp.en) ? String(lp.en).trim() : '',
          keywords: Array.isArray(lp.keywords)
            ? lp.keywords.filter(isNonEmptyStr).map((k) => String(k).trim())
            : [],
        }))
    : [];
  const scUnit = cleanUnit(sc.recommendedUnitId) || fallbackUnit;
  if (!isNonEmptyStr(sc.situationDe) || lpList.length === 0) return null;

  const sprechen = [];
  for (let i = 0; i < raw.sprechen.length; i++) {
    const sp = raw.sprechen[i];
    if (!isObj(sp) || !isNonEmptyStr(sp.titleDe) || !isNonEmptyStr(sp.sampleExpectedDe)) {
      return null;
    }
    const mode: SpeakingCardMode =
      sp.mode === 'introduce' ||
      sp.mode === 'request' ||
      sp.mode === 'plan' ||
      sp.mode === 'present'
        ? sp.mode
        : 'present';
    const spUnit = cleanUnit(sp.recommendedUnitId) || fallbackUnit;
    sprechen.push({
      id: `ai-msp-${nowTs}-${i + 1}`,
      mode,
      titleDe: String(sp.titleDe).trim(),
      titleBn: isNonEmptyStr(sp.titleBn) ? String(sp.titleBn).trim() : String(sp.titleDe).trim(),
      titleEn: isNonEmptyStr(sp.titleEn) ? String(sp.titleEn).trim() : String(sp.titleDe).trim(),
      promptsDe: Array.isArray(sp.promptsDe) ? sp.promptsDe.filter(isNonEmptyStr).map(String) : [],
      sampleExpectedDe: String(sp.sampleExpectedDe).trim(),
      checklistBn: Array.isArray(sp.checklistBn)
        ? sp.checklistBn.filter(isNonEmptyStr).map(String)
        : ['প্রশ্নগুলো স্পষ্টভাবে বলেছেন'],
      checklistEn: Array.isArray(sp.checklistEn)
        ? sp.checklistEn.filter(isNonEmptyStr).map(String)
        : ['Addressed all prompts clearly'],
      recommendedUnitId: spUnit,
    });
  }

  if (hoeren.length === 0 || lesen.length === 0 || sprechen.length === 0) return null;

  const durationsMinutes =
    level === 'A1'
      ? { hoeren: 20, lesen: 25, schreiben: 20, sprechen: 15 }
      : level === 'A2'
      ? { hoeren: 30, lesen: 30, schreiben: 30, sprechen: 15 }
      : { hoeren: 40, lesen: 65, schreiben: 60, sprechen: 15 };

  return {
    id: `ai-mock-${level.toLowerCase()}-${nowTs}`,
    level,
    titleDe: isNonEmptyStr(raw.titleDe)
      ? String(raw.titleDe).trim()
      : `${level} AI-Übungsprüfung`,
    titleBn: isNonEmptyStr(raw.titleBn)
      ? String(raw.titleBn).trim()
      : `${level} নতুন AI মক পরীক্ষা`,
    titleEn: isNonEmptyStr(raw.titleEn)
      ? String(raw.titleEn).trim()
      : `${level} Generated Practice Mock Exam`,
    durationsMinutes,
    hoeren,
    lesen,
    schreiben: {
      id: `ai-msc-${nowTs}`,
      titleDe: isNonEmptyStr(sc.titleDe) ? String(sc.titleDe).trim() : 'Schreiben',
      titleBn: isNonEmptyStr(sc.titleBn) ? String(sc.titleBn).trim() : 'লিখিত অংশ',
      titleEn: isNonEmptyStr(sc.titleEn) ? String(sc.titleEn).trim() : 'Writing task',
      register: sc.register === 'formal' ? 'formal' : 'informal',
      situationDe: String(sc.situationDe).trim(),
      situationBn: isNonEmptyStr(sc.situationBn)
        ? String(sc.situationBn).trim()
        : String(sc.situationDe).trim(),
      situationEn: isNonEmptyStr(sc.situationEn)
        ? String(sc.situationEn).trim()
        : String(sc.situationDe).trim(),
      leitpunkte: lpList,
      minWords: clampInt(sc.minWords, 20, 120),
      recommendedUnitId: scUnit,
    },
    sprechen,
  };
}

export function validateMockExamOpenGrade(raw: unknown): MockExamOpenGradeResult | null {
  if (!isObj(raw) || !isNonEmptyStr(raw.schreibenFeedbackBn) || !isNonEmptyStr(raw.sprechenFeedbackBn)) {
    return null;
  }
  return {
    schreibenScore: clampInt(raw.schreibenScore, 0, 25),
    schreibenFeedbackBn: String(raw.schreibenFeedbackBn).trim(),
    schreibenFeedbackEn: isNonEmptyStr(raw.schreibenFeedbackEn)
      ? String(raw.schreibenFeedbackEn).trim()
      : String(raw.schreibenFeedbackBn).trim(),
    sprechenScore: clampInt(raw.sprechenScore, 0, 25),
    sprechenFeedbackBn: String(raw.sprechenFeedbackBn).trim(),
    sprechenFeedbackEn: isNonEmptyStr(raw.sprechenFeedbackEn)
      ? String(raw.sprechenFeedbackEn).trim()
      : String(raw.sprechenFeedbackBn).trim(),
    pronunciationNotesBn: isNonEmptyStr(raw.pronunciationNotesBn)
      ? String(raw.pronunciationNotesBn).trim()
      : 'ভয়েস টেক্সট অনুযায়ী বাক্যগুলো স্পষ্ট ছিল; উচ্চারণ অনুমানমাত্র।',
    pronunciationNotesEn: isNonEmptyStr(raw.pronunciationNotesEn)
      ? String(raw.pronunciationNotesEn).trim()
      : 'Approximate transcript-based check complete.',
  };
}
