import { useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import type { VocabWord } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { buildSessionQuestions, type QuizQuestion } from '../engine/quizGen';
import { QuizRunner } from './QuizRunner';
import { t } from '../i18n/labels';

interface DailySessionProps {
  settings: UserSettings;
  progress: UserProgressState;
  vocab: VocabWord[];
  onAnswer: (q: QuizQuestion, correct: boolean) => void;
  onComplete: (score: number, total: number) => void;
}

export function DailySession({ settings, progress, vocab, onAnswer, onComplete }: DailySessionProps) {
  const lang = settings.language;
  const [round, setRound] = useState(0);
  const [started, setStarted] = useState(false);

  const openMistakes = Object.values(progress.mistakes).filter((m) => !m.resolved).length;
  const [nowTs] = useState(() => Date.now());
  const dueCount = Object.values(progress.srsCards).filter((c) => c.dueAt <= nowTs).length;

  // Built once per start, so answers do not reshuffle the session while it runs.
  const questions = useMemo(
    () =>
      started
        ? buildSessionQuestions({
            vocab,
            cards: progress.srsCards,
            mistakes: Object.values(progress.mistakes),
            levels: [settings.startLevel],
            lang,
            count: 15,
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [started, round, vocab, lang, settings.startLevel]
  );

  return (
    <div className="card stack-md">
      <div className="row-wrap">
        <CalendarCheck size={18} />
        <strong>{t(lang, 'আজকের সেশন (~১৫ মিনিট)', "Today's session (~15 min)")}</strong>
      </div>
      {!started ? (
        <div className="stack-sm">
          <p className="muted" style={{ margin: 0 }}>
            {t(
              lang,
              `${dueCount}টি রিভিশন কার্ড, ${openMistakes}টি ভুল, আর কিছু দুর্বল শব্দ মিশিয়ে ১৫টি প্রশ্ন। কিছু উত্তর লিখে দিতে হবে।`,
              `15 questions mixing ${dueCount} due cards, ${openMistakes} missed items and weak words. Some answers are typed.`
            )}
          </p>
          <button type="button" className="btn-primary" onClick={() => setStarted(true)}>
            {t(lang, 'শুরু করুন', 'Start')}
          </button>
        </div>
      ) : questions.length === 0 ? (
        <p className="muted">
          {t(
            lang,
            'এখনো যথেষ্ট শব্দ নেই। আগে একটা ইউনিট শুরু করুন।',
            'Not enough words yet. Start a unit first.'
          )}
        </p>
      ) : (
        <QuizRunner
          key={round}
          questions={questions}
          lang={lang}
          ttsSpeed={settings.ttsSpeed}
          onAnswer={onAnswer}
          onFinish={(score, total) => {
            if (score === -1) {
              setStarted(false);
              setRound((r) => r + 1);
            } else {
              onComplete(score, total);
            }
          }}
          finishLabel={t(lang, 'শেষ', 'Done')}
        />
      )}
    </div>
  );
}
