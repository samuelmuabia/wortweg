import type { ExerciseItem, UnitDefinition } from '../types/content';
import type { LearningEvent } from '../types/learning';

export type Role = 'subj' | 'verb' | 'obj' | 'dat' | 'time' | 'place' | 'conn' | 'inf' | 'other';

export interface DiagramPart {
  text: string;
  role: Role;
}

export interface Diagram {
  labelBn: string;
  labelEn: string;
  parts: DiagramPart[];
  noteBn?: string;
  noteEn?: string;
}

export interface FormTable {
  titleBn: string;
  titleEn: string;
  headers: string[];
  rows: string[][];
}

export interface GrammarTopic {
  id: string;
  level: 'A1' | 'A2' | 'B1';
  icon: string;
  titleBn: string;
  titleEn: string;
  /** Matches units whose grammarFocus contains one of these strings. */
  focusKeys: string[];
  ruleBn: string;
  ruleEn: string;
  diagrams: Diagram[];
  tables?: FormTable[];
  /** A trap that is specific to Bengali speakers. */
  trapBn: string;
  trapEn: string;
  mistakesDe: Array<{ wrong: string; right: string }>;
}

export const ROLE_LABEL: Record<Role, { bn: string; en: string }> = {
  subj: { bn: 'কর্তা', en: 'Subject' },
  verb: { bn: 'ক্রিয়া', en: 'Verb' },
  obj: { bn: 'কর্ম (Akkusativ)', en: 'Object (Akk.)' },
  dat: { bn: 'Dativ', en: 'Dative' },
  time: { bn: 'সময়', en: 'Time' },
  place: { bn: 'স্থান', en: 'Place' },
  conn: { bn: 'সংযোজক', en: 'Connector' },
  inf: { bn: 'Infinitiv / Partizip', en: 'Infinitive / Participle' },
  other: { bn: 'অন্যান্য', en: 'Other' },
};

const p = (text: string, role: Role): DiagramPart => ({ text, role });

export const GRAMMAR_TOPICS: GrammarTopic[] = [
  {
    id: 'v2',
    level: 'A1',
    icon: '2️⃣',
    titleBn: 'ক্রিয়া সবসময় ২ নম্বরে (V2)',
    titleEn: 'The verb is always in position 2 (V2)',
    focusKeys: ['Verb-Zweit', 'Ja/Nein-Fragen'],
    ruleBn: 'সাধারণ বাক্যে ক্রিয়া (Verb) সবসময় ২য় অবস্থানে বসে। ১ম অবস্থানে কী আছে তা বদলাতে পারে (কর্তা, সময় বা স্থান), কিন্তু ক্রিয়া ২ নম্বরেই থাকে। হ্যাঁ/না প্রশ্নে ক্রিয়া ১ নম্বরে যায়।',
    ruleEn: 'In a normal statement the verb is always in position 2. Position 1 can hold the subject, a time or a place, but the verb stays second. In yes/no questions the verb moves to position 1.',
    diagrams: [
      { labelBn: 'কর্তা দিয়ে শুরু', labelEn: 'Starting with the subject', parts: [p('Ich', 'subj'), p('lerne', 'verb'), p('heute', 'time'), p('Deutsch', 'obj')] },
      { labelBn: 'সময় দিয়ে শুরু, ক্রিয়া তবু ২য়', labelEn: 'Starting with the time, verb still 2nd', parts: [p('Heute', 'time'), p('lerne', 'verb'), p('ich', 'subj'), p('Deutsch', 'obj')], noteBn: 'কর্তা ও ক্রিয়ার জায়গা বদলায়, ক্রিয়া ২য়ই থাকে।', noteEn: 'Subject and verb swap, the verb stays second.' },
      { labelBn: 'হ্যাঁ/না প্রশ্ন: ক্রিয়া ১ম', labelEn: 'Yes/no question: verb first', parts: [p('Lernst', 'verb'), p('du', 'subj'), p('heute', 'time'), p('Deutsch', 'obj'), p('?', 'other')] },
    ],
    trapBn: 'বাংলায় ক্রিয়া বাক্যের শেষে বসে ("আমি জার্মান শিখি")। জার্মান সাধারণ বাক্যে ক্রিয়া ২য়: "Ich lerne Deutsch", ভুল: "Ich Deutsch lerne"।',
    trapEn: 'In Bengali the verb goes last. In a German statement it is 2nd: "Ich lerne Deutsch", not "Ich Deutsch lerne".',
    mistakesDe: [{ wrong: 'Heute ich lerne Deutsch.', right: 'Heute lerne ich Deutsch.' }, { wrong: 'Ich Deutsch lerne.', right: 'Ich lerne Deutsch.' }],
  },
  {
    id: 'akkusativ',
    level: 'A1',
    icon: '🎯',
    titleBn: 'Akkusativ: der → den',
    titleEn: 'Accusative: der → den',
    focusKeys: ['Akkusativ'],
    ruleBn: 'যাকে বা যা-কে কিছু করা হয় (Wen? Was?) সেটাই Akkusativ। শুধু পুরুষবাচক (der) শব্দ বদলায়: der → den, ein → einen, kein → keinen, mein → meinen। die, das ও বহুবচন একই থাকে।',
    ruleEn: 'The thing something is done to (Wen? Was?) is in the accusative. Only masculine (der) words change: der → den, ein → einen, kein → keinen, mein → meinen. die, das and plurals stay the same.',
    diagrams: [
      { labelBn: 'পুরুষবাচক: বদলায়', labelEn: 'Masculine: changes', parts: [p('Ich', 'subj'), p('sehe', 'verb'), p('den', 'obj'), p('Mann', 'obj')] },
      { labelBn: 'স্ত্রী ও ক্লীব: বদলায় না', labelEn: 'Feminine and neuter: no change', parts: [p('Ich', 'subj'), p('sehe', 'verb'), p('die', 'obj'), p('Frau', 'obj')] },
    ],
    tables: [
      {
        titleBn: 'Nominativ → Akkusativ', titleEn: 'Nominative → Accusative',
        headers: ['', 'der (m)', 'die (f)', 'das (n)', 'die (Pl)'],
        rows: [['Nominativ', 'der / ein', 'die / eine', 'das / ein', 'die'], ['Akkusativ', 'den / einen', 'die / eine', 'das / ein', 'die']],
      },
    ],
    trapBn: 'বাংলায় লিঙ্গভেদে শব্দ বদলায় না, তাই der/die/das আলাদা করে মুখস্থ করতে হয়। সুখবর: Akkusativ-এ শুধু der বদলায়।',
    trapEn: 'Bengali has no noun genders, so der/die/das must be memorised. Good news: in the accusative only der changes.',
    mistakesDe: [{ wrong: 'Ich habe der Hund.', right: 'Ich habe den Hund.' }, { wrong: 'Ich brauche ein Stift.', right: 'Ich brauche einen Stift.' }],
  },
  {
    id: 'modal',
    level: 'A1',
    icon: '🔒',
    titleBn: 'Modalverb ও Satzklammer',
    titleEn: 'Modal verbs and the sentence bracket',
    focusKeys: ['Modalverben:', 'Modalverben-Mix', 'Modalverb "wollen"'],
    ruleBn: 'Modalverb (können, müssen, dürfen, sollen, wollen) ২য় অবস্থানে বসে আর মূল ক্রিয়া Infinitiv রূপে একদম শেষে যায়। মাঝখানে বাকি অংশ থাকে, এটাই "Satzklammer" (বাক্যের বন্ধনী)।',
    ruleEn: 'The modal verb (können, müssen, dürfen, sollen, wollen) sits in position 2 and the main verb goes to the very end as an infinitive. Everything else sits between them: the sentence bracket.',
    diagrams: [
      { labelBn: 'বন্ধনী: ২য় অবস্থান + শেষ', labelEn: 'Bracket: position 2 + end', parts: [p('Ich', 'subj'), p('muss', 'verb'), p('heute', 'time'), p('früh', 'time'), p('aufstehen', 'inf')] },
      { labelBn: 'প্রশ্ন', labelEn: 'Question', parts: [p('Kannst', 'verb'), p('du', 'subj'), p('mir', 'dat'), p('helfen', 'inf'), p('?', 'other')] },
    ],
    tables: [
      {
        titleBn: 'ich / du / er-sie-es', titleEn: 'ich / du / er-sie-es',
        headers: ['', 'ich', 'du', 'er/sie/es'],
        rows: [['können', 'kann', 'kannst', 'kann'], ['müssen', 'muss', 'musst', 'muss'], ['dürfen', 'darf', 'darfst', 'darf'], ['sollen', 'soll', 'sollst', 'soll'], ['wollen', 'will', 'willst', 'will']],
      },
    ],
    trapBn: 'ich ও er/sie/es-এর রূপ একই (ich kann, er kann), কোনো -t বা -e যোগ হয় না।',
    trapEn: 'ich and er/sie/es have the same form (ich kann, er kann). No -e or -t is added.',
    mistakesDe: [{ wrong: 'Ich kann sprechen Deutsch.', right: 'Ich kann Deutsch sprechen.' }, { wrong: 'Er kannt schwimmen.', right: 'Er kann schwimmen.' }],
  },
  {
    id: 'trennbar',
    level: 'A1',
    icon: '✂️',
    titleBn: 'ট্রেনবার ক্রিয়া',
    titleEn: 'Separable verbs',
    focusKeys: ['Trennbare'],
    ruleBn: 'কিছু ক্রিয়ার উপসর্গ (auf-, an-, ein-, mit-, ab-) সাধারণ বাক্যে আলাদা হয়ে বাক্যের শেষে যায়। মূল অংশ ২য় অবস্থানে থাকে। Modalverb-এর সাথে ক্রিয়া আবার একসাথে থাকে।',
    ruleEn: 'Some verbs have a prefix (auf-, an-, ein-, mit-, ab-) that splits off and goes to the end of a normal sentence. The stem stays in position 2. With a modal verb the verb stays together.',
    diagrams: [
      { labelBn: 'আলাদা হয়', labelEn: 'Splits', parts: [p('Ich', 'subj'), p('stehe', 'verb'), p('um', 'time'), p('7 Uhr', 'time'), p('auf', 'inf')] },
      { labelBn: 'Modalverb-এর সাথে একসাথে', labelEn: 'Together with a modal', parts: [p('Ich', 'subj'), p('muss', 'verb'), p('früh', 'time'), p('aufstehen', 'inf')] },
    ],
    trapBn: 'উপসর্গ ভুলে যাওয়া সবচেয়ে সাধারণ ভুল: "Ich stehe um 7 Uhr" অসম্পূর্ণ, শেষে "auf" লাগবে।',
    trapEn: 'Forgetting the prefix is the most common mistake: "Ich stehe um 7 Uhr" is incomplete, it needs "auf" at the end.',
    mistakesDe: [{ wrong: 'Ich aufstehe um 7 Uhr.', right: 'Ich stehe um 7 Uhr auf.' }, { wrong: 'Der Kurs fängt um 9 Uhr.', right: 'Der Kurs fängt um 9 Uhr an.' }],
  },
  {
    id: 'perfekt',
    level: 'A2',
    icon: '⏪',
    titleBn: 'Perfekt (অতীত)',
    titleEn: 'Perfect tense (past)',
    focusKeys: ['Perfekt'],
    ruleBn: 'haben (বা sein) ২য় অবস্থানে + Partizip II শেষে। বেশিরভাগ ক্রিয়া haben নেয়। চলাচল ও অবস্থা বদলের ক্রিয়া (gehen, fahren, fliegen, kommen, bleiben, sein) sein নেয়।',
    ruleEn: 'haben (or sein) in position 2 + the participle II at the end. Most verbs take haben. Verbs of movement and change of state (gehen, fahren, fliegen, kommen, bleiben, sein) take sein.',
    diagrams: [
      { labelBn: 'haben + Partizip II', labelEn: 'haben + participle II', parts: [p('Ich', 'subj'), p('habe', 'verb'), p('gestern', 'time'), p('Pizza', 'obj'), p('gegessen', 'inf')] },
      { labelBn: 'sein + Partizip II', labelEn: 'sein + participle II', parts: [p('Wir', 'subj'), p('sind', 'verb'), p('nach Berlin', 'place'), p('gefahren', 'inf')] },
    ],
    tables: [
      {
        titleBn: 'Partizip II গঠন', titleEn: 'Forming participle II',
        headers: ['ধরন / Type', 'Infinitiv', 'Partizip II'],
        rows: [['ge-…-t', 'machen', 'gemacht'], ['ge-…-en', 'essen', 'gegessen'], ['trennbar', 'aufstehen', 'aufgestanden'], ['ohne ge-', 'bestellen', 'bestellt'], ['ohne ge-', 'telefonieren', 'telefoniert']],
      },
    ],
    trapBn: 'বাংলায় একটি ক্রিয়াই অতীত বোঝায় ("খেয়েছি")। জার্মানে দুই অংশ লাগে: haben/sein + Partizip, আর Partizip বাক্যের শেষে।',
    trapEn: 'Bengali marks the past on one verb. German needs two parts, haben/sein + participle, and the participle goes last.',
    mistakesDe: [{ wrong: 'Ich habe gegessen Pizza.', right: 'Ich habe Pizza gegessen.' }, { wrong: 'Ich habe nach Berlin gefahren.', right: 'Ich bin nach Berlin gefahren.' }],
  },
  {
    id: 'nebensatz',
    level: 'A2',
    icon: '⬇️',
    titleBn: 'Nebensatz: ক্রিয়া শেষে',
    titleEn: 'Subordinate clauses: verb at the end',
    focusKeys: ['Nebensatz', 'Satzverbindung'],
    ruleBn: 'weil, dass, wenn, obwohl দিয়ে শুরু হওয়া উপবাক্যে (Nebensatz) ক্রিয়া শেষে যায়। এরপর মূল বাক্য হলে তার ক্রিয়া সংযোজকের ঠিক পরে আসে। deshalb/darum/trotzdem দিয়ে বাক্য শুরু হলে ক্রিয়া আবার ২য়।',
    ruleEn: 'After weil, dass, wenn, obwohl the verb goes to the end of the clause. If the subordinate clause comes first, the main verb follows straight away. After deshalb/darum/trotzdem the verb is back in position 2.',
    diagrams: [
      { labelBn: 'weil: ক্রিয়া শেষে', labelEn: 'weil: verb last', parts: [p('Ich', 'subj'), p('bleibe', 'verb'), p('zu Hause', 'place'), p(',', 'other'), p('weil', 'conn'), p('ich', 'subj'), p('krank', 'other'), p('bin', 'verb')] },
      { labelBn: 'deshalb: ক্রিয়া ২য়', labelEn: 'deshalb: verb 2nd', parts: [p('Ich', 'subj'), p('bin', 'verb'), p('krank', 'other'), p(',', 'other'), p('deshalb', 'conn'), p('bleibe', 'verb'), p('ich', 'subj'), p('zu Hause', 'place')] },
      { labelBn: 'Nebensatz আগে: ক্রিয়ার পাশে ক্রিয়া', labelEn: 'Subordinate clause first: verbs side by side', parts: [p('Wenn', 'conn'), p('ich', 'subj'), p('Zeit', 'obj'), p('habe', 'verb'), p(',', 'other'), p('rufe', 'verb'), p('ich', 'subj'), p('dich', 'obj'), p('an', 'inf')] },
    ],
    trapBn: 'বাংলার মতো ক্রিয়া শেষে যাওয়া এখানে ঠিক, কিন্তু শুধু weil/dass/wenn/obwohl-এর পরে। অন্য জায়গায় ক্রিয়া ২য়।',
    trapEn: 'Verb-last feels natural from Bengali, but in German only after weil/dass/wenn/obwohl. Everywhere else the verb is 2nd.',
    mistakesDe: [{ wrong: 'Ich bleibe zu Hause, weil ich bin krank.', right: 'Ich bleibe zu Hause, weil ich krank bin.' }, { wrong: 'Ich bin krank, deshalb ich bleibe zu Hause.', right: 'Ich bin krank, deshalb bleibe ich zu Hause.' }],
  },
  {
    id: 'dativ',
    level: 'A2',
    icon: '🤝',
    titleBn: 'Dativ ও Wechselpräpositionen',
    titleEn: 'Dative and two-way prepositions',
    focusKeys: ['Dativ-Artikel', 'Dativ-Personal', 'Wechselpräpositionen'],
    ruleBn: 'Dativ হলো "কাকে?" (Wem?)। der → dem, die → der, das → dem, বহুবচনে die → den (নামের শেষে -n)। mit, nach, bei, von, zu, aus, seit সবসময় Dativ নেয়। in, auf, an, unter, über, vor, hinter, neben, zwischen: স্থির অবস্থান (Wo?) → Dativ, গতি (Wohin?) → Akkusativ।',
    ruleEn: 'The dative answers "to whom?" (Wem?). der → dem, die → der, das → dem, plural die → den (+n on the noun). mit, nach, bei, von, zu, aus, seit always take the dative. For in, auf, an, unter, über, vor, hinter, neben, zwischen: position (Wo?) → dative, movement (Wohin?) → accusative.',
    diagrams: [
      { labelBn: 'Wo? স্থির → Dativ', labelEn: 'Wo? position → dative', parts: [p('Das Buch', 'subj'), p('liegt', 'verb'), p('auf', 'conn'), p('dem', 'dat'), p('Tisch', 'dat')] },
      { labelBn: 'Wohin? গতি → Akkusativ', labelEn: 'Wohin? movement → accusative', parts: [p('Ich', 'subj'), p('lege', 'verb'), p('das Buch', 'obj'), p('auf', 'conn'), p('den', 'obj'), p('Tisch', 'obj')] },
    ],
    tables: [
      {
        titleBn: 'Artikel', titleEn: 'Articles',
        headers: ['', 'm', 'f', 'n', 'Pl'],
        rows: [['Nominativ', 'der', 'die', 'das', 'die'], ['Akkusativ', 'den', 'die', 'das', 'die'], ['Dativ', 'dem', 'der', 'dem', 'den (+n)']],
      },
    ],
    trapBn: 'প্রশ্ন করুন: "কোথায়?" (Wo) হলে Dativ, "কোথায় যাচ্ছে?" (Wohin) হলে Akkusativ।',
    trapEn: 'Ask the question: "Wo?" → dative, "Wohin?" → accusative.',
    mistakesDe: [{ wrong: 'Ich fahre mit den Bus.', right: 'Ich fahre mit dem Bus.' }, { wrong: 'Ich gehe in dem Park.', right: 'Ich gehe in den Park.' }],
  },
  {
    id: 'konjunktiv2',
    level: 'B1',
    icon: '💭',
    titleBn: 'Konjunktiv II (ইচ্ছা, ভদ্র অনুরোধ)',
    titleEn: 'Subjunctive II (wishes, polite requests)',
    focusKeys: ['Konjunktiv II'],
    ruleBn: 'অবাস্তব ইচ্ছা, ভদ্র অনুরোধ ও পরামর্শে Konjunktiv II ব্যবহার হয়। সাধারণত wäre, hätte, könnte, würde + Infinitiv। অনুরোধে: "Könnten Sie mir helfen?" পরামর্শে: "Du solltest mehr schlafen।"',
    ruleEn: 'Konjunktiv II is used for unreal wishes, polite requests and advice. Usually wäre, hätte, könnte or würde + infinitive. Request: "Könnten Sie mir helfen?" Advice: "Du solltest mehr schlafen."',
    diagrams: [
      { labelBn: 'অবাস্তব শর্ত', labelEn: 'Unreal condition', parts: [p('Wenn', 'conn'), p('ich', 'subj'), p('Zeit', 'obj'), p('hätte', 'verb'), p(',', 'other'), p('würde', 'verb'), p('ich', 'subj'), p('reisen', 'inf')] },
      { labelBn: 'ভদ্র অনুরোধ', labelEn: 'Polite request', parts: [p('Könnten', 'verb'), p('Sie', 'subj'), p('mir', 'dat'), p('helfen', 'inf'), p('?', 'other')] },
    ],
    tables: [
      {
        titleBn: 'গুরুত্বপূর্ণ রূপ', titleEn: 'Key forms',
        headers: ['', 'ich', 'du', 'er/sie/es', 'wir'],
        rows: [['sein', 'wäre', 'wärst', 'wäre', 'wären'], ['haben', 'hätte', 'hättest', 'hätte', 'hätten'], ['können', 'könnte', 'könntest', 'könnte', 'könnten'], ['werden', 'würde', 'würdest', 'würde', 'würden']],
      },
    ],
    trapBn: 'বাংলায় "যদি ... হতো" দিয়ে ইচ্ছা বোঝানো হয়। জার্মানে wenn-বাক্যে wäre/hätte, মূল বাক্যে würde + Infinitiv (শেষে)।',
    trapEn: 'Bengali uses "যদি ... হতো" for wishes. German uses wäre/hätte in the wenn-clause and würde + infinitive (at the end) in the main clause.',
    mistakesDe: [{ wrong: 'Wenn ich Zeit habe, ich würde reisen.', right: 'Wenn ich Zeit hätte, würde ich reisen.' }],
  },
  {
    id: 'passiv',
    level: 'B1',
    icon: '🔄',
    titleBn: 'Passiv (কর্মবাচ্য)',
    titleEn: 'Passive voice',
    focusKeys: ['Passiv'],
    ruleBn: 'যখন কাজটা গুরুত্বপূর্ণ, কে করছে নয়, তখন Passiv: werden (২য় অবস্থানে) + Partizip II (শেষে)। অতীতে wurde/wurden। কর্তাকে বলতে হলে von + Dativ।',
    ruleEn: 'When the action matters more than who does it, use the passive: werden (position 2) + participle II (at the end). Past: wurde/wurden. To name the doer use von + dative.',
    diagrams: [
      { labelBn: 'সক্রিয় (Aktiv)', labelEn: 'Active', parts: [p('Der Mechaniker', 'subj'), p('repariert', 'verb'), p('das Auto', 'obj')] },
      { labelBn: 'কর্মবাচ্য (Passiv)', labelEn: 'Passive', parts: [p('Das Auto', 'subj'), p('wird', 'verb'), p('vom Mechaniker', 'dat'), p('repariert', 'inf')], noteBn: 'Akkusativ-এর কর্মটি এখন কর্তা হয়ে গেছে।', noteEn: 'The accusative object has become the subject.' },
      { labelBn: 'অতীত', labelEn: 'Past', parts: [p('Das Auto', 'subj'), p('wurde', 'verb'), p('gestern', 'time'), p('repariert', 'inf')] },
    ],
    trapBn: 'werden-এর অর্থ এখানে "হওয়া" নয়, সহায়ক ক্রিয়া। "Das Auto wird repariert" = "গাড়িটা মেরামত করা হচ্ছে"।',
    trapEn: 'Here werden is a helper verb, not "become". "Das Auto wird repariert" = "the car is being repaired".',
    mistakesDe: [{ wrong: 'Das Auto wird repariert von der Mechaniker.', right: 'Das Auto wird vom Mechaniker repariert.' }],
  },
  {
    id: 'relativ',
    level: 'B1',
    icon: '🔗',
    titleBn: 'Relativsatz',
    titleEn: 'Relative clauses',
    focusKeys: ['Relativsätze'],
    ruleBn: 'Relativsatz একটি noun সম্পর্কে অতিরিক্ত তথ্য দেয়। Relativpronomen-এর লিঙ্গ ও বচন আগের noun-এর মতো, আর case ঠিক হয় উপবাক্যের ভেতরের ভূমিকা অনুযায়ী। ক্রিয়া শেষে যায়, আর কমা বাধ্যতামূলক।',
    ruleEn: 'A relative clause adds information about a noun. The pronoun matches the noun in gender and number, and its case comes from its role inside the clause. The verb goes last and the comma is required.',
    diagrams: [
      { labelBn: 'কর্তা হিসেবে (Nominativ)', labelEn: 'As subject (nominative)', parts: [p('Der Mann', 'subj'), p(',', 'other'), p('der', 'conn'), p('dort', 'place'), p('steht', 'verb'), p(',', 'other'), p('ist', 'verb'), p('mein Lehrer', 'obj')] },
      { labelBn: 'কর্ম হিসেবে (Akkusativ)', labelEn: 'As object (accusative)', parts: [p('Das Buch', 'subj'), p(',', 'other'), p('das', 'conn'), p('ich', 'subj'), p('lese', 'verb'), p(',', 'other'), p('ist', 'verb'), p('neu', 'other')] },
    ],
    tables: [
      {
        titleBn: 'Relativpronomen', titleEn: 'Relative pronouns',
        headers: ['', 'm', 'f', 'n', 'Pl'],
        rows: [['Nominativ', 'der', 'die', 'das', 'die'], ['Akkusativ', 'den', 'die', 'das', 'die'], ['Dativ', 'dem', 'der', 'dem', 'denen']],
      },
    ],
    trapBn: 'বাংলায় "যে লোকটি ওখানে দাঁড়িয়ে আছে" বাক্যের আগে বসে। জার্মানে noun-এর পরে কমা দিয়ে আসে।',
    trapEn: 'Bengali puts "the man who stands there" as a phrase before the noun. German adds a comma clause after the noun.',
    mistakesDe: [{ wrong: 'Der Mann, der steht dort, ist mein Lehrer.', right: 'Der Mann, der dort steht, ist mein Lehrer.' }],
  },
  {
    id: 'konnektoren',
    level: 'B1',
    icon: '🧩',
    titleBn: 'obwohl, trotzdem, damit, um … zu',
    titleEn: 'obwohl, trotzdem, damit, um … zu',
    focusKeys: ['Konzessivsätze', 'Finalsätze'],
    ruleBn: 'obwohl (যদিও) Nebensatz আনে: ক্রিয়া শেষে। trotzdem (তবুও) বাক্যের শুরুতে বসলে ক্রিয়া ২য়। "um … zu + Infinitiv" একই কর্তা হলে, "damit" কর্তা আলাদা হলে।',
    ruleEn: 'obwohl (although) starts a subordinate clause: verb last. trotzdem (nevertheless) in first position keeps the verb 2nd. "um … zu + infinitive" when the subject is the same, "damit" when it differs.',
    diagrams: [
      { labelBn: 'obwohl: ক্রিয়া শেষে', labelEn: 'obwohl: verb last', parts: [p('Obwohl', 'conn'), p('es', 'subj'), p('regnet', 'verb'), p(',', 'other'), p('gehe', 'verb'), p('ich', 'subj'), p('spazieren', 'inf')] },
      { labelBn: 'trotzdem: ক্রিয়া ২য়', labelEn: 'trotzdem: verb 2nd', parts: [p('Es', 'subj'), p('regnet', 'verb'), p(',', 'other'), p('trotzdem', 'conn'), p('gehe', 'verb'), p('ich', 'subj'), p('spazieren', 'inf')] },
      { labelBn: 'um … zu', labelEn: 'um … zu', parts: [p('Ich', 'subj'), p('lerne', 'verb'), p('Deutsch', 'obj'), p(',', 'other'), p('um', 'conn'), p('hier', 'place'), p('zu', 'conn'), p('arbeiten', 'inf')] },
    ],
    trapBn: 'obwohl ও trotzdem-এর অর্থ প্রায় এক, কিন্তু ক্রিয়ার জায়গা আলাদা: obwohl → শেষে, trotzdem → ২য়।',
    trapEn: 'obwohl and trotzdem mean almost the same, but the verb moves: obwohl → last, trotzdem → 2nd.',
    mistakesDe: [{ wrong: 'Obwohl es regnet, ich gehe spazieren.', right: 'Obwohl es regnet, gehe ich spazieren.' }, { wrong: 'Trotzdem ich bin müde, arbeite ich.', right: 'Ich bin müde, trotzdem arbeite ich.' }],
  },
];

export function unitsForTopic(topic: GrammarTopic, units: UnitDefinition[]): UnitDefinition[] {
  return units.filter((u) => topic.focusKeys.some((k) => u.grammarFocus.includes(k)));
}

export type MasteryLevel = 'new' | 'learning' | 'practising' | 'mastered';

export interface TopicMastery {
  level: MasteryLevel;
  attempts: number;
  /** Recency-weighted accuracy 0..1, or null while there is too little data. */
  accuracy: number | null;
}

const HALF_LIFE_DAYS = 10;
const MIN_WEIGHT = 4;

/** Mastery from real answers only: recent answers count more, and a topic stays "new" until there is enough evidence. */
export function topicMastery(topic: GrammarTopic, units: UnitDefinition[], events: LearningEvent[] | undefined, now = Date.now()): TopicMastery {
  const focuses = new Set(unitsForTopic(topic, units).map((u) => u.grammarFocus));
  let attempts = 0;
  let weight = 0;
  let good = 0;
  for (const e of events ?? []) {
    if (e.type !== 'question_answered' || typeof e.correct !== 'boolean' || !e.topic || !focuses.has(e.topic)) continue;
    attempts += 1;
    const w = Math.pow(0.5, Math.max(0, now - e.at) / (HALF_LIFE_DAYS * 86_400_000));
    weight += w;
    if (e.correct) good += w;
  }
  if (weight < MIN_WEIGHT) return { level: 'new', attempts, accuracy: null };
  const accuracy = good / weight;
  const level: MasteryLevel = accuracy >= 0.85 && weight >= 8 ? 'mastered' : accuracy >= 0.65 ? 'practising' : 'learning';
  return { level, attempts, accuracy };
}

export interface LabQuestion {
  unitId: string;
  focus: string;
  exercise: ExerciseItem;
}

/** Practice questions come from the topic's own lessons, so the content and explanations are already checked. */
export function buildLabQuestions(
  topic: GrammarTopic,
  units: UnitDefinition[],
  count = 8,
  rand: () => number = Math.random
): LabQuestion[] {
  const pool: LabQuestion[] = [];
  for (const u of unitsForTopic(topic, units)) {
    for (const ex of u.exercises) {
      if (!ex.options || ex.options.length < 2 || !ex.options.includes(ex.correctAnswer)) continue;
      if (ex.type === 'audio_match' || ex.type === 'sentence_builder') continue;
      pool.push({ unitId: u.id, focus: u.grammarFocus, exercise: ex });
    }
  }
  const out = [...pool];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, count);
}
