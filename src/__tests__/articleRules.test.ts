import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARTICLE_RULES, articleTrick, buildArticleDrill, findCompoundHead, matchRules, ruleStats } from '../engine/articleRules';
import type { VocabWord } from '../types/content';

const vocab: VocabWord[] = ['a1', 'a2', 'b1'].flatMap(
  (l) => JSON.parse(readFileSync(`public/content/${l}/vocab_${l}.json`, 'utf8')) as VocabWord[]
);
const nouns = vocab.filter((v) => ['der', 'die', 'das'].includes(v.article as string));

describe('article rules vs the real word list', () => {
  it('strong rules are right on (nearly) every word in the app', () => {
    for (const rule of ARTICLE_RULES.filter((r) => r.strength === 'strong')) {
      const s = ruleStats(rule, vocab);
      if (s.matches > 0) expect(s.pct, `${rule.id} ${s.correct}/${s.matches}`).toBeGreaterThanOrEqual(95);
    }
  });
  it('likely rules beat chance clearly, weak rules are not claimed as strong', () => {
    for (const rule of ARTICLE_RULES.filter((r) => r.strength === 'likely')) {
      const s = ruleStats(rule, vocab);
      if (s.matches >= 5) expect(s.pct, `${rule.id} ${s.correct}/${s.matches}`).toBeGreaterThanOrEqual(75);
    }
  });
  it('every listed word that exists in the app has the rule\'s article', () => {
    for (const rule of ARTICLE_RULES.filter((r) => r.words)) {
      for (const w of rule.words!) {
        const hit = nouns.filter((v) => v.word.toLowerCase() === w);
        for (const v of hit) expect(v.article, `${rule.id}: ${v.word}`).toBe(rule.article);
      }
    }
  });
  it('compound heads give the right article on the data', () => {
    let ok = 0, total = 0;
    for (const v of nouns) {
      const head = findCompoundHead(v.word, vocab);
      if (!head) continue;
      total += 1;
      if (head.article === v.article) ok += 1;
    }
    expect(total).toBeGreaterThan(20);
    expect(ok / total).toBeGreaterThan(0.85);
  });
});

describe('matching', () => {
  it('matches endings, skips exceptions, and prefers strong rules', () => {
    expect(matchRules('Zeitung')[0].article).toBe('die');
    expect(matchRules('Kuchen').some((r) => r.id === 'das-diminutive')).toBe(false);
    expect(matchRules('Mädchen')[0].id).toBe('das-diminutive');
    expect(matchRules('Montag')[0].article).toBe('der');
    expect(matchRules('Tisch')).toEqual([]);
  });
  it('explains a rule-less word honestly', () => {
    const t = articleTrick('Tisch', vocab, 'der');
    expect(t.kind === 'none' || t.kind === 'compound').toBe(true);
  });
  it('builds a drill of unique articled nouns and favours missed words', () => {
    const missed = new Set([nouns[3].id]);
    const d = buildArticleDrill({ vocab, levels: ['A1', 'A2', 'B1'], count: 10, missedIds: missed, rand: () => 0.5 });
    expect(d).toHaveLength(10);
    expect(new Set(d.map((x) => x.word.id)).size).toBe(10);
    expect(d.some((x) => x.word.id === nouns[3].id)).toBe(true);
  });
});
