import fs from 'node:fs';
import path from 'node:path';
import { B1_BATCH_1_UNITS, B1_BATCH_1_WORDS } from './b1/batch1.mjs';
import { B1_BATCH_2_UNITS, B1_BATCH_2_WORDS } from './b1/batch2.mjs';
import { B1_BATCH_3_UNITS, B1_BATCH_3_WORDS } from './b1/batch3.mjs';
import { B1_BATCH_4_UNITS, B1_BATCH_4_WORDS } from './b1/batch4.mjs';
import { B1_BATCH_5_UNITS, B1_BATCH_5_WORDS } from './b1/batch5.mjs';

const allWords = [
  ...B1_BATCH_1_WORDS,
  ...B1_BATCH_2_WORDS,
  ...B1_BATCH_3_WORDS,
  ...B1_BATCH_4_WORDS,
  ...B1_BATCH_5_WORDS,
];

const allUnits = [
  ...B1_BATCH_1_UNITS,
  ...B1_BATCH_2_UNITS,
  ...B1_BATCH_3_UNITS,
  ...B1_BATCH_4_UNITS,
  ...B1_BATCH_5_UNITS,
];

const outDir = path.resolve(process.cwd(), 'public/content/b1');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'vocab_b1.json'), JSON.stringify(allWords, null, 2), 'utf8');
fs.writeFileSync(path.join(outDir, 'units_b1.json'), JSON.stringify(allUnits, null, 2), 'utf8');

console.log(`Generated ${allWords.length} B1 words across ${allUnits.length} units.`);
