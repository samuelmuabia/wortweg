// Shared builder for A1, A2, and B1 units & vocabulary records.

export function makeLevelWord(
  level,
  unitId,
  index,
  word,
  article,
  plural,
  partOfSpeech,
  meaningBn,
  meaningEn,
  ex1,
  ex2
) {
  return {
    id: `${unitId}-w${String(index).padStart(2, '0')}`,
    level,
    unitId,
    word,
    article,
    plural,
    partOfSpeech: partOfSpeech === 'adj' ? 'adjective' : partOfSpeech,
    meaningBn,
    meaningEn,
    examples: [
      { de: ex1[0], bn: ex1[1], en: ex1[2] },
      { de: ex2[0], bn: ex2[1], en: ex2[2] },
    ],
  };
}

function rotatePick(pool, startIdx, count) {
  const res = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    res.push(pool[(startIdx + i) % pool.length]);
  }
  return res;
}

function uniqueStrings(arr) {
  return [...new Set(arr)];
}

export function buildLevelUnit({
  level,
  unitNumber,
  topicTag,
  titleDe,
  titleBn,
  titleEn,
  subtitleBn,
  subtitleEn,
  grammarFocus,
  words,
  dialogue,
  grammarTip,
  customExercises,
  customTest,
}) {
  const prefix = level.toLowerCase();
  const unitId = `${prefix}-u${String(unitNumber).padStart(2, '0')}`;
  const nouns = words.filter((w) => w.partOfSpeech === 'noun' && w.article);
  const allMeaningsBn = words.map((w) => w.meaningBn);

  const generatedExercises = [];

  for (let i = 0; i < 3; i++) {
    if (i < nouns.length) {
      const noun = nouns[(i * 3) % nouns.length];
      generatedExercises.push({
        id: `${unitId}-ex-art-${i + 1}`,
        type: 'article_tap',
        promptBn: `"${noun.word}" (${noun.meaningBn}) শব্দের সঠিক আর্টিকেল কোনটি?`,
        promptEn: `Which article belongs to "${noun.word}" (${noun.meaningEn})?`,
        promptDe: `___ ${noun.word}`,
        audioText: `${noun.article} ${noun.word}`,
        targetWordId: noun.id,
        options: ['der', 'die', 'das'],
        correctAnswer: noun.article,
        explanationBn: `সঠিক আর্টিকেল হলো "${noun.article} ${noun.word}" (${noun.meaningBn})।`,
        explanationEn: `The correct article is "${noun.article} ${noun.word}" (${noun.meaningEn}).`,
      });
    } else {
      const w = words[(i * 4 + 2) % words.length];
      const distractors = rotatePick(
        allMeaningsBn.filter((m) => m !== w.meaningBn),
        i * 4,
        3
      );
      const opts = uniqueStrings([w.meaningBn, ...distractors]);
      generatedExercises.push({
        id: `${unitId}-ex-mc-fb-${i + 1}`,
        type: 'multiple_choice',
        promptBn: `"${w.word}" শব্দের বাংলা অর্থ কোনটি?`,
        promptEn: `What does "${w.word}" mean in Bengali?`,
        promptDe: w.word,
        audioText: w.word,
        targetWordId: w.id,
        options: opts,
        correctAnswer: w.meaningBn,
        explanationBn: `"${w.word}" অর্থ "${w.meaningBn}" (${w.meaningEn})।`,
        explanationEn: `"${w.word}" means "${w.meaningEn}".`,
      });
    }
  }

  for (let i = 0; i < 3 && i < words.length; i++) {
    const w = words[(i * 7 + 1) % words.length];
    const distractors = rotatePick(
      allMeaningsBn.filter((m) => m !== w.meaningBn),
      i * 3 + 1,
      3
    );
    const options = uniqueStrings([w.meaningBn, ...distractors]);
    const shift = (unitNumber + i) % options.length;
    const rotated = [...options.slice(shift), ...options.slice(0, shift)];
    const spoken = w.article ? `${w.article} ${w.word}` : w.word;
    generatedExercises.push({
      id: `${unitId}-ex-aud-${i + 1}`,
      type: 'audio_match',
      promptBn: 'জার্মান অডিওটি শুনুন এবং সঠিক বাংলা অর্থটি বেছে নিন:',
      promptEn: 'Listen to the German audio and pick the right meaning:',
      promptDe: spoken,
      audioText: spoken,
      targetWordId: w.id,
      options: rotated,
      correctAnswer: w.meaningBn,
      explanationBn: `"${spoken}" অর্থ "${w.meaningBn}" (${w.meaningEn})। উদাহরণ: ${w.examples[0].de}`,
      explanationEn: `"${spoken}" means "${w.meaningEn}". Example: ${w.examples[0].de}`,
    });
  }

  // Also add 2 meaning/example drills from unit words so customExercises only needs 8 curated grammar/dialogue items -> total 16!
  for (let i = 0; i < 2 && i < words.length; i++) {
    const w = words[(i * 11 + 3) % words.length];
    const distractors = rotatePick(
      allMeaningsBn.filter((m) => m !== w.meaningBn),
      i * 5 + 2,
      3
    );
    const opts = uniqueStrings([w.meaningBn, ...distractors]);
    const shift = (unitNumber + i + 1) % opts.length;
    generatedExercises.push({
      id: `${unitId}-ex-ctx-${i + 1}`,
      type: 'multiple_choice',
      promptBn: `বাক্যে "${w.word}" শব্দের অর্থ কী?`,
      promptEn: `What does "${w.word}" mean in this sentence?`,
      promptDe: w.examples[1].de,
      audioText: w.examples[1].de,
      targetWordId: w.id,
      options: [...opts.slice(shift), ...opts.slice(0, shift)],
      correctAnswer: w.meaningBn,
      explanationBn: `${w.examples[1].de} — ${w.examples[1].bn}`,
      explanationEn: `${w.examples[1].de} — ${w.examples[1].en}`,
    });
  }

  const withExEn = (items) =>
    items.map((item) => ({
      ...item,
      explanationEn: item.explanationEn || item.promptEn || item.explanationBn,
    }));

  const exercises = withExEn([...customExercises, ...generatedExercises]).slice(0, 16);

  const testExtras = [];
  if (nouns.length >= 2) {
    const n1 = nouns[nouns.length - 1];
    testExtras.push({
      id: `${unitId}-test-art`,
      type: 'article_tap',
      promptBn: `ইউনিট পরীক্ষা: "${n1.word}" (${n1.meaningBn}) এর আর্টিকেল কী?`,
      promptEn: `Unit Test: What is the article of "${n1.word}" (${n1.meaningEn})?`,
      promptDe: `___ ${n1.word}`,
      audioText: `${n1.article} ${n1.word}`,
      targetWordId: n1.id,
      options: ['der', 'die', 'das'],
      correctAnswer: n1.article,
      explanationBn: `সঠিক রূপ: ${n1.article} ${n1.word}।`,
      explanationEn: `Correct form: ${n1.article} ${n1.word}.`,
    });
  } else {
    const wAlt = words[0];
    const dAlt = rotatePick(
      allMeaningsBn.filter((m) => m !== wAlt.meaningBn),
      1,
      3
    );
    testExtras.push({
      id: `${unitId}-test-voc-alt`,
      type: 'multiple_choice',
      promptBn: `ইউনিট পরীক্ষা: "${wAlt.word}" শব্দের অর্থ কী?`,
      promptEn: `Unit Test: What does "${wAlt.word}" mean?`,
      promptDe: wAlt.word,
      audioText: wAlt.word,
      options: uniqueStrings([wAlt.meaningBn, ...dAlt]),
      correctAnswer: wAlt.meaningBn,
      explanationBn: `"${wAlt.word}" অর্থ "${wAlt.meaningBn}"।`,
      explanationEn: `"${wAlt.word}" means "${wAlt.meaningEn}".`,
    });
  }

  const wCheck = words[words.length - 2] || words[0];
  const wDistractors = rotatePick(
    allMeaningsBn.filter((m) => m !== wCheck.meaningBn),
    2,
    3
  );
  const wOpts = uniqueStrings([wCheck.meaningBn, ...wDistractors]);
  const wShift = unitNumber % wOpts.length;
  testExtras.push({
    id: `${unitId}-test-voc`,
    type: 'audio_match',
    promptBn: `ইউনিট পরীক্ষা: অডিও শুনে সঠিক অর্থ বেছে নিন`,
    promptEn: `Unit Test: Listen and choose the correct meaning`,
    promptDe: wCheck.article ? `${wCheck.article} ${wCheck.word}` : wCheck.word,
    audioText: wCheck.article ? `${wCheck.article} ${wCheck.word}` : wCheck.word,
    targetWordId: wCheck.id,
    options: [...wOpts.slice(wShift), ...wOpts.slice(0, wShift)],
    correctAnswer: wCheck.meaningBn,
    explanationBn: `"${wCheck.word}" অর্থ "${wCheck.meaningBn}" (${wCheck.meaningEn})।`,
    explanationEn: `"${wCheck.word}" means "${wCheck.meaningEn}".`,
  });

  const unitTest = withExEn([...customTest, ...testExtras]).slice(0, 8);

  return {
    id: unitId,
    level,
    unitNumber,
    topicTag,
    titleDe,
    titleBn,
    titleEn,
    subtitleBn,
    subtitleEn,
    grammarFocus,
    wordIds: words.map((w) => w.id),
    dialogue: {
      ...dialogue,
      contextBn: dialogue.contextBn || subtitleBn,
      contextEn: dialogue.contextEn || subtitleEn,
    },
    grammarTip: {
      ...grammarTip,
      titleDe: grammarTip.titleDe || grammarFocus,
    },
    exercises,
    unitTest,
  };
}
