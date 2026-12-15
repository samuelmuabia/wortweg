import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { CEFRLevel, VocabWord } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { buildQuiz } from '../engine/quizGen';
import { QuizRunner } from './QuizRunner';
import { t } from '../i18n/labels';

interface WordQuizProps {
  settings: UserSettings;
  progress: UserProgressState;
  vocab: VocabWord[];
  onAnswer: (wordId: string, correct: boolean) => void;
  /** Use all levels and hide the level buttons (for a fixed word list such as a theme). */
  lockLevels?: boolean;
  title?: string;
}

const LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1'];

export function WordQuiz({ settings, progress, vocab, onAnswer, lockLevels = false, title }: WordQuizProps) {
  const lang = settings.language;
  const [levels, setLevels] = useState<CEFRLevel[]>(lockLevels ? LEVELS : [settings.startLevel]);
  const [typed, setTyped] = useState(false);
  const [round, setRound] = useState(0);

  // New questions only when the round, level or mode changes, never on every progress update.
  const questions = useMemo(
    () => buildQuiz({ vocab, cards: progress.srsCards, levels, lang, count: 10, typed }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [round, levels, typed, vocab, lang]
  );

  const toggleLevel = (lvl: CEFRLevel) => {
    setLevels((prev) =>
      prev.includes(lvl) ? (prev.length > 1 ? prev.filter((l) => l !== lvl) : prev) : [...prev, lvl]
    );
  };

  return (
    <div className="card stack-md">
      <div className="row-wrap">
        <Sparkles size={18} />
        <strong>{title ?? t(lang, 'দ্রুত কুইজ (অসীম)', 'Quick quiz (endless)')}</strong>
      </div>
      <div className="row-wrap">
        {(lockLevels ? [] : LEVELS).map((l) => (
          <button
            key={l}
            type="button"
            className={`pill-btn ${levels.includes(l) ? 'active' : ''}`}
            onClick={() => toggleLevel(l)}
          >
            {l}
          </button>
        ))}
        <button
          type="button"
          className={`pill-btn ${typed ? 'active' : ''}`}
          onClick={() => setTyped((v) => !v)}
        >
          {t(lang, '✍️ লিখে উত্তর', '✍️ Type answers')}
        </button>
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
      ) : (
        <QuizRunner
          key={`${round}-${levels.join()}-${typed}`}
          questions={questions}
          lang={lang}
          ttsSpeed={settings.ttsSpeed}
          onAnswer={(q, ok) => onAnswer(q.wordId, ok)}
          onFinish={(score) => {
            if (score === -1) setRound((r) => r + 1);
          }}
          finishLabel={t(lang, 'আরেক রাউন্ড', 'Another round')}
        />
      )}
    </div>
  );
}
