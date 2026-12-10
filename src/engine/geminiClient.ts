import type { AppLanguage, CEFRLevel } from '../types/content';
import type { SchreibenTask } from '../types/skills';
import { evaluateWritingWithAIRubric } from '../ai';
import type { WritingRubricAIResult } from '../ai/schemas';
import { DEFAULT_GEMINI_MODEL } from '../ai/keyStore';

export interface WritingEvaluationResult {
  source: 'gemini' | 'offline';
  wordCount: number;
  coveredLeitpunkte: boolean[];
  registerOk: boolean;
  feedbackText: string;
  correctedSample?: string;
  rubric?: WritingRubricAIResult;
  errorNote?: string;
}

export function evaluateWritingOffline(
  task: SchreibenTask,
  draft: string,
  lang: AppLanguage
): WritingEvaluationResult {
  const lower = draft.toLowerCase();
  const words = draft.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const coveredLeitpunkte = task.leitpunkte.map((lp) =>
    lp.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );

  const hasFormalMarkers =
    lower.includes('sehr geehrte') ||
    lower.includes('mit freundlichen grüßen') ||
    lower.includes('ihnen') ||
    lower.includes('sie ');
  const hasInformalMarkers =
    lower.includes('liebe') ||
    lower.includes('hallo') ||
    lower.includes('viele grüße') ||
    lower.includes('bis bald') ||
    lower.includes('du ') ||
    lower.includes('dir ');

  const registerOk =
    task.register === 'formal' ? hasFormalMarkers : hasInformalMarkers;

  const coveredCount = coveredLeitpunkte.filter(Boolean).length;
  const feedbackBn = [
    `শব্দ সংখ্যা: ${wordCount} (ন্যূনতম লক্ষ্য: ${task.minWords})।`,
    `মূল পয়েন্ট (Leitpunkte): ${coveredCount}/${task.leitpunkte.length}টি অন্তর্ভুক্ত হয়েছে।`,
    registerOk
      ? `সম্বোধন ও সমাপ্তি (${task.register === 'formal' ? 'Sie-রূপ' : 'du-রূপ'}) সঠিক আছে।`
      : `টিপস: ${
          task.register === 'formal'
            ? 'আনুষ্ঠানিক চিঠিতে "Sehr geehrte..." এবং শেষে "Mit freundlichen Grüßen" ব্যবহার করুন।'
            : 'বন্ধু/পরিচিত চিঠিতে "Liebe/r ..." বা "Hallo..." এবং শেষে "Viele Grüße" ব্যবহার করুন।'
        }`,
  ].join(' ');

  const feedbackEn = [
    `Word count: ${wordCount} (target minimum: ${task.minWords}).`,
    `Covered points (Leitpunkte): ${coveredCount}/${task.leitpunkte.length}.`,
    registerOk
      ? `Greeting/closing register (${task.register}) looks appropriate.`
      : `Tip: For a ${task.register} letter, check your greeting and sign-off phrases.`,
  ].join(' ');

  return {
    source: 'offline',
    wordCount,
    coveredLeitpunkte,
    registerOk,
    feedbackText: lang === 'bn' ? feedbackBn : feedbackEn,
  };
}

export async function evaluateWritingWithGemini(params: {
  apiKey: string;
  model?: string;
  task: SchreibenTask;
  draft: string;
  level: CEFRLevel;
  lang: AppLanguage;
  weakTopics?: string[];
}): Promise<WritingEvaluationResult> {
  const offline = evaluateWritingOffline(params.task, params.draft, params.lang);
  const key = params.apiKey.trim();
  if (!key) return offline;

  const res = await evaluateWritingWithAIRubric(
    { apiKey: key, model: params.model || DEFAULT_GEMINI_MODEL },
    {
      level: params.level,
      appLang: params.lang,
      weakTopics: params.weakTopics ?? [],
    },
    params.task,
    params.draft
  );

  if (res.ok) {
    return {
      ...offline,
      source: 'gemini',
      coveredLeitpunkte: res.data.coveredLeitpunkte,
      registerOk: res.data.registerOk,
      feedbackText: params.lang === 'bn' ? res.data.feedbackBn : res.data.feedbackEn,
      correctedSample: res.data.correctedLetterDe,
      rubric: res.data,
    };
  }

  return {
    ...offline,
    errorNote: params.lang === 'bn' ? res.messageBn : res.messageEn,
    feedbackText: `${offline.feedbackText} (${
      params.lang === 'bn' ? res.messageBn : res.messageEn
    })`,
  };
}
