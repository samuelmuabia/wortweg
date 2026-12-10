import fs from 'node:fs';
import path from 'node:path';
import { A2_BATCH_1_UNITS, A2_BATCH_1_WORDS } from './a2/batch1.mjs';
import { A2_BATCH_2_UNITS, A2_BATCH_2_WORDS } from './a2/batch2.mjs';
import { A2_BATCH_3_UNITS, A2_BATCH_3_WORDS } from './a2/batch3.mjs';
import { A2_BATCH_4_UNITS, A2_BATCH_4_WORDS } from './a2/batch4.mjs';
import { A2_BATCH_5_UNITS, A2_BATCH_5_WORDS } from './a2/batch5.mjs';

const allWords = [
  ...A2_BATCH_1_WORDS,
  ...A2_BATCH_2_WORDS,
  ...A2_BATCH_3_WORDS,
  ...A2_BATCH_4_WORDS,
  ...A2_BATCH_5_WORDS,
];

const allUnits = [
  ...A2_BATCH_1_UNITS,
  ...A2_BATCH_2_UNITS,
  ...A2_BATCH_3_UNITS,
  ...A2_BATCH_4_UNITS,
  ...A2_BATCH_5_UNITS,
];

const outDir = path.resolve(process.cwd(), 'public/content/a2');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'vocab_a2.json'), JSON.stringify(allWords, null, 2), 'utf8');
fs.writeFileSync(path.join(outDir, 'units_a2.json'), JSON.stringify(allUnits, null, 2), 'utf8');

console.log(`Generated ${allWords.length} A2 words across ${allUnits.length} units.`);
