import type { Article, CEFRLevel, VocabWord } from '../types/content';

export type RuleStrength = 'strong' | 'likely' | 'weak';
type Gender = 'der' | 'die' | 'das';

export interface ArticleRule {
  id: string;
  article: Gender;
  strength: RuleStrength;
  /** Word endings this rule covers (lowercase). */
  endings?: string[];
  /** Or a fixed set of words (lowercase) for meaning-based rules. */
  words?: string[];
  /** Known exceptions (lowercase) so the app never shows a rule on a word that breaks it. */
  exceptions?: string[];
  titleBn: string;
  titleEn: string;
  trickBn: string;
  trickEn: string;
  examples: string[];
}

/**
 * Gender rules for German nouns. "strong" holds almost always, "likely" is a good bet with known
 * exceptions, "weak" is only a hint. Hit rates are never typed in by hand: the Article Lab counts them
 * live against the loaded word list, and the tests check that each strong rule really is that reliable.
 */
export const ARTICLE_RULES: ArticleRule[] = [
  // ---------- DIE ----------
  {
    id: 'die-endings-strong',
    article: 'die',
    strength: 'strong',
    endings: ['ung', 'heit', 'keit', 'schaft', 'tion', 'sion', 'tät'],
    titleBn: '-ung, -heit, -keit, -schaft, -tion, -sion, -tät',
    titleEn: '-ung, -heit, -keit, -schaft, -tion, -sion, -tät',
    trickBn: 'এই ৭টি শেষাংশ দেখলেই "die" বলুন। সূত্র: "ung-heit-keit-schaft-tion-tät = DIE", যেমন die Zeitung, die Freiheit।',
    trickEn: 'See one of these endings and say "die". Chant: "ung-heit-keit-schaft-tion-tät = DIE", like die Zeitung, die Freiheit.',
    examples: ['die Zeitung', 'die Freiheit', 'die Möglichkeit', 'die Gesellschaft', 'die Information', 'die Universität'],
  },
  {
    id: 'die-ie-ik-ur-ei',
    article: 'die',
    strength: 'likely',
    endings: ['ie', 'ik', 'ur', 'ei', 'age', 'enz', 'anz'],
    exceptions: ['streik', 'plastik', 'flur', 'ingenieur', 'friseur', 'ei', 'genie', 'abitur', 'hai', 'bei', 'sei'],
    titleBn: '-ie, -ik, -ur, -ei, -age, -enz, -anz',
    titleEn: '-ie, -ik, -ur, -ei, -age, -enz, -anz',
    trickBn: 'বেশিরভাগই die (যেমন die Familie, die Kultur, die Bäckerei)। ব্যতিক্রম আছে: der Streik, der Flur, das Ei।',
    trickEn: 'Mostly die (die Familie, die Kultur, die Bäckerei). Exceptions exist: der Streik, der Flur, das Ei.',
    examples: ['die Familie', 'die Kultur', 'die Bäckerei', 'die Garage'],
  },
  {
    id: 'die-e',
    article: 'die',
    strength: 'likely',
    endings: ['e'],
    exceptions: ['gebäude', 'beste', 'homeoffice', 'ehegatte', 'kleingedruckte', 'update', 'ende', 'auge', 'ohrring', 'kollege', 'name', 'käse', 'junge', 'buchstabe', 'gedanke', 'wille', 'glaube', 'franzose', 'kunde', 'neffe', 'riese', 'affe', 'hase', 'löwe', 'experte', 'beruhigungsmittel', 'interesse', 'ergebnisse', 'ergebnis', 'bürgermeister', 'zeuge', 'erwachsene', 'deutsche', 'bekannte', 'verwandte', 'angestellte', 'arbeitslose', 'gast'],
    titleBn: 'শেষে -e',
    titleEn: 'Ending in -e',
    trickBn: 'শেষে -e থাকলে প্রায় ৫টার মধ্যে ৪টি শব্দ die (die Lampe, die Straße)। সাবধান: পুরুষ মানুষ বা প্রাণী হলে der (der Junge, der Kollege), আর das Ende, das Auge।',
    trickEn: 'Nouns ending in -e are die about 4 times out of 5 (die Lampe, die Straße). Careful: male people and animals take der (der Junge, der Kollege), plus das Ende, das Auge.',
    examples: ['die Lampe', 'die Straße', 'die Schule', 'die Tasche'],
  },
  {
    id: 'die-female',
    article: 'die',
    strength: 'strong',
    words: ['frau', 'mutter', 'schwester', 'tochter', 'tante', 'oma', 'großmutter', 'freundin', 'lehrerin', 'ärztin', 'studentin', 'kollegin', 'nachbarin', 'cousine', 'nichte', 'königin', 'kundin', 'verkäuferin', 'köchin', 'schülerin', 'chefin', 'managerin'],
    titleBn: 'নারী মানুষ ও -in',
    titleEn: 'Female people and -in (for people)',
    trickBn: 'নারী মানুষ = die (die Mutter, die Frau)। পেশার শেষে -in যোগ হলে নারী বোঝায় এবং সেটাও die (der Lehrer → die Lehrerin)।',
    trickEn: 'Female people are die (die Mutter, die Frau). Adding -in to a job makes it female and die (der Lehrer → die Lehrerin).',
    examples: ['die Mutter', 'die Schwester', 'die Lehrerin', 'die Ärztin'],
  },
  {
    id: 'die-numbers-trees',
    article: 'die',
    strength: 'likely',
    words: ['eins', 'zwei', 'drei', 'vier', 'fünf', 'rose', 'tulpe', 'eiche', 'birke', 'tanne', 'blume', 'banane', 'orange', 'zitrone', 'kirsche', 'erdbeere', 'tomate', 'kartoffel', 'zwiebel'],
    titleBn: 'সংখ্যা, গাছ, ফুল, ফল',
    titleEn: 'Numbers, trees, flowers, many fruits',
    trickBn: 'সংখ্যা (die Eins), বেশিরভাগ ফুল-গাছ ও ফল die। ব্যতিক্রম: der Apfel, der Kürbis, das Obst।',
    trickEn: 'Numbers (die Eins) and most flowers, trees and fruits are die. Exceptions: der Apfel, der Kürbis, das Obst.',
    examples: ['die Rose', 'die Banane', 'die Tomate'],
  },
  // ---------- DER ----------
  {
    id: 'der-endings-strong',
    article: 'der',
    strength: 'strong',
    endings: ['ling', 'ismus', 'ner', 'ist'],
    exceptions: ['frist', 'kündigungsfrist', 'christ', 'recycling', 'training', 'meeting', 'marketing'],
    titleBn: '-ling, -ismus, -ner (এবং -ist বোঝালে)',
    titleEn: '-ling, -ismus, -ner (and -ist for people)',
    trickBn: '-ling (der Frühling), -ismus (der Tourismus), -ner (der Partner) সবই der। -ist শুধু ব্যক্তি বোঝালে der (der Tourist)।',
    trickEn: '-ling (der Frühling), -ismus (der Tourismus), -ner (der Partner) are der. -ist is der only for people (der Tourist).',
    examples: ['der Frühling', 'der Tourismus', 'der Partner'],
  },
  {
    id: 'der-er',
    article: 'der',
    strength: 'weak',
    endings: ['er'],
    exceptions: ['mauer', 'haustier', 'ausdauer', 'steueridentifikationsnummer', 'einkommensteuer', 'mehrwertsteuer', 'steuer', 'schwester', 'mutter', 'tochter', 'butter', 'kinder', 'zimmer', 'fenster', 'messer', 'wasser', 'foto', 'theater', 'feuer', 'wetter', 'fieber', 'zucker', 'geld', 'alter', 'ufer', 'konzert', 'zentrum', 'lager', 'gewitter', 'kleidung', 'leder', 'silber', 'vater', 'tier', 'bier', 'papier', 'klavier', 'revier', 'quartier', 'ohr', 'uhr', 'tür', 'ahr', 'unter', 'ober', 'lieder'],
    titleBn: 'শেষে -er (ব্যক্তি বা যন্ত্র)',
    titleEn: 'Ending in -er (people or tools)',
    trickBn: 'যে কাজ করে সেই ব্যক্তি বা যন্ত্র = der (der Lehrer, der Computer)। কিন্তু এটা শুধু ইঙ্গিত, কারণ das Zimmer, die Mauer, die Mutter-ও আছে।',
    trickEn: 'The person or tool that does something is der (der Lehrer, der Computer). Only a hint though: das Zimmer, die Mauer and die Mutter break it.',
    examples: ['der Lehrer', 'der Computer', 'der Fahrer'],
  },
  {
    id: 'der-time',
    article: 'der',
    strength: 'strong',
    words: ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag', 'januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember', 'frühling', 'sommer', 'herbst', 'winter', 'morgen', 'vormittag', 'mittag', 'nachmittag', 'abend', 'tag', 'monat', 'norden', 'süden', 'osten', 'westen'],
    titleBn: 'দিন, মাস, ঋতু, দিনের অংশ, দিক',
    titleEn: 'Days, months, seasons, parts of the day, directions',
    trickBn: 'সময় ও দিকের নাম সব der: der Montag, der Juli, der Winter, der Morgen, der Norden। (ব্যতিক্রম: die Nacht, das Jahr, die Woche)',
    trickEn: 'Times and directions are all der: der Montag, der Juli, der Winter, der Morgen, der Norden. (Exceptions: die Nacht, das Jahr, die Woche)',
    examples: ['der Montag', 'der Juli', 'der Winter', 'der Norden'],
  },
  {
    id: 'der-male-weather',
    article: 'der',
    strength: 'strong',
    words: ['mann', 'vater', 'bruder', 'sohn', 'onkel', 'opa', 'großvater', 'freund', 'lehrer', 'arzt', 'student', 'kollege', 'nachbar', 'cousin', 'neffe', 'könig', 'kunde', 'verkäufer', 'koch', 'schüler', 'chef', 'junge', 'regen', 'schnee', 'wind', 'nebel', 'hagel', 'sturm', 'donner', 'blitz'],
    titleBn: 'পুরুষ মানুষ ও আবহাওয়া',
    titleEn: 'Male people and weather',
    trickBn: 'পুরুষ মানুষ = der (der Vater, der Lehrer)। বৃষ্টি-বাতাস-তুষার = der (der Regen, der Wind, der Schnee)। (ব্যতিক্রম: das Wetter, die Sonne)',
    trickEn: 'Male people are der (der Vater, der Lehrer). Rain, wind and snow are der (der Regen, der Wind, der Schnee). (Exceptions: das Wetter, die Sonne)',
    examples: ['der Vater', 'der Regen', 'der Wind'],
  },
  // ---------- DAS ----------
  {
    id: 'das-diminutive',
    article: 'das',
    strength: 'strong',
    endings: ['chen', 'lein'],
    exceptions: ['kuchen', 'drachen', 'lachen'],
    titleBn: '-chen, -lein (ছোট বোঝাতে)',
    titleEn: '-chen, -lein (the "little" ending)',
    trickBn: '"ছোট" বোঝানো -chen/-lein সবসময় das, এমনকি মেয়ের নামেও: das Mädchen, das Fräulein। ব্যতিক্রম শুধু der Kuchen।',
    trickEn: 'The "little" endings -chen/-lein are always das, even for girls: das Mädchen. Only der Kuchen breaks it.',
    examples: ['das Mädchen', 'das Brötchen', 'das Häuschen'],
  },
  {
    id: 'das-endings-likely',
    article: 'das',
    strength: 'likely',
    endings: ['ment', 'nis', 'tum', 'um', 'ett'],
    exceptions: ['moment', 'zement', 'traum', 'kellerraum', 'raum', 'baum', 'saum', 'schaum', 'aufenthaltserlaubnis', 'niederlassungserlaubnis', 'erlaubnis', 'kenntnis', 'erkenntnis', 'ergebnis', 'bedürfnis', 'erlebnis', 'ereignis', 'verhältnis', 'geheimnis', 'gefängnis', 'reichtum', 'irrtum'],
    titleBn: '-ment, -nis, -tum, -um, -ett',
    titleEn: '-ment, -nis, -tum, -um, -ett',
    trickBn: 'বেশিরভাগই das (das Dokument, das Museum, das Ergebnis)। ব্যতিক্রম: der Raum, der Traum, der Moment, die Erlaubnis।',
    trickEn: 'Mostly das (das Dokument, das Museum, das Ergebnis). Exceptions: der Raum, der Traum, der Moment, die Erlaubnis.',
    examples: ['das Dokument', 'das Museum', 'das Ergebnis', 'das Ticket'],
  },
  {
    id: 'das-young-metal',
    article: 'das',
    strength: 'strong',
    words: ['kind', 'baby', 'kalb', 'lamm', 'ferkel', 'gold', 'silber', 'eisen', 'kupfer', 'zinn', 'blei', 'deutsch', 'englisch', 'französisch', 'spanisch', 'bengalisch', 'rot', 'blau', 'grün', 'gelb', 'schwarz', 'weiß'],
    titleBn: 'শিশু, ধাতু, ভাষা, রং',
    titleEn: 'Young beings, metals, languages, colours',
    trickBn: 'শিশু (das Kind, das Baby), ধাতু (das Gold, das Eisen), ভাষার নাম (das Deutsch), রংয়ের নাম (das Blau) সব das।',
    trickEn: 'Young beings (das Kind, das Baby), metals (das Gold, das Eisen), language names (das Deutsch) and colour names (das Blau) are all das.',
    examples: ['das Kind', 'das Gold', 'das Deutsch', 'das Blau'],
  },
  {
    id: 'das-verb-noun',
    article: 'das',
    strength: 'strong',
    words: ['essen', 'trinken', 'leben', 'lernen', 'arbeiten', 'wohnen', 'schwimmen', 'laufen', 'lesen', 'schreiben', 'sprechen', 'kochen', 'reisen', 'einkaufen', 'frühstücken', 'rauchen', 'training', 'zusammenleben', 'vertrauen', 'treffen', 'verfahren'],
    titleBn: 'ক্রিয়া থেকে বানানো noun',
    titleEn: 'Verbs turned into nouns',
    trickBn: 'ক্রিয়ার মূল রূপ (infinitive) noun হিসেবে ব্যবহার করলে সবসময় das: essen → das Essen, leben → das Leben, lernen → das Lernen।',
    trickEn: 'When a verb in its basic form is used as a noun it is always das: essen → das Essen, leben → das Leben.',
    examples: ['das Essen', 'das Leben', 'das Lernen'],
  },
];

const lower = (s: string) => s.toLowerCase();

/** Rules that apply to this noun, strongest first. Known exceptions never match. */
export function matchRules(word: string): ArticleRule[] {
  const w = lower(word.trim());
  const order: Record<RuleStrength, number> = { strong: 0, likely: 1, weak: 2 };
  const hits: ArticleRule[] = [];
  for (const rule of ARTICLE_RULES) {
    if (rule.exceptions?.includes(w)) continue;
    if (rule.words?.includes(w)) {
      hits.push(rule);
      continue;
    }
    if (rule.endings?.some((e) => w.length > e.length + 1 && w.endsWith(e))) hits.push(rule);
  }
  return hits.sort((a, b) => order[a.strength] - order[b.strength]);
}

export interface RuleStats {
  matches: number;
  correct: number;
  pct: number;
}

/** How often the rule's article is right among the given words. Counted live, never typed in. */
export function ruleStats(rule: ArticleRule, vocab: VocabWord[]): RuleStats {
  let matches = 0;
  let correct = 0;
  for (const v of vocab) {
    if (v.article !== 'der' && v.article !== 'die' && v.article !== 'das') continue;
    if (!matchRules(v.word).some((r) => r.id === rule.id)) continue;
    matches += 1;
    if (v.article === rule.article) correct += 1;
  }
  return { matches, correct, pct: matches ? Math.round((correct / matches) * 100) : 0 };
}

/** Compound nouns take the article of their LAST part: Haus + Tür → die Haustür. */
export function findCompoundHead(word: string, vocab: VocabWord[]): VocabWord | null {
  const w = lower(word);
  let best: VocabWord | null = null;
  for (const v of vocab) {
    if (v.article !== 'der' && v.article !== 'die' && v.article !== 'das') continue;
    const h = lower(v.word);
    if (h.length < 4 || h === w || w.length < h.length + 3 || !w.endsWith(h)) continue;
    if (!best || h.length > best.word.length) best = v;
  }
  return best;
}

export interface ArticleTrick {
  article: Article;
  kind: 'rule' | 'compound' | 'none';
  rule?: ArticleRule;
  head?: VocabWord;
}

/** The best memory aid for a noun: a rule, a compound head, or honest "no rule, learn it with its article". */
export function articleTrick(word: string, vocab: VocabWord[], article?: Article): ArticleTrick {
  const rules = matchRules(word);
  const rule = rules.find((r) => !article || r.article === article) ?? rules[0];
  if (rule && (rule.strength !== 'weak' || !article || rule.article === article)) {
    return { article: rule.article, kind: 'rule', rule };
  }
  const head = findCompoundHead(word, vocab);
  if (head) return { article: head.article, kind: 'compound', head };
  return { article: article ?? null, kind: 'none' };
}

export interface ArticleDrillItem {
  word: VocabWord;
  hasRule: boolean;
}

export function buildArticleDrill(opts: {
  vocab: VocabWord[];
  levels: CEFRLevel[];
  count?: number;
  missedIds?: Set<string>;
  rand?: () => number;
}): ArticleDrillItem[] {
  const { vocab, levels, count = 10, missedIds = new Set<string>(), rand = Math.random } = opts;
  const pool = vocab.filter(
    (v) => levels.includes(v.level) && (v.article === 'der' || v.article === 'die' || v.article === 'das')
  );
  const scored = pool
    .map((v) => ({ v, s: (missedIds.has(v.id) ? 3 : 0) + (matchRules(v.word).length ? 1 : 0) + rand() * 2 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map(({ v }) => ({ word: v, hasRule: matchRules(v.word).length > 0 }));
  // shuffle so the missed words are not all at the start
  for (let i = scored.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [scored[i], scored[j]] = [scored[j], scored[i]];
  }
  return scored;
}
