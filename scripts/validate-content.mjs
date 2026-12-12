import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const glossary = readJson('public/content/glossary/grammar_terms.json');
const placement = readJson('public/content/placement_test.json');

const termIds = new Set(glossary.map((t) => t.id));
const wordMap = new Map();
const unitIds = new Set();
const errors = [];

if (placement.length < 12) {
  errors.push(`Placement test too short: ${placement.length}`);
}

const checkExerciseList = (unitId, label, items) => {
  for (const item of items) {
    if (!item.id || !item.promptBn || !item.promptEn || !item.correctAnswer) {
      errors.push(`${unitId} ${label} item incomplete: ${item.id}`);
      continue;
    }
    if (item.type === 'gap_fill' && !(item.promptDe ?? '').includes('___')) {
      errors.push(`${unitId} ${item.id}: gap_fill needs promptDe containing ___`);
    }
    if (item.type === 'sentence_builder') {
      if (!Array.isArray(item.tiles) || item.tiles.length < 3) {
        errors.push(`${unitId} ${item.id}: sentence_builder needs >=3 tiles`);
      } else {
        const joinedTiles = [...item.tiles].sort().join('|');
        const joinedAnswer = item.correctAnswer.split(' ').sort().join('|');
        if (joinedTiles !== joinedAnswer) {
          errors.push(
            `${unitId} ${item.id}: tiles (${item.tiles.join(' ')}) do not match answer (${item.correctAnswer})`
          );
        }
      }
    } else {
      if (!Array.isArray(item.options) || !item.options.includes(item.correctAnswer)) {
        errors.push(
          `${unitId} ${item.id}: correctAnswer "${item.correctAnswer}" not in options`
        );
      }
    }
  }
};

const levelSpecs = [
  { key: 'a1', label: 'A1', minWords: 640, minUnits: 25 },
  { key: 'a2', label: 'A2', minWords: 640, minUnits: 25 },
  { key: 'b1', label: 'B1', minWords: 1090, minUnits: 25 },
];

let totalWords = 0;
let totalUnits = 0;
let totalHoeren = 0;
let totalLesen = 0;
let totalCards = 0;
let totalSchreiben = 0;

for (const spec of levelSpecs) {
  const vocab = readJson(`public/content/${spec.key}/vocab_${spec.key}.json`);
  const units = readJson(`public/content/${spec.key}/units_${spec.key}.json`);
  const skills = readJson(`public/content/skills/skills_${spec.key}.json`);

  totalWords += vocab.length;
  totalUnits += units.length;

  if (vocab.length < spec.minWords) {
    errors.push(`${spec.label}: expected >=${spec.minWords} words, got ${vocab.length}`);
  }
  if (units.length < spec.minUnits) {
    errors.push(`${spec.label}: expected >=${spec.minUnits} units, got ${units.length}`);
  }

  for (const w of vocab) {
    if (!w || !w.id || !w.word || !w.meaningBn || !w.meaningEn) {
      errors.push(`Invalid word record in ${spec.label}: ${JSON.stringify(w)}`);
      continue;
    }
    if (w.partOfSpeech === 'noun' && !['der', 'die', 'das'].includes(w.article)) {
      errors.push(`Noun missing valid article: ${w.id} (${w.word}) -> ${w.article}`);
    }
    if (!Array.isArray(w.examples) || w.examples.length !== 2) {
      errors.push(`Word ${w.id} (${w.word}) must have 2 examples`);
    } else {
      for (const ex of w.examples) {
        if (!ex.de || !ex.bn || !ex.en) {
          errors.push(`Word ${w.id} has incomplete example`);
        }
      }
    }
    if (wordMap.has(w.id)) {
      errors.push(`Duplicate word ID: ${w.id}`);
    }
    wordMap.set(w.id, w);
  }

  for (const u of units) {
    unitIds.add(u.id);
    if (!u.dialogue?.turns || u.dialogue.turns.length < 5) {
      errors.push(`${u.id} dialogue too short (${u.dialogue?.turns?.length ?? 0})`);
    }
    for (const tid of u.grammarTip?.termIds ?? []) {
      if (!termIds.has(tid)) {
        errors.push(`${u.id} references unknown grammar term: ${tid}`);
      }
    }
    for (const wid of u.wordIds) {
      if (!wordMap.has(wid)) {
        errors.push(`${u.id} references missing wordId: ${wid}`);
      }
    }
    if (u.exercises.length < 15 || u.exercises.length > 20) {
      errors.push(`${u.id} must have 15-20 exercises, got ${u.exercises.length}`);
    }
    if (u.unitTest.length < 6) {
      errors.push(`${u.id} unitTest too short: ${u.unitTest.length}`);
    }
    checkExerciseList(u.id, 'exercises', u.exercises);
    checkExerciseList(u.id, 'unitTest', u.unitTest);
  }

  if ((skills.hoeren?.length ?? 0) < 4) errors.push(`skills_${spec.key}.hoeren needs >=4 tasks`);
  if ((skills.lesen?.length ?? 0) < 4) errors.push(`skills_${spec.key}.lesen needs >=4 tasks`);
  if ((skills.shadowing?.length ?? 0) < 6) errors.push(`skills_${spec.key}.shadowing needs >=6 items`);
  if ((skills.speakingCards?.length ?? 0) < 4) errors.push(`skills_${spec.key}.speakingCards needs >=4 cards`);
  if ((skills.schreiben?.length ?? 0) < 3) errors.push(`skills_${spec.key}.schreiben needs >=3 tasks`);

  totalHoeren += skills.hoeren?.length ?? 0;
  totalLesen += skills.lesen?.length ?? 0;
  totalCards += skills.speakingCards?.length ?? 0;
  totalSchreiben += skills.schreiben?.length ?? 0;

  for (const h of skills.hoeren ?? []) {
    if (!h.audioLines?.length || !h.questions?.length) {
      errors.push(`Hoeren ${h.id} missing lines or questions`);
    }
    for (const q of h.questions ?? []) {
      if (!q.options?.includes(q.correctAnswer)) {
        errors.push(`Hoeren ${h.id} ${q.id}: invalid correctAnswer`);
      }
    }
  }

  for (const l of skills.lesen ?? []) {
    if (!l.passageDe || !l.passageBn || !l.questions?.length) {
      errors.push(`Lesen ${l.id} missing passage or questions`);
    }
    for (const q of l.questions ?? []) {
      if (!q.options?.includes(q.correctAnswer)) {
        errors.push(`Lesen ${l.id} ${q.id}: invalid correctAnswer`);
      }
    }
  }

  for (const sc of skills.schreiben ?? []) {
    if (!sc.leitpunkte?.length || !sc.modelLetterDe || !sc.templateDe) {
      errors.push(`Schreiben ${sc.id} missing leitpunkte, templateDe, or modelLetterDe`);
    }
  }
}

// Validate mock_exams.json
const mockExams = readJson('public/content/exams/mock_exams.json');
if ((mockExams.guides?.length ?? 0) !== 3) {
  errors.push(`Expected 3 exam guides (A1/A2/B1), got ${mockExams.guides?.length ?? 0}`);
}
if ((mockExams.exams?.length ?? 0) !== 3) {
  errors.push(`Expected 3 mock exams (A1/A2/B1), got ${mockExams.exams?.length ?? 0}`);
}
for (const exam of mockExams.exams ?? []) {
  for (const q of [
    ...(exam.hoeren ?? []).flatMap((h) => h.questions ?? []),
    ...(exam.lesen ?? []).flatMap((l) => l.questions ?? []),
  ]) {
    if (!q.options?.includes(q.correctAnswer)) {
      errors.push(`MockExam ${exam.id} ${q.id}: correctAnswer missing in options`);
    }
    if (!unitIds.has(q.recommendedUnitId)) {
      errors.push(`MockExam ${exam.id} ${q.id}: unknown unit ${q.recommendedUnitId}`);
    }
  }
  if (!unitIds.has(exam.schreiben?.recommendedUnitId)) {
    errors.push(`MockExam ${exam.id} schreiben: unknown unit ${exam.schreiben?.recommendedUnitId}`);
  }
  for (const sp of exam.sprechen ?? []) {
    if (!unitIds.has(sp.recommendedUnitId)) {
      errors.push(`MockExam ${exam.id} ${sp.id}: unknown unit ${sp.recommendedUnitId}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Content validation failed:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(
  `Content validated OK: ${totalWords} words across ${totalUnits} units (A1+A2+B1), ${glossary.length} grammar terms, ${placement.length} placement questions, ${totalHoeren} Hören, ${totalLesen} Lesen, ${totalCards} Speaking Cards, ${totalSchreiben} Schreiben tasks, ${mockExams.exams.length} mock exams.`
);
