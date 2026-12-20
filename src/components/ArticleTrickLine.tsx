import { useMemo } from 'react';
import type { AppLanguage, VocabWord } from '../types/content';
import { articleTrick } from '../engine/articleRules';
import { t } from '../i18n/labels';

interface Props {
  word: VocabWord;
  vocab: VocabWord[];
  lang: AppLanguage;
}

/** One-line memory aid under a noun: the rule that gives its article, its compound head, or an honest "no rule". */
export function ArticleTrickLine({ word, vocab, lang }: Props) {
  const trick = useMemo(() => articleTrick(word.word, vocab, word.article), [word, vocab]);
  if (word.article !== 'der' && word.article !== 'die' && word.article !== 'das') return null;
  let text: string;
  if (trick.kind === 'rule' && trick.rule && trick.rule.article === word.article) {
    const r = trick.rule;
    text = t(lang, `${r.titleBn} → ${r.article}। ${r.trickBn}`, `${r.titleEn} → ${r.article}. ${r.trickEn}`);
  } else if (trick.kind === 'compound' && trick.head && trick.head.article === word.article) {
    text = t(
      lang,
      `যুক্ত শব্দে শেষ অংশই আর্টিকেল ঠিক করে: ${trick.head.word} = ${trick.head.article}, তাই ${word.article} ${word.word}।`,
      `In a compound the last part decides: ${trick.head.word} = ${trick.head.article}, so ${word.article} ${word.word}.`
    );
  } else {
    text = t(
      lang,
      `এই শব্দের কোনো নির্ভরযোগ্য নিয়ম নেই। "${word.article} ${word.word}" পুরো একসাথে মুখস্থ করুন এবং বাক্যে বলুন।`,
      `No reliable rule for this one. Learn "${word.article} ${word.word}" as one block and say it in a sentence.`
    );
  }
  return (
    <div className={`trick-line trick-${word.article}`}>
      <strong>💡 {t(lang, 'আর্টিকেল ট্রিক', 'Article trick')}</strong>
      <span>{text}</span>
    </div>
  );
}
