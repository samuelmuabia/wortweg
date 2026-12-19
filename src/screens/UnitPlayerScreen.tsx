import { useEffect, useMemo, useRef, useState } from 'react';
import { sameAnswer, shuffle } from '../engine/quizGen';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Play,
  Sparkles,
  RotateCcw,
  Square,
  Star,
  XCircle,
} from 'lucide-react';
import type {
  ExerciseItem,
  GrammarTerm,
  UnitDefinition,
  VocabWord,
} from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import { ArticleBadge } from '../components/ArticleBadge';
import { AudioButton } from '../components/AudioButton';
import { Confetti, XpPop } from '../components/Fx';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { classifyMistake } from '../engine/feedback';
import type { NewLearningEvent } from '../types/learning';
import { UnitAIScene } from '../components/UnitAIScene';
import { prefetchScene } from '../services/sceneStore';
import type { AICredentials } from '../ai';
import { GrammarTermBadges } from '../components/GrammarTermModal';
import { speakDialogueSequence, speakGerman, stopSpeaking } from '../services/tts';
import { calculateUnitStars } from '../engine/dailyPlan';
import { t } from '../i18n/labels';

type UnitStage = 'words' | 'dialogue' | 'grammar' | 'exercises' | 'test' | 'summary' | 'ai';

interface UnitPlayerScreenProps {
  unit: UnitDefinition;
  words: VocabWord[];
  glossary: GrammarTerm[];
  settings: UserSettings;
  progress: UserProgressState;
  aiCredentials: AICredentials;
  onOpenAISetup: () => void;
  onExit: () => void;
  onEnrollWords: (wordIds: string[]) => void;
  onMarkTermSeen: (termId: string) => void;
  onRecordMistake: (unitId: string, ex: ExerciseItem, userAnswer: string) => void;
  onLearningEvent: (event: NewLearningEvent) => void;
  onPracticeCategory: (category: string) => void;
  onCompleteUnitStep: (
    unitId: string,
    patch: {
      wordsCompleted?: boolean;
      dialogueCompleted?: boolean;
      grammarCompleted?: boolean;
      exercisesScore?: number;
      testScore?: number;
      stars?: 0 | 1 | 2 | 3;
      xpDelta?: number;
      minutesDelta?: number;
      exercisesDelta?: number;
      /** Skip the replay discount (used for AI scenes, which are new every time). */
      fullXp?: boolean;
    }
  ) => void;
}

export function UnitPlayerScreen({
  unit,
  words,
  glossary,
  settings,
  progress,
  aiCredentials,
  onOpenAISetup,
  onExit,
  onEnrollWords,
  onMarkTermSeen,
  onRecordMistake,
  onLearningEvent,
  onPracticeCategory,
  onCompleteUnitStep,
}: UnitPlayerScreenProps) {
  const lang = settings.language;
  const [stage, setStage] = useState<UnitStage>('words');

  // Word cards state
  const [wordIdx, setWordIdx] = useState(0);

  // Dialogue state
  const [showTranslations, setShowTranslations] = useState(true);
  const [playingLineIdx, setPlayingLineIdx] = useState(-1);

  // Exercise / Test runner state
  const [itemIdx, setItemIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [builtTiles, setBuiltTiles] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastAnswer, setLastAnswer] = useState('');
  const [fxKey, setFxKey] = useState(0);
  const [finalTestPct, setFinalTestPct] = useState<number | null>(null);
  // Each run gets a fresh random order; missed items come back once at the end (a retry round).
  const [queue, setQueue] = useState<ExerciseItem[]>([]);
  const [baseTotal, setBaseTotal] = useState(0);

  useEffect(() => {
    return () => {
      void stopSpeaking();
    };
  }, []);

  const questionStartRef = useRef(0);
  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [stage, itemIdx]);

  useEffect(() => {
    onLearningEvent({ type: 'lesson_started', unitId: unit.id, level: unit.level, topic: unit.grammarFocus });
    // Once per unit opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id]);

  // Build the AI scene in the background so it is ready by the time the learner gets there.
  const prefetchKey = aiCredentials.apiKey.trim();
  useEffect(() => {
    if (!prefetchKey) return;
    void prefetchScene(unit, words, { apiKey: prefetchKey, model: aiCredentials.model }, lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id, prefetchKey]);

  const unitTerms = useMemo(() => {
    const idSet = new Set(unit.grammarTip.termIds);
    return glossary.filter((g) => idSet.has(g.id));
  }, [glossary, unit.grammarTip.termIds]);

  const activeItems = queue;
  const currentItem = activeItems[itemIdx];
  const currentWord = words[wordIdx];

  const resetRunner = () => {
    setItemIdx(0);
    setSelectedOption('');
    setBuiltTiles([]);
    setSubmitted(false);
    setIsCorrect(false);
    setCorrectCount(0);
    setStreak(0);
  };

  const goStage = (next: UnitStage) => {
    void stopSpeaking();
    setPlayingLineIdx(-1);
    if (next === 'exercises' || next === 'test') {
      const base = next === 'test' ? unit.unitTest : unit.exercises;
      setQueue(
        shuffle(base).map((it) =>
          it.options && it.type !== 'article_tap' ? { ...it, options: shuffle(it.options) } : it
        )
      );
      setBaseTotal(base.length);
      resetRunner();
    }
    setStage(next);
  };

  const handleWordNext = () => {
    if (wordIdx + 1 < words.length) {
      setWordIdx(wordIdx + 1);
    } else {
      onEnrollWords(words.map((w) => w.id));
      onCompleteUnitStep(unit.id, {
        wordsCompleted: true,
        xpDelta: 20,
        minutesDelta: 4,
      });
      goStage('dialogue');
    }
  };

  const handlePlayDialogue = async () => {
    if (playingLineIdx !== -1) {
      await stopSpeaking();
      setPlayingLineIdx(-1);
      return;
    }
    await speakDialogueSequence(
      unit.dialogue.turns.map((turn) => turn.de),
      settings.ttsSpeed,
      (idx) => setPlayingLineIdx(idx)
    );
  };

  const currentAnswerText = useMemo(() => {
    if (!currentItem) return '';
    if (currentItem.type === 'sentence_builder' && currentItem.tiles) {
      return builtTiles.map((i) => currentItem.tiles![i]).join(' ');
    }
    return selectedOption;
  }, [builtTiles, currentItem, selectedOption]);

  const handleCheckAnswer = () => {
    if (!currentItem || submitted) return;
    const answer = currentAnswerText.trim();
    if (!answer) return;

    const ok = sameAnswer(answer, currentItem.correctAnswer);
    const isRetry = itemIdx >= baseTotal;
    setLastAnswer(answer);
    const found = ok ? null : classifyMistake(currentItem, answer);
    onLearningEvent({
      type: 'question_answered',
      unitId: unit.id,
      level: unit.level,
      itemId: currentItem.id,
      skill: currentItem.type === 'audio_match' ? 'listening' : currentItem.type === 'article_tap' ? 'vocab' : 'grammar',
      topic: unit.grammarFocus,
      correct: ok,
      category: found && found.confidence === 'high' ? found.category : undefined,
      ms: Date.now() - questionStartRef.current,
    });
    setSubmitted(true);
    setIsCorrect(ok);
    setFxKey((k) => k + 1);
    if (ok) {
      setStreak((n) => n + 1);
      if (!isRetry) setCorrectCount((c) => c + 1);
      if (currentItem.audioText) {
        void speakGerman(currentItem.audioText, settings.ttsSpeed);
      }
    } else {
      setStreak(0);
      onRecordMistake(unit.id, currentItem, answer);
      if (!isRetry) setQueue((q) => [...q, currentItem]);
    }
  };

  const handleNextItem = () => {
    if (itemIdx + 1 < activeItems.length) {
      setItemIdx(itemIdx + 1);
      setSelectedOption('');
      setBuiltTiles([]);
      setSubmitted(false);
      setIsCorrect(false);
      return;
    }

    const total = baseTotal;
    const pct = Math.round((correctCount / Math.max(1, total)) * 100);

    if (stage === 'exercises') {
      onLearningEvent({ type: 'grammar_topic_practiced', unitId: unit.id, level: unit.level, topic: unit.grammarFocus, correct: pct >= 70 });
      onCompleteUnitStep(unit.id, {
        exercisesScore: pct,
        xpDelta: correctCount * 5 + 15,
        minutesDelta: 6,
        exercisesDelta: total,
      });
      goStage('test');
    } else if (stage === 'test') {
      const stars = calculateUnitStars(pct);
      onLearningEvent({ type: 'lesson_completed', unitId: unit.id, level: unit.level, topic: unit.grammarFocus, correct: pct >= 60 });
      setFinalTestPct(pct);
      onCompleteUnitStep(unit.id, {
        testScore: pct,
        stars,
        xpDelta: stars > 0 ? 40 : 15,
        minutesDelta: 4,
        exercisesDelta: total,
      });
      goStage('summary');
    }
  };

  const stageTabs: Array<{ id: UnitStage; labelBn: string; labelEn: string }> = [
    { id: 'words', labelBn: '১. শব্দ', labelEn: '1. Words' },
    { id: 'dialogue', labelBn: '২. সংলাপ', labelEn: '2. Dialogue' },
    { id: 'grammar', labelBn: '৩. ব্যাকরণ', labelEn: '3. Grammar' },
    { id: 'exercises', labelBn: '৪. অনুশীলন', labelEn: '4. Drills' },
    { id: 'test', labelBn: '৫. পরীক্ষা', labelEn: '5. Test' },
    { id: 'ai', labelBn: '🤖 AI সিন', labelEn: '🤖 AI Scene' },
  ];

  return (
    <div className="stack-md">
      {/* Unit Header */}
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="pill-btn" onClick={onExit}>
          <ArrowLeft size={16} />
          {t(lang, 'ফিরে যান', 'Back')}
        </button>
        <div style={{ fontWeight: 700 }}>
          {unit.level} • {t(lang, `ইউনিট ${unit.unitNumber}`, `Unit ${unit.unitNumber}`)}:{' '}
          {unit.titleDe}
        </div>
      </div>

      {/* Stage Stepper */}
      <div className="row-wrap" style={{ gap: '0.4rem' }}>
        {stageTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`pill-btn ${stage === tab.id ? 'active' : ''}`}
            onClick={() => goStage(tab.id)}
          >
            {t(lang, tab.labelBn, tab.labelEn)}
          </button>
        ))}
      </div>

      {/* STAGE 1: WORD CARDS */}
      {stage === 'words' && wordIdx === 0 && (
        <div className="unit-intro anim-in">
          <strong>{t(lang, 'এই ইউনিটে আপনি শিখবেন', 'In this unit you will learn')}</strong>
          <span>{t(lang, unit.subtitleBn, unit.subtitleEn)}</span>
          <div className="row-wrap">
            <span className="intro-chip">{words.length} {t(lang, 'শব্দ', 'words')}</span>
            <span className="intro-chip">{unit.dialogue.turns.length} {t(lang, 'সংলাপ লাইন', 'dialogue lines')}</span>
            <span className="intro-chip">{unit.exercises.length} {t(lang, 'অনুশীলন', 'drills')}</span>
            <span className="intro-chip">~{Math.max(8, Math.round(words.length * 0.6 + 12))} {t(lang, 'মিনিট', 'min')}</span>
          </div>
        </div>
      )}

      {stage === 'words' && currentWord && (
        <div className="card stack-md anim-in" key={`w${wordIdx}`}>
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontWeight: 700 }}>
              {t(lang, 'শব্দ কার্ড', 'Word Card')} {wordIdx + 1} / {words.length}
            </span>
            <ArticleBadge article={currentWord.article} partOfSpeech={currentWord.partOfSpeech} />
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((wordIdx + 1) / words.length) * 100}%` }}
            />
          </div>

          <div className="row-wrap" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.75rem' }}>
                {currentWord.article ? `${currentWord.article} ` : ''}
                {currentWord.word}
              </h2>
              {currentWord.plural && (
                <div className="muted" style={{ fontSize: '0.9rem' }}>
                  {t(lang, 'বহুবচন:', 'Plural:')} <strong>{currentWord.plural}</strong>
                </div>
              )}
            </div>
            <AudioButton
              text={currentWord.article ? `${currentWord.article} ${currentWord.word}` : currentWord.word}
              lang={lang}
              defaultSpeed={settings.ttsSpeed}
            />
          </div>

          <div
            className="dialogue-bubble"
            style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary)' }}
          >
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{currentWord.meaningBn}</div>
            <div className="muted" style={{ fontSize: '0.95rem' }}>{currentWord.meaningEn}</div>
          </div>

          <div className="stack-sm">
            <strong style={{ fontSize: '0.92rem' }}>
              {t(lang, 'বাস্তব উদাহরণ (অডিওসহ):', 'Example sentences (with audio):')}
            </strong>
            {currentWord.examples.map((ex, i) => (
              <div key={i} className="dialogue-bubble stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong>{ex.de}</strong>
                  <AudioButton text={ex.de} lang={lang} compact defaultSpeed={settings.ttsSpeed} />
                </div>
                <div className="muted" style={{ fontSize: '0.9rem' }}>
                  {t(lang, ex.bn, ex.en)}
                </div>
              </div>
            ))}
          </div>

          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={wordIdx === 0}
              onClick={() => setWordIdx((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft size={16} />
              {t(lang, 'আগের শব্দ', 'Previous')}
            </button>
            <button type="button" className="btn-primary" onClick={handleWordNext}>
              {wordIdx + 1 < words.length
                ? t(lang, 'পরবর্তী শব্দ', 'Next Word')
                : t(lang, 'সংলাপে যান', 'Go to Dialogue')}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2: DIALOGUE */}
      {stage === 'dialogue' && (
        <div className="card stack-md">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ margin: 0 }}>{unit.dialogue.titleDe}</h2>
              <div className="muted" style={{ fontSize: '0.9rem' }}>
                {t(lang, unit.dialogue.contextBn, unit.dialogue.contextEn)}
              </div>
            </div>
            <div className="row-wrap">
              <button type="button" className="btn-primary" onClick={() => void handlePlayDialogue()}>
                {playingLineIdx !== -1 ? <Square size={16} /> : <Play size={16} />}
                {playingLineIdx !== -1
                  ? t(lang, 'থামান', 'Stop')
                  : t(lang, 'পুরো সংলাপ শুনুন', 'Play Dialogue')}
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => setShowTranslations((v) => !v)}
              >
                {showTranslations ? <EyeOff size={15} /> : <Eye size={15} />}
                {showTranslations ? t(lang, 'অনুবাদ লুকান', 'Hide Trans.') : t(lang, 'অনুবাদ দেখান', 'Show Trans.')}
              </button>
            </div>
          </div>

          <div className="stack-sm">
            {unit.dialogue.turns.map((turn, idx) => (
              <div
                key={idx}
                className={`dialogue-bubble stack-sm anim-in ${playingLineIdx === idx ? 'active-line' : ''}`}
                style={{ animationDelay: `${Math.min(idx, 8) * 90}ms` }}
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.88rem' }}>
                    {turn.speaker}
                  </span>
                  <AudioButton text={turn.de} lang={lang} compact defaultSpeed={settings.ttsSpeed} />
                </div>
                <div style={{ fontWeight: 600, fontSize: '1.03rem' }}>{turn.de}</div>
                {showTranslations && (
                  <div className="muted" style={{ fontSize: '0.9rem' }}>
                    {t(lang, turn.bn, turn.en)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onCompleteUnitStep(unit.id, { dialogueCompleted: true, xpDelta: 15, minutesDelta: 3 });
                goStage('grammar');
              }}
            >
              {t(lang, 'ব্যাকরণ টিপস দেখুন', 'Continue to Grammar Tip')}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: GRAMMAR TIP */}
      {stage === 'grammar' && (
        <div className="card stack-md">
          <div>
            <span className="article-badge article-der">{unit.grammarFocus}</span>
            <h2 style={{ margin: '0.45rem 0 0' }}>
              {unit.grammarTip.titleDe} — {t(lang, unit.grammarTip.titleBn, unit.grammarTip.titleEn)}
            </h2>
          </div>

          <p style={{ margin: 0, fontSize: '1rem' }}>
            {t(lang, unit.grammarTip.explanationBn, unit.grammarTip.explanationEn)}
          </p>

          <GrammarTermBadges
            terms={unitTerms}
            seenIds={progress.seenGrammarTerms}
            lang={lang}
            onMarkSeen={onMarkTermSeen}
          />

          {unit.grammarTip.tableRows && unit.grammarTip.tableRows.length > 0 && (
            <div className="stack-sm">
              {unit.grammarTip.tableRows.map((row, idx) => (
                <div
                  key={idx}
                  className="dialogue-bubble row-wrap"
                  style={{ justifyContent: 'space-between' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{row.left}</div>
                    <div className="muted" style={{ fontSize: '0.84rem' }}>
                      {t(lang, row.noteBn, row.noteEn)}
                    </div>
                  </div>
                  <div className="row-wrap">
                    <strong style={{ color: 'var(--primary)' }}>{row.right}</strong>
                    <AudioButton text={row.right} lang={lang} compact showSlowOption={false} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="stack-sm">
            <strong>{t(lang, 'উদাহরণ বাক্য:', 'Example sentences:')}</strong>
            {unit.grammarTip.examples.map((ex, i) => (
              <div key={i} className="dialogue-bubble stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong>{ex.de}</strong>
                  <AudioButton text={ex.de} lang={lang} compact />
                </div>
                <div className="muted">{t(lang, ex.bn, ex.en)}</div>
              </div>
            ))}
          </div>

          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                unitTerms.forEach((term) => onMarkTermSeen(term.id));
                onCompleteUnitStep(unit.id, { grammarCompleted: true, xpDelta: 15, minutesDelta: 3 });
                goStage('exercises');
              }}
            >
              {t(lang, `অনুশীলন শুরু করুন (${unit.exercises.length}টি)`, `Start Drills (${unit.exercises.length})`)}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 4 & 5: EXERCISES & UNIT TEST */}
      {(stage === 'exercises' || stage === 'test') && currentItem && (
        <div className="card stack-md">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="article-badge article-das">
              {stage === 'test'
                ? t(lang, 'ইউনিট পরীক্ষা', 'Unit Test')
                : t(lang, 'মিশ্র অনুশীলন', 'Interactive Drill')}{' '}
              ({itemIdx + 1} / {activeItems.length})
            </span>
            {itemIdx >= baseTotal && (
              <span className="muted" style={{ fontWeight: 700 }}>
                {t(lang, '🔁 ভুলগুলো আবার', '🔁 Retry missed')}
              </span>
            )}
            <span className="muted" style={{ fontWeight: 700 }}>
              {t(lang, 'সঠিক:', 'Correct:')} {correctCount}
            </span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((itemIdx + 1) / activeItems.length) * 100}%` }}
            />
          </div>

          {streak >= 3 && (
            <div className="streak-badge" key={`s${streak}`}>
              🔥 {t(lang, `টানা ${streak}টি সঠিক!`, `${streak} in a row!`)}
            </div>
          )}

          <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
            {t(lang, currentItem.promptBn, currentItem.promptEn)}
          </div>

          {currentItem.type === 'audio_match' ? (
            <div
              className="dialogue-bubble row-wrap"
              style={{ justifyContent: 'space-between', background: 'var(--primary-soft)' }}
            >
              <strong>{t(lang, 'অডিও চালিয়ে শব্দটি শুনুন:', 'Tap to hear the German word:')}</strong>
              <AudioButton
                text={currentItem.audioText || currentItem.promptDe || ''}
                lang={lang}
                defaultSpeed={settings.ttsSpeed}
              />
            </div>
          ) : (
            currentItem.promptDe && (
              <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontSize: '1.18rem', fontWeight: 700 }}>{currentItem.promptDe}</span>
                {currentItem.audioText && (
                  <AudioButton text={currentItem.audioText} lang={lang} compact />
                )}
              </div>
            )
          )}

          {/* Sentence Builder Tiles */}
          {currentItem.type === 'sentence_builder' && currentItem.tiles ? (
            <div className="stack-md">
              <div
                className="dialogue-bubble row-wrap"
                style={{ minHeight: '58px', background: 'var(--surface-alt)' }}
              >
                {builtTiles.length === 0 ? (
                  <span className="muted">
                    {t(lang, 'নিচের শব্দগুলোতে ট্যাপ করে বাক্য তৈরি করুন...', 'Tap word tiles below to build the sentence...')}
                  </span>
                ) : (
                  builtTiles.map((tileIdx, pos) => (
                    <button
                      key={`${tileIdx}-${pos}`}
                      type="button"
                      className="tile-chip"
                      disabled={submitted}
                      onClick={() =>
                        setBuiltTiles((prev) => prev.filter((_, idx) => idx !== pos))
                      }
                    >
                      {currentItem.tiles![tileIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="row-wrap">
                {currentItem.tiles.map((tile, idx) => {
                  const used = builtTiles.includes(idx);
                  return (
                    <button
                      key={`${tile}-${idx}`}
                      type="button"
                      className={`tile-chip ${used ? 'used' : ''}`}
                      disabled={used || submitted}
                      onClick={() => setBuiltTiles((prev) => [...prev, idx])}
                    >
                      {tile}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : currentItem.type === 'article_tap' && currentItem.options ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
              {currentItem.options.map((opt) => {
                const isSelected = selectedOption === opt;
                const stateClass = submitted
                  ? opt === currentItem.correctAnswer
                    ? 'correct'
                    : isSelected
                    ? 'wrong'
                    : ''
                  : isSelected
                  ? 'selected'
                  : '';
                const colorVar =
                  opt === 'der'
                    ? 'var(--der-color)'
                    : opt === 'die'
                    ? 'var(--die-color)'
                    : 'var(--das-color)';
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`option-btn ${stateClass}`}
                    style={{ textAlign: 'center', fontSize: '1.15rem', color: colorVar }}
                    disabled={submitted}
                    onClick={() => setSelectedOption(opt)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="stack-sm">
              {(currentItem.options ?? []).map((opt) => {
                const isSelected = selectedOption === opt;
                const stateClass = submitted
                  ? opt === currentItem.correctAnswer
                    ? 'correct'
                    : isSelected
                    ? 'wrong'
                    : ''
                  : isSelected
                  ? 'selected'
                  : '';
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`option-btn ${stateClass}`}
                    disabled={submitted}
                    onClick={() => setSelectedOption(opt)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {submitted && (
            <div
              key={`fb${fxKey}`}
              className={`dialogue-bubble stack-sm fb-box ${isCorrect ? 'fb-ok' : 'fb-miss'}`}
              style={{
                borderColor: isCorrect ? 'var(--success)' : 'var(--danger)',
                background: isCorrect ? 'var(--success-soft)' : 'var(--danger-soft)',
              }}
            >
              <div className="row-wrap">
                {isCorrect ? (
                  <CheckCircle2 size={20} color="var(--success)" />
                ) : (
                  <XCircle size={20} color="var(--danger)" />
                )}
                <strong>
                  {isCorrect
                    ? t(lang, 'সঠিক উত্তর! দারুণ!', 'Correct! Great job!')
                    : t(
                        lang,
                        `সঠিক উত্তর: ${currentItem.correctAnswer}`,
                        `Correct answer: ${currentItem.correctAnswer}`
                      )}
                </strong>
              </div>
              {isCorrect ? (
                <div style={{ fontSize: '0.92rem' }}>
                  {t(lang, currentItem.explanationBn, currentItem.explanationEn)}
                </div>
              ) : (
                <FeedbackPanel
                  key={currentItem.id + fxKey}
                  lang={lang}
                  level={unit.level}
                  exercise={currentItem}
                  userAnswer={lastAnswer}
                  word={words.find((w) => w.id === currentItem.targetWordId) ?? null}
                  aiCredentials={aiCredentials}
                  onPractice={onPracticeCategory}
                />
              )}
              {isCorrect && (
                <>
                  <Confetti />
                  {itemIdx < baseTotal && <XpPop amount={5} />}
                </>
              )}
            </div>
          )}

          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            {!submitted ? (
              <button
                type="button"
                className="btn-primary"
                disabled={!currentAnswerText.trim()}
                onClick={handleCheckAnswer}
              >
                {t(lang, 'যাচাই করুন', 'Check Answer')}
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={handleNextItem}>
                {itemIdx + 1 < activeItems.length
                  ? t(lang, 'পরবর্তী প্রশ্ন', 'Next')
                  : stage === 'exercises'
                  ? t(lang, 'ইউনিট পরীক্ষা শুরু করুন', 'Start Unit Test')
                  : t(lang, 'ফলাফল দেখুন', 'See Results')}
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* AI SCENE */}
      {stage === 'ai' && (
        <UnitAIScene
          lang={lang}
          unit={unit}
          words={words}
          credentials={aiCredentials}
          ttsSpeed={settings.ttsSpeed}
          onAwardXP={(xp, minutes) => onCompleteUnitStep(unit.id, { xpDelta: xp, minutesDelta: minutes, fullXp: true })}
          onOpenAISetup={onOpenAISetup}
        />
      )}

      {/* STAGE 6: SUMMARY */}
      {stage === 'summary' && (
        <div className="card stack-md anim-in" style={{ textAlign: 'center', alignItems: 'center', position: 'relative' }}>
          {(finalTestPct ?? 0) >= 60 && <Confetti />}
          <Award size={44} color="var(--accent)" />
          <h2 style={{ margin: 0 }}>
            {t(lang, 'ইউনিট পরীক্ষা সম্পন্ন!', 'Unit Test Complete!')}
          </h2>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)' }}>
            {finalTestPct ?? 0}%
          </div>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            {[1, 2, 3].map((s) => {
              const earned = calculateUnitStars(finalTestPct ?? 0);
              return (
                <Star
                  key={s}
                  className={s <= earned ? 'star-pop' : ''}
                  style={{ animationDelay: `${s * 180}ms` }}
                  size={30}
                  color={s <= earned ? 'var(--accent)' : 'var(--border)'}
                  fill={s <= earned ? 'var(--accent)' : 'none'}
                />
              );
            })}
          </div>
          <p className="muted" style={{ margin: 0, maxWidth: '460px' }}>
            {(finalTestPct ?? 0) >= 60
              ? t(
                  lang,
                  'অভিনন্দন! আপনি ইউনিটটি পাস করেছেন এবং নতুন শব্দগুলো আপনার রিভিশন (SM-2) তালিকায় যুক্ত হয়েছে।',
                  'Congratulations! You passed this unit and all new words are scheduled in your SM-2 deck.'
                )
              : t(
                  lang,
                  'পাস করতে অন্তত ৬০% প্রয়োজন। ভুল উত্তরগুলো আপনার "Mistakes" ডেকে জমা হয়েছে — সেগুলো অনুশীলন করে আবার চেষ্টা করুন!',
                  'You need 60% to earn a star. Missed items were saved to your Mistakes deck for review!'
                )}
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn-secondary" onClick={() => goStage('test')}>
              <RotateCcw size={16} />
              {t(lang, 'আবার টেস্ট দিন', 'Retry Test')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => goStage('ai')}>
              <Sparkles size={16} />
              {t(lang, 'AI সিন চেষ্টা করুন', 'Try an AI scene')}
            </button>
            <button type="button" className="btn-primary" onClick={onExit}>
              {t(lang, 'পাঠ তালিকায় ফিরুন', 'Back to Units')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
