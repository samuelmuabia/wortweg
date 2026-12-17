import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Loader2, RefreshCw, Sparkles, Star, XCircle } from 'lucide-react';
import type { AICredentials, UnitScene } from '../ai';
import { getSceneState, prefetchScene, takeReadyScene } from '../services/sceneStore';
import type { AppLanguage, UnitDefinition, VocabWord } from '../types/content';
import { shuffle } from '../engine/quizGen';
import { speakGerman, type TTSSpeed } from '../services/tts';
import { t } from '../i18n/labels';
import { AudioButton } from './AudioButton';
import { Confetti, XpPop } from './Fx';

interface UnitAISceneProps {
  lang: AppLanguage;
  unit: UnitDefinition;
  words: VocabWord[];
  credentials: AICredentials;
  ttsSpeed: TTSSpeed;
  onAwardXP: (xp: number, minutes: number) => void;
  onOpenAISetup: () => void;
}

interface SceneRun {
  scene: UnitScene;
  /** Shuffled reply options for each "you" turn, by turn index. */
  options: Record<number, string[]>;
}

function prepare(scene: UnitScene): SceneRun {
  const options: Record<number, string[]> = {};
  scene.turns.forEach((turn, i) => {
    if (turn.role === 'you') options[i] = shuffle([turn.de, ...turn.wrongOptions]);
  });
  return { scene, options };
}

type Phase = 'play' | 'questions' | 'done';

export function UnitAIScene({ lang, unit, words, credentials, ttsSpeed, onAwardXP, onOpenAISetup }: UnitAISceneProps) {
  const hasKey = Boolean(credentials.apiKey.trim());
  const [run, setRun] = useState<SceneRun | null>(() => {
    const st = getSceneState(unit.id);
    const first = st.ready ? takeReadyScene(unit.id) : st.current;
    return first ? prepare(first) : null;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [shown, setShown] = useState(0);
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [phase, setPhase] = useState<Phase>('play');
  const [qIdx, setQIdx] = useState(0);
  const [qChoice, setQChoice] = useState('');
  const [qScore, setQScore] = useState(0);
  const [awarded, setAwarded] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const scene = run?.scene ?? null;
  const next = scene && shown < scene.turns.length ? scene.turns[shown] : null;
  const typing = phase === 'play' && next?.role === 'npc';

  // NPC lines appear after a short "typing" pause.
  useEffect(() => {
    if (!scene || phase !== 'play' || !next || next.role !== 'npc') return;
    const id = window.setTimeout(() => {
      setShown((s) => s + 1);
      void speakGerman(next.de, ttsSpeed);
    }, 900);
    return () => window.clearTimeout(id);
  }, [scene, phase, next, ttsSpeed]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [shown, phase, qIdx]);

  const replyTotal = scene ? scene.turns.filter((x) => x.role === 'you').length : 0;
  const replyCorrect = Object.values(picked).filter(Boolean).length;
  const questions = scene?.questions ?? [];
  const totalPoints = replyTotal + questions.length;
  const points = replyCorrect + qScore;
  const pct = totalPoints > 0 ? Math.round((points / totalPoints) * 100) : 0;
  const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;

  const finish = () => {
    setPhase('done');
    if (!awarded) {
      setAwarded(true);
      onAwardXP(10 + points * 4, 4);
    }
  };

  const resetPlay = () => {
    setShown(0);
    setPicked({});
    setPhase('play');
    setQIdx(0);
    setQChoice('');
    setQScore(0);
    setAwarded(false);
  };

  // Use the scene that was prepared in the background, or wait for it, or build one now.
  const generate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const st = getSceneState(unit.id);
    if (!st.ready && !st.pending) prefetchScene(unit, words, credentials, lang);
    const pending = getSceneState(unit.id).pending;
    if (pending) {
      const res = await pending;
      if (!res.ok) {
        setBusy(false);
        setError(t(lang, res.messageBn, res.messageEn));
        return;
      }
    }
    setBusy(false);
    const fresh = takeReadyScene(unit.id);
    if (fresh) {
      setRun(prepare(fresh));
      resetPlay();
    }
  };

  // If the background build is still running when this screen opens, pick it up when it lands.
  useEffect(() => {
    if (run || !hasKey) return;
    const pending = getSceneState(unit.id).pending;
    if (!pending) return;
    let live = true;
    void pending.then((res) => {
      if (!live) return;
      if (res.ok) {
        const fresh = takeReadyScene(unit.id);
        if (fresh) setRun(prepare(fresh));
      } else {
        setError(t(lang, res.messageBn, res.messageEn));
      }
    });
    return () => {
      live = false;
    };
  }, [run, hasKey, unit.id, lang]);

  const choose = (turnIdx: number, option: string) => {
    if (!scene || picked[turnIdx] !== undefined) return;
    const turn = scene.turns[turnIdx];
    const ok = option === turn.de;
    setPicked((p) => ({ ...p, [turnIdx]: ok }));
    void speakGerman(turn.de, ttsSpeed);
    window.setTimeout(() => setShown((s) => s + 1), ok ? 700 : 1500);
  };

  const readyForQuestions = scene && shown >= scene.turns.length && phase === 'play';
  const facts = useMemo(
    () => [
      t(lang, 'এই ইউনিটের শব্দ দিয়ে তৈরি', 'Built from this unit’s words'),
      t(lang, 'প্রতিবার নতুন পরিস্থিতি', 'A new situation every time'),
      t(lang, 'উত্তর বেছে নিন, AI-এর সাথে কথা চালান', 'Pick your replies and keep the talk going'),
    ],
    [lang]
  );

  if (!hasKey) {
    return (
      <div className="card stack-md ai-lock">
        <div className="ai-hero-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
          <Sparkles size={24} />
        </div>
        <h2 style={{ margin: 0 }}>{t(lang, 'AI দিয়ে বাস্তব পরিস্থিতি', 'Real-life AI scene')}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {t(
            lang,
            'এই ইউনিটের শব্দ দিয়ে AI একটা সত্যিকারের পরিস্থিতি বানায়, যেমন দোকানে বা ডাক্তারের কাছে। আপনি উত্তর বেছে নেন, শুনে শুনে শেখেন।',
            'AI builds a real situation from this unit’s words, like a shop or a doctor visit. You pick your replies and learn by listening.'
          )}
        </p>
        <ul className="ai-bullets">
          {facts.map((f) => (
            <li key={f}>
              <CheckCircle2 size={15} /> {f}
            </li>
          ))}
        </ul>
        <button type="button" className="btn-primary ai-submit" onClick={onOpenAISetup}>
          <KeyRound size={16} />
          {t(lang, 'ফ্রি Key যোগ করুন (২ মিনিট)', 'Add a free key (2 minutes)')}
        </button>
      </div>
    );
  }

  const preparing = busy || (!scene && !error && Boolean(getSceneState(unit.id).pending));

  if (!scene) {
    return (
      <div className="card stack-md ai-lock">
        <div className="ai-hero-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
          <Sparkles size={24} />
        </div>
        <h2 style={{ margin: 0 }}>{t(lang, 'AI দিয়ে বাস্তব পরিস্থিতি', 'Real-life AI scene')}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {t(
            lang,
            `“${unit.titleDe}” ইউনিটের শব্দ দিয়ে একটা নতুন পরিস্থিতি তৈরি হবে।`,
            `A new situation will be built from the words of “${unit.titleDe}”.`
          )}
        </p>
        <button type="button" className="btn-primary ai-submit" disabled={preparing} onClick={() => void generate()}>
          {preparing ? (
            <>
              <Loader2 size={16} className="spin" /> {t(lang, 'পরিস্থিতি তৈরি হচ্ছে, একটু অপেক্ষা...', 'Preparing the scene, one moment...')}
            </>
          ) : (
            <>
              <Sparkles size={16} /> {t(lang, 'পরিস্থিতি তৈরি করুন', 'Create a scene')}
            </>
          )}
        </button>
        {error && (
          <div className="ai-error" role="alert">
            <strong>{t(lang, 'সফল হয়নি', 'It did not work')}</strong>
            <span>{error}</span>
            <span className="muted">
              {t(lang, 'আবার চেষ্টা করতে উপরের বাটন চাপুন।', 'Press the button above to try again.')}
            </span>
          </div>
        )}
      </div>
    );
  }

  const q = questions[qIdx];

  return (
    <div className="stack-md">
      <section className="ai-hero ai-hero-compact">
        <div className="ai-hero-top">
          <div className="ai-hero-icon">
            <Sparkles size={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0 }}>{scene.titleDe}</h2>
            <p style={{ margin: '0.15rem 0 0' }}>{t(lang, scene.situationBn, scene.situationEn)}</p>
          </div>
        </div>
      </section>

      <div className="scene-chat card" aria-live="polite">
        {scene.turns.slice(0, shown).map((turn, i) => {
          const isYou = turn.role === 'you';
          const ok = picked[i];
          return (
            <div key={i} className={`scene-row ${isYou ? 'you' : 'npc'}`}>
              <div className={`scene-bubble ${isYou ? (ok ? 'ok' : 'miss') : ''}`}>
                <span className="scene-speaker">{turn.speaker}</span>
                <div className="scene-de">
                  <strong>{turn.de}</strong>
                  <AudioButton text={turn.de} lang={lang} compact showSlowOption={false} defaultSpeed={ttsSpeed} />
                </div>
                <div className="muted scene-tr">{t(lang, turn.bn, turn.en)}</div>
                {isYou && (
                  <div className="scene-verdict">
                    {ok ? (
                      <>
                        <CheckCircle2 size={14} color="var(--success)" /> {t(lang, 'সঠিক', 'Correct')}
                        <XpPop amount={4} key={`xp${i}`} />
                      </>
                    ) : (
                      <>
                        <XCircle size={14} color="var(--danger)" /> {t(lang, 'এটাই সঠিক উত্তর ছিল', 'This was the best reply')}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {typing && (
          <div className="scene-row npc">
            <div className="scene-bubble typing" aria-label="typing">
              <i />
              <i />
              <i />
            </div>
          </div>
        )}

        {phase === 'play' && next?.role === 'you' && run && picked[shown] === undefined && (
          <div className="scene-choices stack-sm">
            <strong style={{ fontSize: '0.88rem' }}>{t(lang, 'আপনি কী বলবেন?', 'What do you say?')}</strong>
            {run.options[shown].map((opt) => (
              <button key={opt} type="button" className="option-btn" onClick={() => choose(shown, opt)}>
                {opt}
              </button>
            ))}
          </div>
        )}

        {readyForQuestions && (
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            {questions.length > 0 ? (
              <button type="button" className="btn-primary" onClick={() => setPhase('questions')}>
                {t(lang, 'বোঝার প্রশ্ন', 'Check understanding')} <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={finish}>
                {t(lang, 'ফলাফল দেখুন', 'See results')} <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}

        {phase === 'questions' && q && (
          <div className="scene-choices stack-sm">
            <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              {qIdx + 1} / {questions.length}
            </div>
            <strong>{t(lang, q.promptBn, q.promptEn)}</strong>
            {q.options.map((opt) => {
              const answered = qChoice !== '';
              const cls = answered
                ? opt === q.correctAnswer
                  ? 'correct'
                  : opt === qChoice
                  ? 'wrong'
                  : ''
                : '';
              return (
                <button
                  key={opt}
                  type="button"
                  className={`option-btn ${cls}`}
                  disabled={answered}
                  onClick={() => {
                    setQChoice(opt);
                    if (opt === q.correctAnswer) setQScore((s) => s + 1);
                  }}
                >
                  {opt}
                </button>
              );
            })}
            {qChoice && (
              <>
                <div className="muted" style={{ fontSize: '0.9rem' }}>
                  {t(lang, q.explanationBn, q.explanationEn)}
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    if (qIdx + 1 < questions.length) {
                      setQIdx((i) => i + 1);
                      setQChoice('');
                    } else {
                      finish();
                    }
                  }}
                >
                  {qIdx + 1 < questions.length ? t(lang, 'পরবর্তী', 'Next') : t(lang, 'ফলাফল দেখুন', 'See results')}
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </div>
        )}

        {phase === 'done' && (
          <div className="scene-done">
            {stars > 0 && <Confetti />}
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  size={30}
                  className={s <= stars ? 'star-pop' : ''}
                  style={{ animationDelay: `${s * 160}ms` }}
                  color={s <= stars ? 'var(--accent)' : 'var(--border)'}
                  fill={s <= stars ? 'var(--accent)' : 'none'}
                />
              ))}
            </div>
            <div className="drill-score">{pct}%</div>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                lang,
                `${points}/${totalPoints} সঠিক, +${10 + points * 4} XP`,
                `${points}/${totalPoints} correct, +${10 + points * 4} XP`
              )}
            </p>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="pill-btn" disabled={busy} onClick={() => void generate()}>
          {busy ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
          {busy ? t(lang, 'তৈরি হচ্ছে...', 'Building...') : t(lang, 'নতুন পরিস্থিতি', 'New scene')}
        </button>
      </div>
      {error && (
        <div className="ai-error" role="alert">
          <strong>{t(lang, 'সফল হয়নি', 'It did not work')}</strong>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
