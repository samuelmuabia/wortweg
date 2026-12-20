import { useMemo, useState } from 'react';
import type { AppLanguage, VocabWord } from '../types/content';
import type { LearningEvent } from '../types/learning';
import { ARTICLE_RULES, articleTrick, buildArticleDrill, ruleStats, type ArticleDrillItem, type RuleStrength } from '../engine/articleRules';
import { ArticleBadge } from './ArticleBadge';
import { AudioButton } from './AudioButton';
import { ArticleTrickLine } from './ArticleTrickLine';
import { t } from '../i18n/labels';

interface Props {
  lang: AppLanguage;
  vocab: VocabWord[];
  events: LearningEvent[] | undefined;
  onAnswer: (wordId: string, correct: boolean) => void;
}

const STRENGTH: Record<RuleStrength, { bn: string; en: string }> = {
  strong: { bn: 'প্রায় সবসময় ঠিক', en: 'Almost always right' },
  likely: { bn: 'সাধারণত ঠিক', en: 'Usually right' },
  weak: { bn: 'শুধু ইঙ্গিত', en: 'Only a hint' },
};

type Gender = 'der' | 'die' | 'das';
const ARTICLES: Gender[] = ['der', 'die', 'das'];

export function ArticleLab({ lang, vocab, events, onAnswer }: Props) {
  const [view, setView] = useState<'rules' | 'drill'>('rules');
  const [filter, setFilter] = useState<'all' | Gender>('all');
  const [items, setItems] = useState<ArticleDrillItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<Gender | null>(null);
  const [score, setScore] = useState(0);
  const [missedRules, setMissedRules] = useState<Record<string, number>>({});

  const stats = useMemo(() => new Map(ARTICLE_RULES.map((r) => [r.id, ruleStats(r, vocab)])), [vocab]);

  const startDrill = () => {
    const articled = new Set(vocab.filter((v) => v.article).map((v) => v.id));
    const missedIds = new Set(
      (events ?? []).filter((e) => e.skill === 'vocab' && e.correct === false && e.itemId && articled.has(e.itemId)).map((e) => e.itemId as string)
    );
    setItems(buildArticleDrill({ vocab, levels: ['A1', 'A2', 'B1'], count: 10, missedIds }));
    setIdx(0);
    setPicked(null);
    setScore(0);
    setMissedRules({});
    setView('drill');
  };

  const item = items[idx];
  const finished = view === 'drill' && items.length > 0 && idx >= items.length;

  const choose = (a: Gender) => {
    if (!item || picked) return;
    setPicked(a);
    const ok = a === item.word.article;
    if (ok) setScore((s) => s + 1);
    else {
      const key = articleTrick(item.word.word, vocab, item.word.article).rule?.id ?? 'none';
      setMissedRules((m) => ({ ...m, [key]: (m[key] ?? 0) + 1 }));
    }
    onAnswer(item.word.id, ok);
  };

  const worst = Object.entries(missedRules).sort((a, b) => b[1] - a[1])[0];
  const worstRule = worst ? ARTICLE_RULES.find((r) => r.id === worst[0]) : undefined;

  return (
    <div className="stack-md">
      <div className="row-wrap">
        <button type="button" className={`pill-btn ${view === 'rules' ? 'active' : ''}`} onClick={() => setView('rules')}>
          {t(lang, '📘 নিয়ম ও ট্রিকস', '📘 Rules & tricks')}
        </button>
        <button type="button" className={`pill-btn ${view === 'drill' ? 'active' : ''}`} onClick={startDrill}>
          {t(lang, '🎯 আর্টিকেল প্র্যাকটিস', '🎯 Article drill')}
        </button>
      </div>

      {view === 'rules' && (
        <div className="stack-md">
          <div className="card stack-sm">
            <strong>{t(lang, 'মূল কৌশল', 'The big idea')}</strong>
            <span className="muted" style={{ fontSize: '0.9rem' }}>
              {t(
                lang,
                'জার্মান noun কখনো আলাদা শিখবেন না। সবসময় "der Tisch" এভাবে একসাথে শিখুন। নিচের নিয়মগুলো শুধু অনুমান সহজ করে, আর প্রতিটির পাশে দেখানো হিসাব এই অ্যাপের শব্দতালিকা থেকে সরাসরি গোনা।',
                'Never learn a German noun alone. Learn "der Tisch" as one block. The rules below only make guessing easier, and the counts beside each one are taken live from this app\'s word list.'
              )}
            </span>
            <div className="row-wrap">
              {(['all', ...ARTICLES] as const).map((a) => (
                <button key={a} type="button" className={`pill-btn ${filter === a ? 'active' : ''}`} onClick={() => setFilter(a)}>
                  {a === 'all' ? t(lang, 'সব', 'All') : a}
                </button>
              ))}
            </div>
          </div>
          {ARTICLE_RULES.filter((r) => filter === 'all' || r.article === filter).map((r) => {
            const s = stats.get(r.id)!;
            return (
              <div key={r.id} className="card stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div className="row-wrap">
                    <ArticleBadge article={r.article} />
                    <strong style={{ overflowWrap: 'anywhere' }}>{t(lang, r.titleBn, r.titleEn)}</strong>
                  </div>
                  <span className={`rule-strength rs-${r.strength}`}>{t(lang, STRENGTH[r.strength].bn, STRENGTH[r.strength].en)}</span>
                </div>
                <div style={{ fontSize: '0.92rem' }}>{t(lang, r.trickBn, r.trickEn)}</div>
                <div className="row-wrap">
                  {r.examples.map((e) => (
                    <span key={e} className="pill-btn" style={{ cursor: 'default' }}>
                      {e}
                    </span>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {s.matches > 0
                    ? t(lang, `এই অ্যাপের ${s.matches}টি শব্দে মিলেছে, ${s.correct}টিতে ঠিক (${s.pct}%)।`, `Matches ${s.matches} words in this app, right for ${s.correct} (${s.pct}%).`)
                    : t(lang, 'এই তালিকায় মেলার মতো শব্দ নেই।', 'No matching words in this list.')}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'drill' && item && !finished && (
        <div className="card stack-sm">
          <span className="muted">
            {idx + 1}/{items.length}
          </span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(idx / items.length) * 100}%` }} />
          </div>
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>{item.word.word}</h2>
            <AudioButton text={picked ? `${item.word.article} ${item.word.word}` : item.word.word} lang={lang} compact />
          </div>
          <div className="muted">
            {item.word.meaningBn} ({item.word.meaningEn})
          </div>
          <div className="article-choices">
            {ARTICLES.map((a) => {
              const state = picked ? (a === item.word.article ? 'correct' : a === picked ? 'wrong' : '') : '';
              return (
                <button key={a} type="button" className={`option-btn article-choice ${state}`} disabled={!!picked} onClick={() => choose(a)}>
                  {a}
                </button>
              );
            })}
          </div>
          {picked && (
            <div className="stack-sm">
              <div className={picked === item.word.article ? 'fb-ok-text' : 'fb-miss-text'} style={{ fontWeight: 700 }}>
                {picked === item.word.article
                  ? t(lang, 'ঠিক!', 'Correct!')
                  : t(lang, `না, সঠিক: ${item.word.article} ${item.word.word}`, `Not quite: ${item.word.article} ${item.word.word}`)}
              </div>
              <ArticleTrickLine word={item.word} vocab={vocab} lang={lang} />
              <div className="dialogue-bubble" style={{ fontSize: '0.9rem' }}>
                <div>{item.word.examples[0].de}</div>
                <div className="muted">{t(lang, item.word.examples[0].bn, item.word.examples[0].en)}</div>
              </div>
              <button type="button" className="btn-primary" onClick={() => { setPicked(null); setIdx((i) => i + 1); }}>
                {idx + 1 === items.length ? t(lang, 'ফলাফল', 'See result') : t(lang, 'পরের শব্দ', 'Next word')}
              </button>
            </div>
          )}
        </div>
      )}

      {finished && (
        <div className="card stack-sm" style={{ textAlign: 'center' }}>
          <h3 style={{ margin: 0 }}>
            {score}/{items.length}
          </h3>
          <span className="muted">
            {worstRule
              ? t(lang, `সবচেয়ে বেশি ভুল হয়েছে: ${worstRule.titleBn}`, `Most missed: ${worstRule.titleEn}`)
              : worst
                ? t(lang, 'ভুল হওয়া শব্দগুলোর কোনো নিয়ম নেই, সেগুলো পুরো মুখস্থ করতে হবে।', 'The missed words have no rule, so learn them whole.')
                : t(lang, 'দারুণ, সব ঠিক!', 'Perfect, all correct!')}
          </span>
          {worstRule && <ArticleRuleHint rule={worstRule} lang={lang} />}
          <button type="button" className="btn-primary" onClick={startDrill}>
            {t(lang, 'আবার প্র্যাকটিস', 'Practise again')}
          </button>
        </div>
      )}
    </div>
  );
}

function ArticleRuleHint({ rule, lang }: { rule: (typeof ARTICLE_RULES)[number]; lang: AppLanguage }) {
  return <div className="dialogue-bubble" style={{ textAlign: 'left', fontSize: '0.9rem' }}>{t(lang, rule.trickBn, rule.trickEn)}</div>;
}
