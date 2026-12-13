import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { CEFRLevel, VocabWord } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { buildQuiz, sameAnswer } from '../engine/quizGen';
import { speakGerman } from '../services/tts';
import { t } from '../i18n/labels';

interface WordQuizProps {
  settings: UserSettings;
  progress: UserProgressState;
  vocab: VocabWord[];
  onAnswer: (wordId: string, correct: boolean) => void;
}

const LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1'];

export function WordQuiz({ settings, progress, vocab, onAnswer }: WordQuizProps) {
  const lang = settings.language;
  const [levels, setLevels] = useState<CEFRLevel[]>([settings.startLevel]);
  const [round, setRound] = useState(0);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  // New questions only when the round or level filter changes, never on every progress update.
  const questions = useMemo(
    () => buildQuiz({ vocab, cards: progress.srsCards, levels, lang, count: 10 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [round, levels, vocab, lang]
  );
  const q = questions[idx];
  const done = idx >= questions.length;

  const toggleLevel = (lvl: CEFRLevel) => {
    setLevels((prev) => (prev.includes(lvl) ? (prev.length > 1 ? prev.filter((l) => l !== lvl) : prev) : [...prev, lvl]));
    setIdx(0);
    setScore(0);
    setPicked(null);
  };

  const choose = (opt: string) => {
    if (!q || picked) return;
    const ok = sameAnswer(opt, q.answer);
    setPicked(opt);
    if (ok) setScore((s) => s + 1);
    onAnswer(q.wordId, ok);
    if (q.kind !== 'meaning_to_de') {
      const w = vocab.find((v) => v.id === q.wordId);
      if (w) void speakGerman(w.article ? `${w.article} ${w.word}` : w.word, settings.ttsSpeed);
    }
  };

  const next = () => {
    setPicked(null);
    setIdx((i) => i + 1);
  };

  const restart = () => {
    setRound((r) => r + 1);
    setIdx(0);
    setScore(0);
    setPicked(null);
  };

  return (
    <div className="card stack-md">
      <div className="row-wrap">
        <Sparkles size={18} />
        <strong>{t(lang, 'দ্রুত কুইজ (অসীম)', 'Quick quiz (endless)')}</strong>
      </div>
      <div className="row-wrap">
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            className={`pill-btn ${levels.includes(l) ? 'active' : ''}`}
            onClick={() => toggleLevel(l)}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {t(
          lang,
          'যে শব্দ আপনি কম জানেন সেগুলো আগে আসে। প্রতিবার নতুন প্রশ্ন।',
          'Words you know least come first. New questions every round.'
        )}
      </p>

      {questions.length === 0 ? (
        <p className="muted">{t(lang, 'এই লেভেলে যথেষ্ট শব্দ নেই।', 'Not enough words for this level.')}</p>
      ) : done ? (
        <div className="stack-sm" style={{ textAlign: 'center' }}>
          <h3 style={{ margin: 0 }}>
            {score}/{questions.length}
          </h3>
          <button type="button" className="btn-primary" onClick={restart}>
            {t(lang, 'আরেক রাউন্ড', 'Another round')}
          </button>
        </div>
      ) : (
        <div className="stack-sm">
          <span className="muted">
            {idx + 1}/{questions.length}
          </span>
          <h3 style={{ margin: 0 }}>
            {q.kind === 'article'
              ? t(lang, `"${q.prompt}" এর আর্টিকেল কী?`, `Which article goes with "${q.prompt}"?`)
              : q.kind === 'de_to_meaning'
              ? q.prompt
              : t(lang, `জার্মানে বলুন: ${q.prompt}`, `German for: ${q.prompt}`)}
          </h3>
          <div className="stack-sm">
            {q.options.map((opt) => {
              const state = picked
                ? sameAnswer(opt, q.answer)
                  ? 'correct'
                  : opt === picked
                  ? 'wrong'
                  : ''
                : '';
              return (
                <button key={opt} type="button" className={`option-btn ${state}`} onClick={() => choose(opt)}>
                  {opt}
                </button>
              );
            })}
          </div>
          {picked && (
            <button type="button" className="btn-primary" onClick={next}>
              {t(lang, 'পরের প্রশ্ন', 'Next')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
