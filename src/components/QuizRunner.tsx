import { useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '../types/content';
import { sameAnswer, sameGerman, type QuizQuestion } from '../engine/quizGen';
import { AudioButton } from './AudioButton';
import { speakGerman, type TTSSpeed } from '../services/tts';
import { t } from '../i18n/labels';

interface QuizRunnerProps {
  questions: QuizQuestion[];
  lang: AppLanguage;
  ttsSpeed: TTSSpeed;
  onAnswer: (q: QuizQuestion, correct: boolean) => void;
  onFinish: (score: number, total: number) => void;
  finishLabel: string;
}

function isTypedQuestion(q: QuizQuestion): boolean {
  return q.options.length === 0;
}

function promptText(q: QuizQuestion, lang: AppLanguage): string {
  switch (q.kind) {
    case 'article':
      return t(lang, `"${q.prompt}" এর আর্টিকেল কী?`, `Which article goes with "${q.prompt}"?`);
    case 'meaning_to_de':
      return t(lang, `জার্মানে বলুন: ${q.prompt}`, `German for: ${q.prompt}`);
    case 'type_de':
      return t(lang, `জার্মানে লিখুন (আর্টিকেল সহ): ${q.prompt}`, `Type it in German (with article): ${q.prompt}`);
    case 'plural':
      return t(lang, `"${q.prompt}" এর বহুবচন কোনটি?`, `What is the plural of "${q.prompt}"?`);
    case 'cloze':
      return t(lang, 'ফাঁকা জায়গায় কোন শব্দ বসবে?', 'Which word fills the gap?');
    case 'listen_type':
      return t(lang, 'শুনুন এবং লিখুন (আর্টিকেল সহ):', 'Listen and type it (with article):');
    case 'type_mistake':
      return q.options.length > 0
        ? t(lang, 'আগের ভুলটা এবার ঠিক করুন, সঠিক উত্তর বেছে নিন:', 'Fix your earlier mistake. Pick the right answer:')
        : t(lang, 'আগের ভুলটা এবার ঠিক করে লিখুন:', 'Fix your earlier mistake. Type the answer:');
    default:
      return q.prompt;
  }
}

export function QuizRunner({ questions, lang, ttsSpeed, onAnswer, onFinish, finishLabel }: QuizRunnerProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typedText, setTypedText] = useState('');
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const finished = useRef(false);

  const q = questions[idx];
  const done = idx >= questions.length;

  useEffect(() => {
    if (done && !finished.current && questions.length > 0) {
      finished.current = true;
      onFinish(score, questions.length);
    }
  }, [done, onFinish, questions.length, score]);

  const finishAnswer = (ok: boolean, shown: string) => {
    setPicked(shown);
    setCorrect(ok);
    if (ok) setScore((s) => s + 1);
    onAnswer(q, ok);
    if (q.kind === 'de_to_meaning' || q.kind === 'article' || q.kind === 'plural') {
      void speakGerman(q.kind === 'article' ? `${q.answer} ${q.prompt}` : q.kind === 'plural' ? q.answer : q.prompt, ttsSpeed);
    } else if (ok && q.kind !== 'type_mistake') {
      void speakGerman(q.answer, ttsSpeed);
    }
  };

  const choose = (opt: string) => {
    if (!q || picked !== null) return;
    finishAnswer(sameAnswer(opt, q.answer), opt);
  };

  const checkTyped = () => {
    if (!q || picked !== null || !typedText.trim()) return;
    finishAnswer(sameGerman(typedText, q.answer), typedText);
  };

  const next = () => {
    setPicked(null);
    setCorrect(null);
    setTypedText('');
    setIdx((i) => i + 1);
  };

  if (done) {
    return (
      <div className="stack-sm" style={{ textAlign: 'center' }}>
        <h3 style={{ margin: 0 }}>
          {score}/{questions.length}
        </h3>
        <p className="muted" style={{ margin: 0 }}>
          {score === questions.length
            ? t(lang, 'দারুণ! সবগুলো ঠিক।', 'Perfect! All correct.')
            : t(lang, 'ভুলগুলো ভুলের ঝুড়িতে রাখা হয়েছে।', 'Missed items stay in your mistakes deck.')}
        </p>
        <button type="button" className="btn-primary" onClick={() => onFinish(-1, questions.length)}>
          {finishLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="stack-sm">
      <span className="muted">
        {idx + 1}/{questions.length}
      </span>
      <h3 style={{ margin: 0 }}>{promptText(q, lang)}</h3>
      {q.kind === 'cloze' && (
        <div className="dialogue-bubble">
          <div style={{ fontWeight: 600 }}>{q.prompt}</div>
          {q.hint && <div className="muted">{q.hint}</div>}
        </div>
      )}
      {q.kind === 'listen_type' && (
        <div className="row-wrap">
          <button type="button" className="btn-secondary" onClick={() => void speakGerman(q.answer, ttsSpeed)}>
            {t(lang, '🔊 শুনুন', '🔊 Play')}
          </button>
          <button type="button" className="pill-btn" onClick={() => void speakGerman(q.answer, 'slow')}>
            {t(lang, '🐢 ধীরে', '🐢 Slow')}
          </button>
        </div>
      )}
      {q.kind === 'type_mistake' && (
        <div className="dialogue-bubble">
          <div>{q.prompt}</div>
          {q.hint && <div className="muted">{q.hint}</div>}
        </div>
      )}

      {isTypedQuestion(q) ? (
        <div className="stack-sm">
          <input
            id="quiz-typed-answer"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={typedText}
            disabled={picked !== null}
            onChange={(e) => setTypedText(e.target.value)}
            onFocus={(e) => {
              // keep the field and the Check button above the on-screen keyboard
              const el = e.currentTarget;
              window.setTimeout(() => el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 300);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (picked === null ? checkTyped : next)();
            }}
            placeholder={t(lang, 'এখানে লিখুন (ä = ae চলবে)', 'Type here (ae works for ä)')}
          />
          {picked === null && (
            <button type="button" className="btn-primary" onClick={checkTyped} disabled={!typedText.trim()}>
              {t(lang, 'যাচাই করুন', 'Check')}
            </button>
          )}
        </div>
      ) : (
        <div className="stack-sm">
          {q.options.map((opt) => {
            const state =
              picked !== null ? (sameAnswer(opt, q.answer) ? 'correct' : opt === picked ? 'wrong' : '') : '';
            return (
              <button key={opt} type="button" className={`option-btn ${state}`} onClick={() => choose(opt)}>
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {picked !== null && (
        <div className="stack-sm">
          <strong style={{ color: correct ? 'var(--success)' : 'var(--danger)' }}>
            {correct
              ? t(lang, 'সঠিক!', 'Correct!')
              : t(lang, `সঠিক উত্তর: ${q.answer}`, `Correct answer: ${q.answer}`)}
          </strong>
          {q.exampleDe && (
            <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
              <div style={{ flex: '1 1 200px' }}>
                <div>{q.exampleDe}</div>
                {q.exampleTr && <div className="muted">{q.exampleTr}</div>}
              </div>
              <AudioButton text={q.exampleDe} lang={lang} compact />
            </div>
          )}
          <button type="button" className="btn-primary" onClick={next}>
            {t(lang, 'পরের প্রশ্ন', 'Next')}
          </button>
        </div>
      )}
    </div>
  );
}
