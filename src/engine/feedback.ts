import type { ExerciseItem, VocabExample, VocabWord } from '../types/content';
import type { MistakeCategory } from '../types/learning';
import { foldGerman } from './quizGen';

export interface Feedback {
  category: MistakeCategory;
  /** "high" only when the answer itself proves the kind of mistake. */
  confidence: 'high' | 'low';
  /** What went wrong in this answer, from the evidence. Empty when we cannot tell. */
  whyBn: string;
  whyEn: string;
  /** The general rule behind it. */
  ruleBn: string;
  ruleEn: string;
  /** A warning for Bengali speakers. */
  warnBn: string;
  warnEn: string;
  example: VocabExample | null;
}

const BASE_ARTICLES = new Set(['der', 'die', 'das']);
const ARTICLE_FORMS = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des',
  'ein', 'eine', 'einen', 'einem', 'einer', 'eines',
  'kein', 'keine', 'keinen', 'keinem', 'keiner',
  'mein', 'meine', 'meinen', 'meinem', 'meiner',
  'dein', 'deine', 'deinen', 'deinem', 'deiner',
]);
const PREPOSITIONS = new Set([
  'in', 'im', 'an', 'am', 'auf', 'aus', 'bei', 'beim', 'mit', 'nach', 'von', 'vom', 'zu', 'zum', 'zur',
  'für', 'um', 'durch', 'gegen', 'ohne', 'über', 'unter', 'vor', 'hinter', 'neben', 'zwischen', 'bis',
  'seit', 'ab', 'außer', 'statt', 'wegen', 'trotz', 'während',
]);

const BENGALI = /[\u0980-\u09FF]/;

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:"“”„'()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function clean(text: string): string {
  return text.trim().toLowerCase().replace(/[.,!?;:]+$/g, '');
}

function editDistance(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Gender hints that hold for (almost) every German noun with this ending. */
export function reliableArticleHint(word: string): { article: 'der' | 'die' | 'das'; ending: string } | null {
  const w = word.toLowerCase();
  const rules: Array<[string, 'der' | 'die' | 'das']> = [
    ['ung', 'die'], ['heit', 'die'], ['keit', 'die'], ['schaft', 'die'], ['tion', 'die'], ['tät', 'die'],
    ['chen', 'das'], ['lein', 'das'], ['ismus', 'der'], ['ling', 'der'],
  ];
  for (const [ending, article] of rules) {
    if (w.length > ending.length + 2 && w.endsWith(ending)) return { article, ending };
  }
  return null;
}

/** Works out the kind of mistake. It names a specific cause only when the answer proves it. */
export function classifyMistake(
  exercise: ExerciseItem,
  userAnswer: string
): { category: MistakeCategory; confidence: 'high' | 'low'; missing?: string[]; extra?: string[]; firstDiff?: { at: number; got: string; want: string } } {
  const answer = userAnswer.trim();
  const correct = exercise.correctAnswer.trim();
  const a = clean(answer);
  const c = clean(correct);
  const promptOnly = `${exercise.promptDe ?? ''} ${exercise.promptEn} ${exercise.promptBn}`;
  const promptText = `${promptOnly} ${exercise.explanationEn}`;

  if (exercise.type === 'sentence_builder') {
    const at = tokens(answer);
    const ct = tokens(correct);
    const sortedEqual = [...at].sort().join('|') === [...ct].sort().join('|');
    if (sortedEqual) {
      const idx = at.findIndex((w, i) => w !== ct[i]);
      return { category: 'word_order', confidence: 'high', firstDiff: { at: idx, got: at[idx], want: ct[idx] } };
    }
    const missing = ct.filter((w) => !at.includes(w));
    const extra = at.filter((w) => !ct.includes(w));
    return { category: 'sentence_structure', confidence: 'low', missing, extra };
  }

  if (exercise.type === 'audio_match') return { category: 'listening', confidence: 'high' };
  if (exercise.type === 'error_spot') return { category: 'other', confidence: 'low' };

  if (BENGALI.test(answer) || BENGALI.test(correct)) return { category: 'vocabulary', confidence: 'high' };

  if (BASE_ARTICLES.has(a) && BASE_ARTICLES.has(c)) return { category: 'article', confidence: 'high' };
  if (ARTICLE_FORMS.has(a) && ARTICLE_FORMS.has(c)) return { category: 'case', confidence: 'low' };
  if (PREPOSITIONS.has(a) && PREPOSITIONS.has(c)) return { category: 'preposition', confidence: 'high' };

  const isOption = (exercise.options ?? []).some((o) => clean(o) === a);
  if (/präteritum|perfekt|partizip|conjugat|verb form|ক্রিয়া/i.test(promptText)) {
    return { category: 'verb_form', confidence: editDistance(a, c) <= 4 ? 'high' : 'low' };
  }
  if (/plural|বহুবচন|mehrzahl/i.test(promptOnly)) return { category: 'plural', confidence: 'low' };
  if (!isOption && a.length >= 3 && c.length >= 3 && editDistance(foldGerman(a), foldGerman(c)) <= 2) {
    return { category: 'spelling', confidence: 'high' };
  }
  return { category: 'other', confidence: 'low' };
}

interface Texts {
  ruleBn: string;
  ruleEn: string;
  warnBn: string;
  warnEn: string;
}

const TEXTS: Record<MistakeCategory, Texts> = {
  article: {
    ruleBn: 'প্রতিটা জার্মান noun-এর নির্দিষ্ট article আছে: der (পুংলিঙ্গ), die (স্ত্রীলিঙ্গ), das (ক্লীবলিঙ্গ)। noun শেখার সময় article-ও একসাথে মুখস্থ করুন।',
    ruleEn: 'Every German noun has a fixed article: der (masculine), die (feminine), das (neuter). Learn the article together with the noun.',
    warnBn: 'বাংলায় noun-এর article বা লিঙ্গ নেই, তাই শুধু শব্দ মুখস্থ করলে article ভুল হয়।',
    warnEn: 'Bengali nouns have no article or gender, so learning only the word often leads to wrong articles.',
  },
  case: {
    ruleBn: 'noun-এর আগের article বাক্যে তার ভূমিকা অনুযায়ী বদলায়। পুংলিঙ্গ: der (কর্তা) → den (সরাসরি কর্ম) → dem (পরোক্ষ কর্ম)। স্ত্রীলিঙ্গ: die → die → der। ক্লীবলিঙ্গ: das → das → dem।',
    ruleEn: 'The article changes with the noun’s role in the sentence. Masculine: der (subject) → den (direct object) → dem (indirect object). Feminine: die → die → der. Neuter: das → das → dem.',
    warnBn: 'বাংলায় কারকে noun-এর আগে কিছু বদলায় না। জার্মানে article-ই বদলে যায়, তাই সেদিকে নজর দিন।',
    warnEn: 'In Bengali the word before the noun does not change with its role. In German the article does, so watch it.',
  },
  preposition: {
    ruleBn: 'কিছু preposition সবসময় একই case নেয়। Dativ: mit, nach, von, zu, bei, aus, seit। Akkusativ: für, durch, gegen, ohne, um। সংক্ষেপ: zu + der = zur, zu + dem = zum।',
    ruleEn: 'Some prepositions always take one case. Dativ: mit, nach, von, zu, bei, aus, seit. Akkusativ: für, durch, gegen, ohne, um. Contractions: zu + der = zur, zu + dem = zum.',
    warnBn: 'বাংলার বিভক্তি (-কে, -এ, -র সাথে) জার্মান preposition-এর সাথে এক-এক মেলে না। preposition আর তার case একসাথে শিখুন।',
    warnEn: 'Bengali suffixes do not map one-to-one to German prepositions. Learn each preposition with its case.',
  },
  word_order: {
    ruleBn: 'সাধারণ বাক্যে conjugated verb ২য় স্থানে বসে। Ja/Nein-প্রশ্নে verb ১ম স্থানে। weil, dass-এর পরের অংশে verb একদম শেষে যায়।',
    ruleEn: 'In a normal statement the conjugated verb is in position 2. In yes/no questions it is first. After weil or dass it goes to the end.',
    warnBn: 'বাংলায় verb বাক্যের শেষে বসে। জার্মানে সাধারণ বাক্যে verb ২য় স্থানে আনতে হবে।',
    warnEn: 'In Bengali the verb comes last. In German it must come second in a normal statement.',
  },
  plural: {
    ruleBn: 'জার্মান plural-এর একটাই নিয়ম নেই: -e, -en, -er, -s, umlaut, বা অপরিবর্তিত। noun-এর সাথে plural-ও মুখস্থ করুন।',
    ruleEn: 'German has no single plural rule: -e, -en, -er, -s, umlaut, or no change. Learn the plural with each noun.',
    warnBn: 'বাংলার মতো সব noun-এ একই চিহ্ন (-রা, -গুলো) বসে না।',
    warnEn: 'Unlike Bengali, there is no single plural marker for all nouns.',
  },
  spelling: {
    ruleBn: 'ä, ö, ü, ß আলাদা অক্ষর। সব noun-এর প্রথম অক্ষর বড় হাতের (Wohnung, Schule)।',
    ruleEn: 'ä, ö, ü and ß are separate letters. Every noun starts with a capital letter (Wohnung, Schule).',
    warnBn: 'শুনে লিখলে sch, ch, ei/ie আর ü প্রায়ই গুলিয়ে যায়।',
    warnEn: 'When writing from sound, sch, ch, ei/ie and ü are easy to mix up.',
  },
  verb_form: {
    ruleBn: 'ক্রিয়ার রূপ কর্তা ও কাল অনুযায়ী বদলায়: ich gehe, du gehst, er geht। Perfekt: haben/sein + Partizip II (ich habe gemacht)। Präteritum-এ অনেক ক্রিয়ার ভেতরের স্বর বদলায় (sprechen → sprach)।',
    ruleEn: 'Verb forms change with the subject and tense: ich gehe, du gehst, er geht. Perfekt: haben/sein + Partizip II (ich habe gemacht). In Präteritum many verbs change their stem vowel (sprechen → sprach).',
    warnBn: 'বাংলায় কর্তা অনুযায়ী ক্রিয়ার রূপ আছে, কিন্তু জার্মানে অনিয়মিত ক্রিয়াগুলো (sein, haben, gehen) আলাদা করে মুখস্থ করতে হয়।',
    warnEn: 'Irregular German verbs (sein, haben, gehen) have to be memorised separately.',
  },
  vocabulary: {
    ruleBn: 'শব্দটার অর্থ গুলিয়ে ফেলেছেন। শব্দটা উদাহরণ বাক্যসহ আবার দেখুন এবং নিজে একটা বাক্য বানান।',
    ruleEn: 'The meaning was mixed up. Look at the word again with its example sentence and make your own sentence.',
    warnBn: 'দেখতে কাছাকাছি শব্দ (যেমন kennen/wissen) আলাদা অর্থের হতে পারে।',
    warnEn: 'Words that look similar (like kennen/wissen) can mean different things.',
  },
  sentence_structure: {
    ruleBn: 'বাক্যে কোনো শব্দ বাদ পড়েছে বা বাড়তি গেছে। প্রশ্নের শব্দগুলো সবকটা ব্যবহার করুন।',
    ruleEn: 'A word is missing or extra in the sentence. Use every word from the prompt exactly once.',
    warnBn: 'ছোট শব্দ (zu, an, sich) আর বিভাজ্য ক্রিয়ার অংশ সহজে বাদ পড়ে।',
    warnEn: 'Small words (zu, an, sich) and the parts of separable verbs are easy to drop.',
  },
  listening: {
    ruleBn: 'শুনে ঠিকমতো ধরতে পারেননি। ধীর গতিতে আবার শুনুন, তারপর শব্দটা জোরে বলুন।',
    ruleEn: 'You did not catch it by ear. Listen again slowly, then say the word aloud.',
    warnBn: 'জার্মানে শব্দের শেষ অংশ (-en, -er) দ্রুত বললে প্রায় শোনাই যায় না।',
    warnEn: 'Word endings (-en, -er) are barely audible in fast speech.',
  },
  other: { ruleBn: '', ruleEn: '', warnBn: '', warnEn: '' },
};

export function categoryLabel(category: MistakeCategory): { bn: string; en: string } {
  const labels: Record<MistakeCategory, { bn: string; en: string }> = {
    article: { bn: 'Article', en: 'Article' },
    case: { bn: 'Case (Kasus)', en: 'Case' },
    preposition: { bn: 'Preposition', en: 'Preposition' },
    word_order: { bn: 'শব্দক্রম', en: 'Word order' },
    plural: { bn: 'Plural', en: 'Plural' },
    spelling: { bn: 'বানান', en: 'Spelling' },
    verb_form: { bn: 'ক্রিয়ার রূপ', en: 'Verb form' },
    vocabulary: { bn: 'শব্দের অর্থ', en: 'Vocabulary' },
    sentence_structure: { bn: 'বাক্যের গঠন', en: 'Sentence structure' },
    listening: { bn: 'শোনা', en: 'Listening' },
    other: { bn: 'অন্যান্য', en: 'Other' },
  };
  return labels[category];
}

export function buildFeedback(params: {
  exercise: ExerciseItem;
  userAnswer: string;
  word?: VocabWord | null;
}): Feedback {
  const { exercise, userAnswer, word } = params;
  const found = classifyMistake(exercise, userAnswer);
  const texts = TEXTS[found.category];
  let whyBn = '';
  let whyEn = '';
  const you = userAnswer.trim();
  const right = exercise.correctAnswer.trim();

  switch (found.category) {
    case 'article': {
      const w = word && clean(right) === word.article ? word : null;
      if (w) {
        whyBn = `আপনি "${you}" বেছেছেন, কিন্তু ${w.word}-এর article হলো ${w.article} (${w.meaningBn})।`;
        whyEn = `You chose "${you}", but the article of ${w.word} is ${w.article} (${w.meaningEn}).`;
      } else {
        whyBn = `আপনি "${you}" বেছেছেন, সঠিক article হলো "${right}"।`;
        whyEn = `You chose "${you}"; the correct article is "${right}".`;
      }
      const target = (w?.word ?? '').toLowerCase();
      const hint = target ? reliableArticleHint(target) : null;
      if (hint && hint.article === clean(right)) {
        whyBn += ` টিপ: -${hint.ending} দিয়ে শেষ হওয়া noun প্রায় সবসময় ${hint.article} হয়।`;
        whyEn += ` Tip: nouns ending in -${hint.ending} are almost always ${hint.article}.`;
      }
      break;
    }
    case 'case':
      whyBn = `আপনি "${you}" বেছেছেন, সঠিক রূপ "${right}"। দুটোই article-এর রূপ, তাই লিঙ্গ বা case-এর গোলমাল হতে পারে।`;
      whyEn = `You chose "${you}"; the correct form is "${right}". Both are article forms, so gender or case may be the cause.`;
      break;
    case 'preposition':
      whyBn = `আপনি "${you}" বেছেছেন, কিন্তু এখানে "${right}" বসে।`;
      whyEn = `You chose "${you}", but "${right}" fits here.`;
      break;
    case 'word_order': {
      const d = found.firstDiff;
      whyBn = 'আপনার শব্দগুলো ঠিক আছে, শুধু ক্রম ভুল।';
      whyEn = 'Your words are right, only the order is wrong.';
      if (d && d.at >= 0 && d.want) {
        whyBn += ` ${d.at + 1} নম্বর স্থানে "${d.want}" হবে, আপনি "${d.got}" দিয়েছেন।`;
        whyEn += ` Position ${d.at + 1} should be "${d.want}", you put "${d.got}".`;
      }
      break;
    }
    case 'sentence_structure': {
      const parts: string[] = [];
      const partsEn: string[] = [];
      if (found.missing?.length) {
        parts.push(`বাদ পড়েছে: ${found.missing.join(', ')}`);
        partsEn.push(`missing: ${found.missing.join(', ')}`);
      }
      if (found.extra?.length) {
        parts.push(`বাড়তি: ${found.extra.join(', ')}`);
        partsEn.push(`extra: ${found.extra.join(', ')}`);
      }
      whyBn = parts.join('; ');
      whyEn = partsEn.join('; ');
      break;
    }
    case 'plural': {
      if (word?.plural && clean(right).includes(clean(word.plural))) {
        whyBn = `${word.word}-এর plural হলো "die ${word.plural}"।`;
        whyEn = `The plural of ${word.word} is "die ${word.plural}".`;
      }
      break;
    }
    case 'spelling':
      whyBn = `আপনি "${you}" লিখেছেন, সঠিক বানান "${right}"।`;
      whyEn = `You wrote "${you}"; the correct spelling is "${right}".`;
      break;
    case 'verb_form':
      whyBn = `আপনি "${you}" বেছেছেন, কিন্তু এখানে "${right}" রূপ লাগবে।`;
      whyEn = `You chose "${you}", but this sentence needs the form "${right}".`;
      break;
    case 'listening':
      whyBn = `শব্দটা ছিল "${right}", আপনি "${you}" ধরেছেন।`;
      whyEn = `The word was "${right}"; you heard "${you}".`;
      break;
    default:
      break;
  }

  const example = word?.examples?.[0] ?? null;
  return {
    category: found.category,
    confidence: found.confidence,
    whyBn,
    whyEn,
    ruleBn: texts.ruleBn,
    ruleEn: texts.ruleEn,
    warnBn: texts.warnBn,
    warnEn: texts.warnEn,
    example,
  };
}
