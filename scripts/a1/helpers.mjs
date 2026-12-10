// Shared helper for assembling verified A1 units from handcrafted vocabulary, dialogues, grammar tips, and exercises.

export function makeWord(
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
    level: 'A1',
    unitId,
    word,
    article,
    plural,
    partOfSpeech,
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

export function buildUnit({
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
  const unitId = `a1-u${String(unitNumber).padStart(2, '0')}`;
  const nouns = words.filter((w) => w.partOfSpeech === 'noun' && w.article);
  const allMeaningsBn = words.map((w) => w.meaningBn);

  const generatedExercises = [];

  // Up to 3 Article Tap exercises from unit nouns (with meaning-match fallback if fewer nouns)
  for (let i = 0; i < 3; i++) {
    if (i < nouns.length) {
      const noun = nouns[i * 2 < nouns.length ? i * 2 : i];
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

  // 3 Audio Match exercises from unit words
  for (let i = 0; i < 3 && i < words.length; i++) {
    const w = words[(i * 5 + 1) % words.length];
    const distractors = rotatePick(
      allMeaningsBn.filter((m) => m !== w.meaningBn),
      i * 3,
      3
    );
    const options = uniqueStrings([w.meaningBn, ...distractors]);
    // Rotate options deterministically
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

  // Combine custom exercises + generated vocab/audio exercises to reach 16 exercises
  const exercises = [...customExercises, ...generatedExercises].slice(0, 16);

  // Unit test: 6 custom exam-style questions + 2 noun/vocab checks = 8 questions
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

  const unitTest = [...customTest, ...testExtras].slice(0, 8);

  return {
    id: unitId,
    level: 'A1',
    unitNumber,
    topicTag,
    titleDe,
    titleBn,
    titleEn,
    subtitleBn,
    subtitleEn,
    grammarFocus,
    wordIds: words.map((w) => w.id),
    dialogue,
    grammarTip,
    exercises,
    unitTest,
  };
}
