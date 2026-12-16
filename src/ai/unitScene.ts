import type { CEFRLevel } from '../types/content';

export interface UnitSceneTurn {
  speaker: string;
  role: 'npc' | 'you';
  de: string;
  bn: string;
  en: string;
  /** For role "you": plausible wrong replies (the correct reply is `de`). */
  wrongOptions: string[];
}

export interface UnitSceneQuestion {
  promptBn: string;
  promptEn: string;
  options: string[];
  correctAnswer: string;
  explanationBn: string;
  explanationEn: string;
}

export interface UnitScene {
  titleDe: string;
  titleBn: string;
  titleEn: string;
  situationBn: string;
  situationEn: string;
  turns: UnitSceneTurn[];
  questions: UnitSceneQuestion[];
}

const STR = { type: 'STRING' };

export const UNIT_SCENE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['titleDe', 'titleBn', 'titleEn', 'situationBn', 'situationEn', 'turns', 'questions'],
  properties: {
    titleDe: STR,
    titleBn: STR,
    titleEn: STR,
    situationBn: STR,
    situationEn: STR,
    turns: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['speaker', 'role', 'de', 'bn', 'en', 'wrongOptions'],
        properties: {
          speaker: STR,
          role: STR,
          de: STR,
          bn: STR,
          en: STR,
          wrongOptions: { type: 'ARRAY', items: STR },
        },
      },
    },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['promptBn', 'promptEn', 'options', 'correctAnswer', 'explanationBn', 'explanationEn'],
        properties: {
          promptBn: STR,
          promptEn: STR,
          options: { type: 'ARRAY', items: STR },
          correctAnswer: STR,
          explanationBn: STR,
          explanationEn: STR,
        },
      },
    },
  },
};

export function buildUnitScenePrompt(params: {
  level: CEFRLevel;
  unitTitleDe: string;
  topicTag: string;
  grammarFocus: string;
  words: string[];
  variant: number;
  avoidTitles: string[];
}): string {
  return [
    `TASK: Write ONE realistic everyday situation in Germany as an interactive dialogue for a ${params.level} learner.`,
    `Unit theme: "${params.unitTitleDe}" (topic: ${params.topicTag}). Grammar focus: ${params.grammarFocus}.`,
    `Use at least 5 of these unit words naturally: ${params.words.join(', ')}.`,
    `Variation #${params.variant}. ${
      params.avoidTitles.length > 0
        ? `Pick a DIFFERENT situation than these earlier ones: ${params.avoidTitles.join(' | ')}.`
        : 'Pick a vivid, concrete situation (a real place, a real small problem to solve).'
    }`,
    `RULES:`,
    `- "turns": 6 to 8 lines, alternating roles. role "npc" is the other person; role "you" is the learner's reply. Start with "npc". Include 2 to 3 "you" turns.`,
    `- For every "you" turn, "de" is the one correct, natural reply. "wrongOptions" has exactly 2 plausible but wrong replies (wrong grammar, wrong meaning for the situation, or impolite). They must differ from "de". For "npc" turns, "wrongOptions" is [].`,
    `- Sentences are short and match ${params.level}. Use polite "Sie" with strangers.`,
    `- Give simple Bengali ("bn") and English ("en") for every line.`,
    `- "questions": exactly 3 multiple-choice questions about the dialogue (meaning, a word, or the grammar focus). "options" has 3 choices and "correctAnswer" equals one option exactly. Explanations in simple Bengali and English.`,
  ].join('\n');
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function validateUnitScene(raw: unknown): UnitScene | null {
  if (!isObj(raw) || !isStr(raw.titleDe) || !Array.isArray(raw.turns)) return null;

  const turns: UnitSceneTurn[] = [];
  for (const t of raw.turns) {
    if (!isObj(t) || !isStr(t.de)) continue;
    const role: 'npc' | 'you' = t.role === 'you' ? 'you' : 'npc';
    const de = String(t.de).trim();
    let wrong: string[] = [];
    if (role === 'you') {
      const seen = new Set([de.toLowerCase()]);
      wrong = (Array.isArray(t.wrongOptions) ? t.wrongOptions : [])
        .filter(isStr)
        .map((w) => String(w).trim())
        .filter((w) => {
          const k = w.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 2);
      // A choice with fewer than 2 distractors is not a real choice: show it as a plain line.
      if (wrong.length < 2) {
        turns.push({
          speaker: isStr(t.speaker) ? String(t.speaker).trim() : 'Sie',
          role: 'npc',
          de,
          bn: isStr(t.bn) ? String(t.bn).trim() : '',
          en: isStr(t.en) ? String(t.en).trim() : '',
          wrongOptions: [],
        });
        continue;
      }
    }
    turns.push({
      speaker: isStr(t.speaker) ? String(t.speaker).trim() : role === 'you' ? 'Sie' : 'Partner',
      role,
      de,
      bn: isStr(t.bn) ? String(t.bn).trim() : '',
      en: isStr(t.en) ? String(t.en).trim() : '',
      wrongOptions: wrong,
    });
  }
  if (turns.length < 4 || !turns.some((t) => t.role === 'you')) return null;

  const questions: UnitSceneQuestion[] = [];
  for (const q of Array.isArray(raw.questions) ? raw.questions : []) {
    if (!isObj(q) || !isStr(q.promptBn) || !isStr(q.correctAnswer) || !Array.isArray(q.options)) continue;
    const options = Array.from(new Set(q.options.filter(isStr).map((o) => String(o).trim())));
    const correctAnswer = String(q.correctAnswer).trim();
    if (options.length < 2 || !options.includes(correctAnswer)) continue;
    questions.push({
      promptBn: String(q.promptBn).trim(),
      promptEn: isStr(q.promptEn) ? String(q.promptEn).trim() : String(q.promptBn).trim(),
      options,
      correctAnswer,
      explanationBn: isStr(q.explanationBn) ? String(q.explanationBn).trim() : '',
      explanationEn: isStr(q.explanationEn) ? String(q.explanationEn).trim() : '',
    });
  }

  return {
    titleDe: String(raw.titleDe).trim(),
    titleBn: isStr(raw.titleBn) ? String(raw.titleBn).trim() : String(raw.titleDe).trim(),
    titleEn: isStr(raw.titleEn) ? String(raw.titleEn).trim() : String(raw.titleDe).trim(),
    situationBn: isStr(raw.situationBn) ? String(raw.situationBn).trim() : '',
    situationEn: isStr(raw.situationEn) ? String(raw.situationEn).trim() : '',
    turns,
    questions: questions.slice(0, 3),
  };
}
