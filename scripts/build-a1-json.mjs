import fs from 'node:fs';
import path from 'node:path';
import { BATCH_1_UNITS, BATCH_1_WORDS } from './a1/batch1.mjs';
import { BATCH_2_UNITS, BATCH_2_WORDS } from './a1/batch2.mjs';
import { BATCH_3_UNITS, BATCH_3_WORDS } from './a1/batch3.mjs';
import { BATCH_4_UNITS, BATCH_4_WORDS } from './a1/batch4.mjs';
import { BATCH_5_UNITS, BATCH_5_WORDS } from './a1/batch5.mjs';

const allWords = [
  ...BATCH_1_WORDS,
  ...BATCH_2_WORDS,
  ...BATCH_3_WORDS,
  ...BATCH_4_WORDS,
  ...BATCH_5_WORDS,
];

const allUnits = [
  ...BATCH_1_UNITS,
  ...BATCH_2_UNITS,
  ...BATCH_3_UNITS,
  ...BATCH_4_UNITS,
  ...BATCH_5_UNITS,
];

const outDir = path.resolve(process.cwd(), 'public/content/a1');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'vocab_a1.json'), JSON.stringify(allWords, null, 2), 'utf8');
fs.writeFileSync(path.join(outDir, 'units_a1.json'), JSON.stringify(allUnits, null, 2), 'utf8');

console.log(`Generated ${allWords.length} A1 words across ${allUnits.length} units.`);
