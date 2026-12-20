import { useMemo, useState } from 'react';
import { AlertCircle, Book, CheckCircle2, RotateCcw, Search } from 'lucide-react';
import type { Article, CEFRLevel, VocabWord } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { getDueCards, nextIntervalLabel, type ReviewQuality } from '../engine/sm2';
import { ArticleLab } from '../components/ArticleLab';
import { ArticleTrickLine } from '../components/ArticleTrickLine';
import { ArticleBadge } from '../components/ArticleBadge';
import { AudioButton } from '../components/AudioButton';
import { WordQuiz } from '../components/WordQuiz';
import { DailySession } from '../components/DailySession';
import type { QuizQuestion } from '../engine/quizGen';
import { t } from '../i18n/labels';
import { categoryLabel } from '../engine/feedback';
import type { MistakeCategory } from '../types/learning';

interface ReviewScreenProps {
  settings: UserSettings;
  progress: UserProgressState;
  vocab: VocabWord[];
  initialTab?: 'srs' | 'mistakes' | 'wordlist' | 'quiz' | 'session' | 'artikel';
  initialCategory?: MistakeCategory | 'all';
  onSessionAnswer: (q: QuizQuestion, correct: boolean) => void;
  onSessionComplete: (score: number, total: number) => void;
  onQuizAnswer: (wordId: string, correct: boolean) => void;
  onReviewCard: (wordId: string, quality: ReviewQuality) => void;
  onResolveMistake: (mistakeId: string) => void;
  onArticleAnswer?: (wordId: string, correct: boolean) => void;
}

export function ReviewScreen({
  settings,
  progress,
  vocab,
  initialTab = 'srs',
  initialCategory = 'all',
  onReviewCard,
  onResolveMistake,
  onQuizAnswer,
  onSessionAnswer,
  onSessionComplete,
  onArticleAnswer,
}: ReviewScreenProps) {
  const lang = settings.language;
  const [tab, setTab] = useState<'srs' | 'mistakes' | 'wordlist' | 'quiz' | 'session' | 'artikel'>(initialTab);
  const [revealed, setRevealed] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  // Wordlist filters
  const [query, setQuery] = useState('');
  const [articleFilter, setArticleFilter] = useState<'all' | Article>('all');
  const [levelFilter, setLevelFilter] = useState<'ALL' | CEFRLevel>('ALL');

  const wordById = useMemo(() => {
    const map = new Map<string, VocabWord>();
    vocab.forEach((w) => map.set(w.id, w));
    return map;
  }, [vocab]);

  const dueCards = useMemo(() => getDueCards(progress.srsCards, nowTs, 30), [nowTs, progress.srsCards]);
  const activeCard = dueCards[0];
  const activeWord = activeCard ? wordById.get(activeCard.wordId) : undefined;

  const [catFilter, setCatFilter] = useState<MistakeCategory | 'all'>(initialCategory);
  const allOpenMistakes = useMemo(
    () =>
      Object.values(progress.mistakes)
        .filter((m) => !m.resolved)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [progress.mistakes]
  );
  // Mistakes whose kind could not be proven are grouped as "other" instead of guessed.
  const catOf = (m: { category?: MistakeCategory }): MistakeCategory => m.category ?? 'other';
  const catCounts = useMemo(() => {
    const out: Partial<Record<MistakeCategory, number>> = {};
    for (const m of allOpenMistakes) out[catOf(m)] = (out[catOf(m)] ?? 0) + 1;
    return out;
  }, [allOpenMistakes]);
  const openMistakes = useMemo(
    () => (catFilter === 'all' ? allOpenMistakes : allOpenMistakes.filter((m) => catOf(m) === catFilter)),
    [allOpenMistakes, catFilter]
  );

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vocab
      .filter((w) => {
        if (levelFilter !== 'ALL' && w.level !== levelFilter) return false;
        if (articleFilter !== 'all' && w.article !== articleFilter) return false;
        if (!q) return true;
        return (
          w.word.toLowerCase().includes(q) ||
          w.meaningBn.toLowerCase().includes(q) ||
          w.meaningEn.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [articleFilter, levelFilter, query, vocab]);

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{t(lang, 'রিভিশন ও শব্দভান্ডার', 'Review & Vocabulary')}</h2>
        <div className="row-wrap">
          <button
            type="button"
            className={`pill-btn ${tab === 'srs' ? 'active' : ''}`}
            onClick={() => setTab('srs')}
          >
            <RotateCcw size={15} />
            {t(lang, 'কার্ডস', 'SM-2')} ({dueCards.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'session' ? 'active' : ''}`}
            onClick={() => setTab('session')}
          >
            {t(lang, 'আজকের সেশন', 'Session')}
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'quiz' ? 'active' : ''}`}
            onClick={() => setTab('quiz')}
          >
            {t(lang, 'কুইজ', 'Quiz')}
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'artikel' ? 'active' : ''}`}
            onClick={() => setTab('artikel')}
          >
            {t(lang, 'আর্টিকেল', 'Articles')}
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'mistakes' ? 'active' : ''}`}
            onClick={() => setTab('mistakes')}
          >
            <AlertCircle size={15} />
            {t(lang, 'ভুলের ঝুড়ি', 'Mistakes')} ({openMistakes.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'wordlist' ? 'active' : ''}`}
            onClick={() => setTab('wordlist')}
          >
            <Book size={15} />
            {t(lang, `শব্দতালিকা (${vocab.length})`, `Wordlist (${vocab.length})`)}
          </button>
        </div>
      </div>

      {tab === 'session' && (
        <DailySession
          settings={settings}
          progress={progress}
          vocab={vocab}
          onAnswer={onSessionAnswer}
          onComplete={onSessionComplete}
        />
      )}

      {tab === 'artikel' && (
        <ArticleLab lang={lang} vocab={vocab} events={progress.events} onAnswer={(id, ok) => onArticleAnswer?.(id, ok)} />
      )}

      {tab === 'quiz' && (
        <WordQuiz settings={settings} progress={progress} vocab={vocab} onAnswer={onQuizAnswer} />
      )}

      {/* TAB 1: SM-2 */}
      {tab === 'srs' && (
        <div className="card stack-md">
          {Object.keys(progress.srsCards).length === 0 ? (
            <div className="stack-sm">
              <strong>
                {t(
                  lang,
                  'আপনার রিভিশন কার্ড এখনো তৈরি হয়নি!',
                  'Your spaced-repetition deck is empty so far!'
                )}
              </strong>
              <p className="muted" style={{ margin: 0 }}>
                {t(
                  lang,
                  'যেকোনো একটি ইউনিটের "১. শব্দ" ধাপ শেষ করলেই সেই ইউনিটের শব্দগুলো স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।',
                  'Complete step "1. Words" in any unit and its vocabulary is automatically added to your SM-2 queue.'
                )}
              </p>
            </div>
          ) : !activeWord || !activeCard ? (
            <div className="stack-sm" style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <CheckCircle2 size={36} color="var(--success)" style={{ margin: '0 auto' }} />
              <h3 style={{ margin: 0 }}>
                {t(lang, 'আজকের সব কার্ড রিভিশন শেষ!', 'All due flashcards reviewed!')}
              </h3>
              <p className="muted" style={{ margin: 0 }}>
                {t(
                  lang,
                  `মোট ${Object.keys(progress.srsCards).length}টি শব্দ আপনার স্মৃতি-চক্রে (SM-2) সংরক্ষিত আছে।`,
                  `${Object.keys(progress.srsCards).length} words are scheduled in your SM-2 memory deck.`
                )}
              </p>
            </div>
          ) : (
            <div className="stack-md">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="muted" style={{ fontWeight: 600 }}>
                  {t(lang, 'বাকি কার্ড:', 'Due remaining:')} {dueCards.length}
                </span>
                <ArticleBadge article={activeWord.article} partOfSpeech={activeWord.partOfSpeech} />
              </div>

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.75rem' }}>
                    {activeWord.article ? `${activeWord.article} ` : ''}
                    {activeWord.word}
                  </h2>
                  {activeWord.plural && (
                    <div className="muted" style={{ fontSize: '0.9rem' }}>
                      {t(lang, 'বহুবচন:', 'Plural:')} {activeWord.plural}
                    </div>
                  )}
                </div>
                <AudioButton
                  text={activeWord.article ? `${activeWord.article} ${activeWord.word}` : activeWord.word}
                  lang={lang}
                />
              </div>

              {!revealed ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setRevealed(true)}
                >
                  {t(lang, 'অর্থ ও উদাহরণ দেখুন', 'Show Meaning & Examples')}
                </button>
              ) : (
                <div className="stack-md">
                  <div
                    className="dialogue-bubble"
                    style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary)' }}
                  >
                    <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{activeWord.meaningBn}</div>
                    <div className="muted">{activeWord.meaningEn}</div>
                  </div>
                  <div className="dialogue-bubble stack-sm">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <strong>{activeWord.examples[0].de}</strong>
                      <AudioButton text={activeWord.examples[0].de} lang={lang} compact />
                    </div>
                    <div className="muted">
                      {t(lang, activeWord.examples[0].bn, activeWord.examples[0].en)}
                    </div>
                  </div>
                  <ArticleTrickLine word={activeWord} vocab={vocab} lang={lang} />
                  <div className="stack-sm">
                    <div className="muted" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                      {t(lang, 'কেমন মনে ছিল?', 'How well did you recall it?')}
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, 1fr)',
                        gap: '0.5rem',
                      }}
                    >
                      {(
                        [
                          ['again', t(lang, 'আবার', 'Again'), 'var(--danger)'],
                          ['hard', t(lang, 'কঠিন', 'Hard'), 'var(--accent)'],
                          ['good', t(lang, 'ভালো', 'Good'), 'var(--primary)'],
                          ['easy', t(lang, 'সহজ', 'Easy'), 'var(--success)'],
                        ] as Array<[ReviewQuality, string, string]>
                      ).map(([q, label, color]) => (
                        <button
                          key={q}
                          type="button"
                          className="btn-secondary"
                          style={{ borderColor: color, color, padding: '0.6rem 0.4rem' }}
                          onClick={() => {
                            onReviewCard(activeCard.wordId, q);
                            setNowTs(Date.now());
                            setRevealed(false);
                          }}
                        >
                          <span style={{ display: 'block', fontWeight: 700 }}>{label}</span>
                          <span style={{ display: 'block', fontSize: '0.72rem', opacity: 0.85 }}>
                            {nextIntervalLabel(activeCard, q, lang)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MISTAKES DECK */}
      {tab === 'mistakes' && (
        <div className="stack-sm">
          {allOpenMistakes.length > 0 && (
            <div className="row-wrap" role="group" aria-label={t(lang, 'ভুলের ধরন', 'Mistake type')}>
              <button
                type="button"
                className={`pill-btn ${catFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCatFilter('all')}
              >
                {t(lang, 'সব', 'All')} ({allOpenMistakes.length})
              </button>
              {(Object.keys(catCounts) as MistakeCategory[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`pill-btn ${catFilter === c ? 'active' : ''}`}
                  onClick={() => setCatFilter(c)}
                >
                  {t(lang, categoryLabel(c).bn, categoryLabel(c).en)} ({catCounts[c]})
                </button>
              ))}
            </div>
          )}
          {openMistakes.length === 0 ? (
            <div className="card">
              <strong>{t(lang, 'কোনো ভুল জমা নেই!', 'Your Mistakes deck is empty!')}</strong>
              <p className="muted" style={{ margin: '0.35rem 0 0' }}>
                {t(
                  lang,
                  'অনুশীলন বা ইউনিট পরীক্ষায় কোনো ভুল হলে সেটি এখানে আসবে যাতে আপনি সহজে সংশোধন করতে পারেন।',
                  'Any wrong answers from drills or unit tests appear here for targeted practice.'
                )}
              </p>
            </div>
          ) : (
            openMistakes.map((m) => (
              <div key={m.id} className="card stack-sm" style={{ borderColor: 'var(--danger)' }}>
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span className="article-badge article-die">
                    {t(lang, `ভুল হয়েছে ${m.wrongCount} বার`, `Missed ${m.wrongCount}x`)}
                  </span>
                  {m.promptDe && <AudioButton text={m.promptDe} lang={lang} compact />}
                </div>
                <div style={{ fontWeight: 700 }}>{t(lang, m.promptBn, m.promptEn)}</div>
                {m.promptDe && <div className="dialogue-bubble">{m.promptDe}</div>}
                <div style={{ fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--danger)' }}>
                    {t(lang, 'আপনার উত্তর:', 'Your answer:')} {m.userAnswer}
                  </span>
                  <br />
                  <span style={{ color: 'var(--success)', fontWeight: 700 }}>
                    {t(lang, 'সঠিক উত্তর:', 'Correct answer:')} {m.correctAnswer}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.88rem' }}>
                  {t(lang, m.explanationBn, m.explanationEn)}
                </div>
                <div>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                    onClick={() => onResolveMistake(m.id)}
                  >
                    <CheckCircle2 size={15} />
                    {t(lang, 'এখন বুঝেছি — তালিকা থেকে সরান', 'Got it — Mark mastered')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: SEARCHABLE WORDLIST */}
      {tab === 'wordlist' && (
        <div className="stack-md">
          <div className="card stack-sm">
            <div className="row-wrap">
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <Search
                  size={16}
                  style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    lang,
                    'জার্মান, বাংলা বা ইংরেজিতে শব্দ খুঁজুন...',
                    'Search German, Bengali, or English...'
                  )}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem 0.55rem 2.2rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-alt)',
                    color: 'var(--text)',
                  }}
                />
              </div>
              <div className="row-wrap">
                {(['ALL', 'A1', 'A2', 'B1'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`pill-btn ${levelFilter === lvl ? 'active' : ''}`}
                    onClick={() => setLevelFilter(lvl)}
                  >
                    {lvl === 'ALL' ? t(lang, 'সব স্তর', 'All') : lvl}
                  </button>
                ))}
                {(['all', 'der', 'die', 'das'] as const).map((art) => (
                  <button
                    key={art}
                    type="button"
                    className={`pill-btn ${articleFilter === art ? 'active' : ''}`}
                    onClick={() => setArticleFilter(art)}
                  >
                    {art === 'all' ? t(lang, 'সব আর্টিকেল', 'All Articles') : art}
                  </button>
                ))}
              </div>
            </div>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              {t(
                lang,
                `মোট ${vocab.length}টি A1–B1 শব্দ থেকে ${filteredWords.length}টি দেখানো হচ্ছে (সর্বোচ্চ ৮০টি)।`,
                `Showing ${filteredWords.length} of ${vocab.length} A1–B1 words (max 80 per view).`
              )}
            </div>
          </div>

          <div className="grid-2">
            {filteredWords.map((w) => (
              <div key={w.id} className="card stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div className="row-wrap">
                    <ArticleBadge article={w.article} partOfSpeech={w.partOfSpeech} />
                    <strong style={{ fontSize: '1.08rem' }}>{w.word}</strong>
                  </div>
                  <AudioButton
                    text={w.article ? `${w.article} ${w.word}` : w.word}
                    lang={lang}
                    compact
                    showSlowOption={false}
                  />
                </div>
                <div>
                  <strong>{w.meaningBn}</strong>{' '}
                  <span className="muted" style={{ fontSize: '0.88rem' }}>
                    ({w.meaningEn})
                  </span>
                </div>
                {w.plural && (
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    Pl: {w.plural}
                  </div>
                )}
                <ArticleTrickLine word={w} vocab={vocab} lang={lang} />
                <div className="dialogue-bubble" style={{ fontSize: '0.86rem' }}>
                  <div>{w.examples[0].de}</div>
                  <div className="muted">{t(lang, w.examples[0].bn, w.examples[0].en)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
