import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpenText, Layers, Puzzle } from 'lucide-react';
import type { VocabWord } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import type { ExtrasBundle, Story, VocabTheme } from '../types/extras';
import { loadExtras, lookupWord, themeWordToVocab } from '../services/extrasLoader';
import { ArticleBadge } from '../components/ArticleBadge';
import { AudioButton } from '../components/AudioButton';
import { WordQuiz } from '../components/WordQuiz';
import { speakGerman } from '../services/tts';
import { t } from '../i18n/labels';

interface ExploreScreenProps {
  settings: UserSettings;
  progress: UserProgressState;
  vocab: VocabWord[];
  onQuizAnswer: (wordId: string, correct: boolean) => void;
  onStoryComplete: (score: number, total: number) => void;
}

type SubTab = 'themes' | 'families' | 'stories';

export function ExploreScreen({ settings, progress, vocab, onQuizAnswer, onStoryComplete }: ExploreScreenProps) {
  const lang = settings.language;
  const [bundle, setBundle] = useState<ExtrasBundle | null>(null);
  const [error, setError] = useState(false);
  const [sub, setSub] = useState<SubTab>('themes');

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadExtras()
      .then((b) => alive && setBundle(b))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [attempt]);
  const load = () => {
    setError(false);
    setAttempt((n) => n + 1);
  };

  return (
    <div className="stack-md">
      <div>
        <h2 style={{ margin: 0 }}>{t(lang, 'আরও শেখা', 'Explore')}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {t(lang, 'থিম শব্দ, শব্দ-পরিবার ও সহজ গল্প। সবই অফলাইনে চলে।', 'Theme words, word families and easy stories. All work offline.')}
        </p>
      </div>
      <div className="row-wrap">
        <button type="button" className={`pill-btn ${sub === 'themes' ? 'active' : ''}`} onClick={() => setSub('themes')}>
          <Layers size={15} /> {t(lang, 'থিম শব্দ', 'Themes')}
        </button>
        <button type="button" className={`pill-btn ${sub === 'families' ? 'active' : ''}`} onClick={() => setSub('families')}>
          <Puzzle size={15} /> {t(lang, 'শব্দ-পরিবার', 'Word families')}
        </button>
        <button type="button" className={`pill-btn ${sub === 'stories' ? 'active' : ''}`} onClick={() => setSub('stories')}>
          <BookOpenText size={15} /> {t(lang, 'গল্প', 'Stories')}
        </button>
      </div>

      {error && (
        <div className="card stack-sm">
          <p style={{ color: 'var(--danger)', margin: 0 }}>{t(lang, 'লোড করা যায়নি।', 'Could not load.')}</p>
          <button type="button" className="btn-primary" onClick={load}>
            {t(lang, 'আবার চেষ্টা করুন', 'Retry')}
          </button>
        </div>
      )}
      {!bundle && !error && <p className="muted">{t(lang, 'লোড হচ্ছে...', 'Loading...')}</p>}

      {bundle && sub === 'themes' && (
        <ThemesPane bundle={bundle} settings={settings} progress={progress} onQuizAnswer={onQuizAnswer} />
      )}
      {bundle && sub === 'families' && <FamiliesPane bundle={bundle} lang={lang} />}
      {bundle && sub === 'stories' && (
        <StoriesPane bundle={bundle} settings={settings} vocab={vocab} onComplete={onStoryComplete} />
      )}
    </div>
  );
}

function ThemesPane({
  bundle,
  settings,
  progress,
  onQuizAnswer,
}: {
  bundle: ExtrasBundle;
  settings: UserSettings;
  progress: UserProgressState;
  onQuizAnswer: (wordId: string, correct: boolean) => void;
}) {
  const lang = settings.language;
  const [openId, setOpenId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState(false);
  const theme = bundle.themes.find((x) => x.id === openId) ?? null;
  const themeVocab = useMemo(
    () => (theme ? theme.words.map((w, i) => themeWordToVocab(theme, w, i)) : []),
    [theme]
  );
  const title = (th: VocabTheme) => (lang === 'bn' ? th.titleBn : th.titleEn);

  if (!theme) {
    return (
      <div className="stack-sm">
        {bundle.themes.map((th) => (
          <button
            key={th.id}
            type="button"
            className="card"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => {
              setOpenId(th.id);
              setQuiz(false);
            }}
          >
            <strong>{th.titleDe}</strong>
            <div className="muted">
              {title(th)} · {th.level} · {th.words.length} {t(lang, 'শব্দ', 'words')}
            </div>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="stack-sm">
      <button type="button" className="pill-btn" onClick={() => setOpenId(null)}>
        <ArrowLeft size={15} /> {t(lang, 'সব থিম', 'All themes')}
      </button>
      <h3 style={{ margin: 0 }}>
        {theme.titleDe} <span className="muted">({theme.level})</span>
      </h3>
      <div className="row-wrap">
        <button type="button" className={`pill-btn ${!quiz ? 'active' : ''}`} onClick={() => setQuiz(false)}>
          {t(lang, 'শব্দতালিকা', 'Word list')}
        </button>
        <button type="button" className={`pill-btn ${quiz ? 'active' : ''}`} onClick={() => setQuiz(true)}>
          {t(lang, 'এই থিমের কুইজ', 'Quiz this theme')}
        </button>
      </div>
      {quiz ? (
        <WordQuiz
          key={theme.id}
          settings={settings}
          progress={progress}
          vocab={themeVocab}
          onAnswer={onQuizAnswer}
          lockLevels
          title={theme.titleDe}
        />
      ) : (
        theme.words.map((w) => (
          <div key={w.word} className="card stack-sm">
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div className="row-wrap">
                <ArticleBadge article={w.article} partOfSpeech={w.partOfSpeech} />
                <strong>{w.word}</strong>
                {w.plural && <span className="muted">{w.plural}</span>}
              </div>
              <AudioButton text={w.article ? `${w.article} ${w.word}` : w.word} lang={lang} compact />
            </div>
            <div>{lang === 'bn' ? w.meaningBn : w.meaningEn}</div>
            <div className="dialogue-bubble">
              <div>{w.exampleDe}</div>
              <div className="muted">{lang === 'bn' ? w.exampleBn : w.exampleEn}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function FamiliesPane({ bundle, lang }: { bundle: ExtrasBundle; lang: 'bn' | 'en' }) {
  return (
    <div className="stack-md">
      <div className="stack-sm">
        <h3 style={{ margin: 0 }}>{t(lang, 'শব্দ-পরিবার (একই মূল)', 'Word families (same root)')}</h3>
        <p className="muted" style={{ margin: 0 }}>
          {t(lang, 'একটা মূল জানলে অনেক শব্দ বোঝা যায়।', 'Know one root and you can understand many words.')}
        </p>
        {bundle.families.map((f) => (
          <details key={f.id} className="card">
            <summary style={{ cursor: 'pointer' }}>
              <strong>{f.root}</strong> <span className="muted">{lang === 'bn' ? f.titleBn : f.members[0].meaningEn}</span>
            </summary>
            <div className="stack-sm" style={{ marginTop: '0.6rem' }}>
              {f.members.map((m) => (
                <div key={m.word} className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span>
                    <strong>{m.word}</strong> <span className="muted">{lang === 'bn' ? m.meaningBn : m.meaningEn}</span>
                  </span>
                  <AudioButton text={m.word} lang={lang} compact />
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>

      <div className="stack-sm">
        <h3 style={{ margin: 0 }}>{t(lang, 'যৌগিক শব্দ ভেঙে বুঝুন', 'Compound words, taken apart')}</h3>
        <p className="muted" style={{ margin: 0 }}>
          {t(
            lang,
            'আর্টিকেল সবসময় শেষ অংশের। যেমন das Haus → das Krankenhaus।',
            'The article always comes from the last part. For example das Haus → das Krankenhaus.'
          )}
        </p>
        {bundle.compounds.map((c) => (
          <div key={c.word} className="card stack-sm">
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div className="row-wrap">
                <ArticleBadge article={c.article} />
                <strong>{c.word}</strong>
              </div>
              <AudioButton text={`${c.article} ${c.word}`} lang={lang} compact />
            </div>
            <div className="row-wrap">
              {c.parts.map((p, i) => (
                <span key={p.de + i} className="muted">
                  {i > 0 && '+ '}
                  <strong>{p.de}</strong> ({lang === 'bn' ? p.bn : p.en})
                </span>
              ))}
            </div>
            <div>= {lang === 'bn' ? c.meaningBn : c.meaningEn}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StoriesPane({
  bundle,
  settings,
  vocab,
  onComplete,
}: {
  bundle: ExtrasBundle;
  settings: UserSettings;
  vocab: VocabWord[];
  onComplete: (score: number, total: number) => void;
}) {
  const lang = settings.language;
  const [storyId, setStoryId] = useState<string | null>(null);
  // XP only for the first completion of a story in this session, so retries cannot farm XP.
  const [rewarded, setRewarded] = useState<string[]>([]);
  const story = bundle.stories.find((s) => s.id === storyId) ?? null;

  if (!story) {
    return (
      <div className="stack-sm">
        {bundle.stories.map((s) => (
          <button
            key={s.id}
            type="button"
            className="card"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => setStoryId(s.id)}
          >
            <strong>{s.titleDe}</strong>
            <div className="muted">
              {lang === 'bn' ? s.titleBn : s.titleEn} · {s.level}
            </div>
          </button>
        ))}
      </div>
    );
  }
  return (
    <StoryReader key={story.id} story={story} lang={lang} ttsSpeed={settings.ttsSpeed} vocab={vocab} onBack={() => setStoryId(null)} onComplete={(score, total) => {
      if (rewarded.includes(story.id)) return;
      setRewarded((r) => [...r, story.id]);
      onComplete(score, total);
    }} />
  );
}

function StoryReader({
  story,
  lang,
  ttsSpeed,
  vocab,
  onBack,
  onComplete,
}: {
  story: Story;
  lang: 'bn' | 'en';
  ttsSpeed: UserSettings['ttsSpeed'];
  vocab: VocabWord[];
  onBack: () => void;
  onComplete: (score: number, total: number) => void;
}) {
  const [tapped, setTapped] = useState<string | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const hit = tapped ? lookupWord(tapped, story.glossary, vocab) : null;
  const q = story.questions[qIdx];
  const done = qIdx >= story.questions.length;

  return (
    <div className="stack-md">
      <button type="button" className="pill-btn" onClick={onBack}>
        <ArrowLeft size={15} /> {t(lang, 'সব গল্প', 'All stories')}
      </button>
      <div className="card stack-sm">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}>
            {story.titleDe} <span className="muted">({story.level})</span>
          </h3>
          <AudioButton text={story.paragraphs.join(' ')} lang={lang} defaultSpeed={ttsSpeed} showSlowOption />
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {t(lang, 'যেকোনো শব্দে চাপলে অর্থ দেখা যাবে।', 'Tap any word to see its meaning.')}
        </p>
        {story.paragraphs.map((para, pi) => (
          <p key={pi} style={{ margin: 0, lineHeight: 1.9 }}>
            {para.split(/([A-Za-zÄÖÜäöüß-]+)/u).map((part, i) =>
              /^[A-Za-zÄÖÜäöüß-]+$/u.test(part) ? (
                <span
                  key={i}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setTapped(part);
                    void speakGerman(part, ttsSpeed);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setTapped(part);
                  }}
                  style={{
                    cursor: 'pointer',
                    borderBottom: tapped?.toLowerCase() === part.toLowerCase() ? '2px solid var(--primary)' : '1px dotted var(--border)',
                  }}
                >
                  {part}
                </span>
              ) : (
                <span key={i}>{part}</span>
              )
            )}
          </p>
        ))}
        {tapped && (
          <div className="dialogue-bubble" aria-live="polite">
            <strong>{hit?.label ?? tapped}</strong>
            <div className="muted">
              {hit
                ? lang === 'bn'
                  ? hit.bn
                  : hit.en
                : t(lang, 'এই শব্দের অর্থ তালিকায় নেই।', 'No entry for this word yet.')}
            </div>
          </div>
        )}
      </div>

      <div className="card stack-sm">
        <strong>{t(lang, 'বোঝার প্রশ্ন', 'Comprehension')}</strong>
        {done ? (
          <div className="stack-sm" style={{ textAlign: 'center' }}>
            <h3 style={{ margin: 0 }}>
              {score}/{story.questions.length}
            </h3>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setQIdx(0);
                setScore(0);
                setPicked(null);
              }}
            >
              {t(lang, 'আবার চেষ্টা', 'Try again')}
            </button>
          </div>
        ) : (
          <div className="stack-sm">
            <span className="muted">
              {qIdx + 1}/{story.questions.length}
            </span>
            <h4 style={{ margin: 0 }}>{q.promptDe}</h4>
            {q.options.map((opt, i) => {
              const state = picked === null ? '' : i === q.correctIndex ? 'correct' : i === picked ? 'wrong' : '';
              return (
                <button
                  key={opt}
                  type="button"
                  className={`option-btn ${state}`}
                  onClick={() => {
                    if (picked !== null) return;
                    setPicked(i);
                    if (i === q.correctIndex) setScore((s) => s + 1);
                  }}
                >
                  {opt}
                </button>
              );
            })}
            {picked !== null && (
              <div className="stack-sm">
                <div className="muted">{lang === 'bn' ? q.explanationBn : q.explanationEn}</div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setPicked(null);
                    setQIdx((n) => n + 1);
                    if (qIdx + 1 >= story.questions.length) onComplete(score, story.questions.length);
                  }}
                >
                  {t(lang, 'পরের প্রশ্ন', 'Next')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
