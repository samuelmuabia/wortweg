import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Eye,
  FileText,
  Headphones,
  Mic,
  PenTool,
  Play,
  Snail,
  Sparkles,
  Square,
  Timer,
  XCircle,
} from 'lucide-react';
import type { CEFRLevel } from '../types/content';
import type { SkillKey, UserProgressState, UserSettings } from '../types/progress';
import type { SkillsBundle } from '../types/skills';
import { AudioButton } from '../components/AudioButton';
import { AIDisclaimerBar } from '../components/AIDisclaimerBar';
import type { AICredentials } from '../ai';
import { speakDialogueSequence, stopSpeaking } from '../services/tts';
import { isSpeechRecognitionAvailable, listenGermanSpeech } from '../services/stt';
import { scorePronunciation, type SpeechMatchResult } from '../engine/speechScore';
import {
  evaluateWritingWithGemini,
  type WritingEvaluationResult,
} from '../engine/geminiClient';
import { t } from '../i18n/labels';

interface SkillsScreenProps {
  settings: UserSettings;
  aiCredentials: AICredentials;
  progress: UserProgressState;
  skills: SkillsBundle;
  initialSkill?: SkillKey;
  onRecordSkillProgress: (skill: SkillKey, scoreDelta: number, xpDelta: number, minutesDelta: number) => void;
  onOpenSettings: () => void;
}

export function SkillsScreen({
  settings,
  aiCredentials,
  progress,
  skills,
  initialSkill = 'hoeren',
  onRecordSkillProgress,
  onOpenSettings,
}: SkillsScreenProps) {
  const lang = settings.language;
  const [activeSkill, setActiveSkill] = useState<SkillKey>(initialSkill);
  const [levelFilter, setLevelFilter] = useState<'ALL' | CEFRLevel>('ALL');

  // Hören state
  const [hoerenIdx, setHoerenIdx] = useState(0);
  const [playingAudio, setPlayingAudio] = useState(false);
  const [hoerenAnswers, setHoerenAnswers] = useState<Record<string, string>>({});
  const [hoerenChecked, setHoerenChecked] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  // Lesen state
  const [lesenIdx, setLesenIdx] = useState(0);
  const [lesenAnswers, setLesenAnswers] = useState<Record<string, string>>({});
  const [lesenChecked, setLesenChecked] = useState(false);
  const [showLesenTrans, setShowLesenTrans] = useState(false);

  // Sprechen state
  const [sprechenMode, setSprechenMode] = useState<'shadowing' | 'cards'>('shadowing');
  const [shadowIdx, setShadowIdx] = useState(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [spokenText, setSpokenText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [sttStatus, setSttStatus] = useState<string | null>(null);
  const [speechMatch, setSpeechMatch] = useState<SpeechMatchResult | null>(null);
  const [showCardModel, setShowCardModel] = useState(false);
  const [cardTimerSec, setCardTimerSec] = useState<number | null>(null);

  // Schreiben state
  const [schreibenIdx, setSchreibenIdx] = useState(0);
  const [draft, setDraft] = useState('');
  const [evalResult, setEvalResult] = useState<WritingEvaluationResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [showModelLetter, setShowModelLetter] = useState(false);

  useEffect(() => {
    return () => {
      void stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (cardTimerSec === null || cardTimerSec <= 0) return;
    const id = window.setInterval(() => {
      setCardTimerSec((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cardTimerSec]);

  const hoerenList =
    levelFilter === 'ALL' ? skills.hoeren : skills.hoeren.filter((h) => h.level === levelFilter);
  const lesenList =
    levelFilter === 'ALL' ? skills.lesen : skills.lesen.filter((l) => l.level === levelFilter);
  const shadowList =
    levelFilter === 'ALL'
      ? skills.shadowing
      : skills.shadowing.filter((s) => s.level === levelFilter);
  const cardsList =
    levelFilter === 'ALL'
      ? skills.speakingCards
      : skills.speakingCards.filter((c) => c.level === levelFilter);
  const schreibenList =
    levelFilter === 'ALL'
      ? skills.schreiben
      : skills.schreiben.filter((s) => s.level === levelFilter);

  const currentHoeren = hoerenList[hoerenIdx] ?? hoerenList[0];
  const currentLesen = lesenList[lesenIdx] ?? lesenList[0];
  const currentShadow = shadowList[shadowIdx] ?? shadowList[0];
  const currentCard = cardsList[cardIdx] ?? cardsList[0];
  const currentSchreiben = schreibenList[schreibenIdx] ?? schreibenList[0];

  const skillTabs: Array<{
    id: SkillKey;
    labelDe: string;
    labelBn: string;
    icon: typeof Headphones;
  }> = [
    { id: 'hoeren', labelDe: 'Hören', labelBn: 'শোনা', icon: Headphones },
    { id: 'lesen', labelDe: 'Lesen', labelBn: 'পড়া', icon: FileText },
    { id: 'sprechen', labelDe: 'Sprechen', labelBn: 'বলা', icon: Mic },
    { id: 'schreiben', labelDe: 'Schreiben', labelBn: 'লেখা', icon: PenTool },
  ];

  // Handlers
  const playHoerenAudio = async (speed: 'normal' | 'slow') => {
    if (!currentHoeren) return;
    if (playingAudio) {
      await stopSpeaking();
      setPlayingAudio(false);
      return;
    }
    setPlayingAudio(true);
    await speakDialogueSequence(
      currentHoeren.audioLines.map((l) => l.de),
      speed
    );
    setPlayingAudio(false);
  };

  const checkHoeren = () => {
    if (!currentHoeren) return;
    setHoerenChecked(true);
    setShowTranscript(true);
    const correct = currentHoeren.questions.filter(
      (q) => hoerenAnswers[q.id] === q.correctAnswer
    ).length;
    const pct = Math.round((correct / currentHoeren.questions.length) * 100);
    onRecordSkillProgress('hoeren', Math.max(10, Math.round(pct / 4)), 15 + correct * 5, 4);
  };

  const checkLesen = () => {
    if (!currentLesen) return;
    setLesenChecked(true);
    const correct = currentLesen.questions.filter(
      (q) => lesenAnswers[q.id] === q.correctAnswer
    ).length;
    const pct = Math.round((correct / currentLesen.questions.length) * 100);
    onRecordSkillProgress('lesen', Math.max(10, Math.round(pct / 4)), 15 + correct * 5, 4);
  };

  const handleMicPractice = async (targetSentence: string) => {
    setIsListening(true);
    setSttStatus(null);
    const res = await listenGermanSpeech();
    setIsListening(false);
    if (res.transcript) {
      setSpokenText(res.transcript);
      const scored = scorePronunciation(targetSentence, res.transcript);
      setSpeechMatch(scored);
      onRecordSkillProgress('sprechen', Math.max(8, Math.round(scored.score / 5)), 15, 3);
    } else if (res.error) {
      setSttStatus(res.error);
    }
  };

  const handleManualSpeechScore = (targetSentence: string) => {
    if (!spokenText.trim()) return;
    const scored = scorePronunciation(targetSentence, spokenText);
    setSpeechMatch(scored);
    onRecordSkillProgress('sprechen', Math.max(8, Math.round(scored.score / 5)), 12, 3);
  };

  const handleCheckWriting = async () => {
    if (!currentSchreiben || !draft.trim()) return;
    setEvaluating(true);
    const res = await evaluateWritingWithGemini({
      apiKey: aiCredentials.apiKey,
      model: aiCredentials.model,
      task: currentSchreiben,
      draft,
      level: currentSchreiben.level,
      lang,
    });
    setEvalResult(res);
    setEvaluating(false);
    const coveredCount = res.coveredLeitpunkte.filter(Boolean).length;
    onRecordSkillProgress('schreiben', 15 + coveredCount * 4, 25, 5);
  };

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>
          {t(lang, 'চারটি পরীক্ষার দক্ষতা (Skills)', 'Four Exam Skills')}
        </h2>
        <div className="row-wrap">
          {(['ALL', 'A1', 'A2', 'B1'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`pill-btn ${levelFilter === lvl ? 'active' : ''}`}
              onClick={() => {
                void stopSpeaking();
                setPlayingAudio(false);
                setLevelFilter(lvl);
                setHoerenIdx(0);
                setHoerenAnswers({});
                setHoerenChecked(false);
                setShowTranscript(false);
                setLesenIdx(0);
                setLesenAnswers({});
                setLesenChecked(false);
                setShadowIdx(0);
                setCardIdx(0);
                setSchreibenIdx(0);
                setDraft('');
                setEvalResult(null);
              }}
            >
              {lvl === 'ALL' ? t(lang, 'সব স্তর', 'All Levels') : lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="row-wrap">
          {skillTabs.map((st) => {
            const Icon = st.icon;
            const pct = progress.skills[st.id];
            return (
              <button
                key={st.id}
                type="button"
                className={`pill-btn ${activeSkill === st.id ? 'active' : ''}`}
                onClick={() => {
                  void stopSpeaking();
                  setActiveSkill(st.id);
                }}
              >
                <Icon size={15} />
                <span>
                  {st.labelDe} {lang === 'bn' ? `(${st.labelBn})` : ''} • {pct}%
                </span>
              </button>
            );
          })}
        </div>

      {/* ======================================================== */}
      {/* 1. HÖREN LAB */}
      {/* ======================================================== */}
      {activeSkill === 'hoeren' && currentHoeren && (
        <div className="stack-md">
          <div className="row-wrap">
            {hoerenList.map((h, i) => (
              <button
                key={h.id}
                type="button"
                className={`pill-btn ${hoerenIdx === i ? 'active' : ''}`}
                onClick={() => {
                  void stopSpeaking();
                  setPlayingAudio(false);
                  setHoerenIdx(i);
                  setHoerenAnswers({});
                  setHoerenChecked(false);
                  setShowTranscript(false);
                }}
              >
                [{h.level}] {i + 1}. {h.titleDe}
              </button>
            ))}
          </div>

          <div className="card stack-md">
            <div>
              <span className="article-badge article-der">{currentHoeren.format}</span>
              <h3 style={{ margin: '0.4rem 0 0.2rem' }}>
                {currentHoeren.titleDe} — {t(lang, currentHoeren.titleBn, currentHoeren.titleEn)}
              </h3>
              <p className="muted" style={{ margin: 0 }}>
                {t(lang, currentHoeren.contextBn, currentHoeren.contextEn)}
              </p>
            </div>

            <div
              className="dialogue-bubble row-wrap"
              style={{ justifyContent: 'space-between', background: 'var(--primary-soft)' }}
            >
              <strong>
                {t(
                  lang,
                  'প্রথমে অডিও শুনে প্রশ্নের উত্তর দিন (উত্তর দেওয়ার পর স্ক্রিপ্ট দেখা যাবে):',
                  'Listen and answer first (transcript unlocks after checking):'
                )}
              </strong>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void playHoerenAudio('normal')}
                >
                  {playingAudio ? <Square size={16} /> : <Play size={16} />}
                  {playingAudio ? t(lang, 'থামান', 'Stop') : t(lang, 'স্বাভাবিক (1.0x)', 'Normal (1.0x)')}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void playHoerenAudio('slow')}
                >
                  <Snail size={16} />
                  {t(lang, 'ধীরে (0.7x)', 'Slow (0.7x)')}
                </button>
              </div>
            </div>

            <div className="stack-md">
              {currentHoeren.questions.map((q, qIdx) => {
                const chosen = hoerenAnswers[q.id] ?? '';
                return (
                  <div key={q.id} className="dialogue-bubble stack-sm">
                    <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                      {qIdx + 1}. {t(lang, q.promptBn, q.promptEn)}
                    </div>
                    <div style={{ fontWeight: 700 }}>{q.questionDe}</div>
                    <div className="row-wrap">
                      {q.options.map((opt) => {
                        const isSelected = chosen === opt;
                        const cls = hoerenChecked
                          ? opt === q.correctAnswer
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
                            className={`option-btn ${cls}`}
                            style={{ flex: '1 1 160px' }}
                            disabled={hoerenChecked}
                            onClick={() =>
                              setHoerenAnswers((prev) => ({ ...prev, [q.id]: opt }))
                            }
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {hoerenChecked && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--primary)' }}>
                        {t(lang, q.explanationBn, q.explanationEn)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!hoerenChecked && (
              <button
                type="button"
                className="btn-primary"
                disabled={Object.keys(hoerenAnswers).length < currentHoeren.questions.length}
                onClick={checkHoeren}
              >
                <CheckCircle2 size={17} />
                {t(lang, 'উত্তর যাচাই করুন ও স্ক্রিপ্ট দেখুন', 'Check Answers & Reveal Transcript')}
              </button>
            )}

            {showTranscript && (
              <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.9rem' }}>
                <strong>{t(lang, 'অডিও স্ক্রিপ্ট (Transcript):', 'Audio Transcript:')}</strong>
                {currentHoeren.audioLines.map((line, i) => (
                  <div key={i} className="dialogue-bubble stack-sm">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <strong style={{ color: 'var(--primary)' }}>{line.speaker}</strong>
                      <AudioButton text={line.de} lang={lang} compact />
                    </div>
                    <div>{line.de}</div>
                    <div className="muted" style={{ fontSize: '0.88rem' }}>
                      {t(lang, line.bn, line.en)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. LESEN LAB */}
      {/* ======================================================== */}
      {activeSkill === 'lesen' && currentLesen && (
        <div className="stack-md">
          <div className="row-wrap">
            {lesenList.map((l, i) => (
              <button
                key={l.id}
                type="button"
                className={`pill-btn ${lesenIdx === i ? 'active' : ''}`}
                onClick={() => {
                  setLesenIdx(i);
                  setLesenAnswers({});
                  setLesenChecked(false);
                  setShowLesenTrans(false);
                }}
              >
                [{l.level}] {i + 1}. {l.titleDe}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <div className="card stack-sm">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="article-badge article-das">{currentLesen.genre}</span>
                <div className="row-wrap">
                  <AudioButton text={currentLesen.passageDe} lang={lang} compact />
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => setShowLesenTrans((v) => !v)}
                  >
                    <Eye size={14} />
                    {showLesenTrans
                      ? t(lang, 'অনুবাদ লুকান', 'Hide')
                      : t(lang, 'অনুবাদ সাহায্য', 'Translation')}
                  </button>
                </div>
              </div>
              <h3 style={{ margin: '0.3rem 0 0' }}>{currentLesen.passageTitleDe}</h3>
              <div style={{ whiteSpace: 'pre-line', fontSize: '0.97rem' }}>
                {currentLesen.passageDe}
              </div>
              {showLesenTrans && (
                <div
                  className="dialogue-bubble"
                  style={{ whiteSpace: 'pre-line', fontSize: '0.88rem' }}
                >
                  {t(lang, currentLesen.passageBn, currentLesen.passageEn)}
                </div>
              )}
            </div>

            <div className="card stack-md">
              <h3 style={{ margin: 0 }}>{t(lang, currentLesen.titleBn, currentLesen.titleEn)}</h3>
              {currentLesen.questions.map((q, qIdx) => {
                const chosen = lesenAnswers[q.id] ?? '';
                return (
                  <div key={q.id} className="dialogue-bubble stack-sm">
                    <div className="muted" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                      {qIdx + 1}. {t(lang, q.promptBn, q.promptEn)}
                    </div>
                    <div style={{ fontWeight: 700 }}>{q.questionDe}</div>
                    <div className="stack-sm">
                      {q.options.map((opt) => {
                        const isSelected = chosen === opt;
                        const cls = lesenChecked
                          ? opt === q.correctAnswer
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
                            className={`option-btn ${cls}`}
                            disabled={lesenChecked}
                            onClick={() =>
                              setLesenAnswers((prev) => ({ ...prev, [q.id]: opt }))
                            }
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {lesenChecked && (
                      <div style={{ fontSize: '0.86rem', color: 'var(--primary)' }}>
                        {t(lang, q.explanationBn, q.explanationEn)}
                      </div>
                    )}
                  </div>
                );
              })}

              {!lesenChecked && (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={Object.keys(lesenAnswers).length < currentLesen.questions.length}
                  onClick={checkLesen}
                >
                  <BookOpenCheck size={17} />
                  {t(lang, 'উত্তর যাচাই করুন', 'Check Answers')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. SPRECHEN STUDIO */}
      {/* ======================================================== */}
      {activeSkill === 'sprechen' && (
        <div className="stack-md">
          <div className="row-wrap">
            <button
              type="button"
              className={`pill-btn ${sprechenMode === 'shadowing' ? 'active' : ''}`}
              onClick={() => {
                setSprechenMode('shadowing');
                setSpeechMatch(null);
                setSpokenText('');
              }}
            >
              {t(lang, '১. শুনে বলা (Shadowing)', '1. Shadowing (Listen & Repeat)')}
            </button>
            <button
              type="button"
              className={`pill-btn ${sprechenMode === 'cards' ? 'active' : ''}`}
              onClick={() => {
                setSprechenMode('cards');
                setSpeechMatch(null);
                setSpokenText('');
                setShowCardModel(false);
              }}
            >
              {t(lang, '২. পরীক্ষার স্পিকিং কার্ড', '2. Exam Speaking Cards')}
            </button>
          </div>

          {sprechenMode === 'shadowing' && currentShadow && (
            <div className="card stack-md">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="article-badge article-der">
                  {shadowIdx + 1} / {shadowList.length} •{' '}
                  {currentShadow.level} •{' '}
                  {t(lang, currentShadow.topicBn, currentShadow.topicEn)}
                </span>
                <AudioButton text={currentShadow.sentenceDe} lang={lang} />
              </div>

              <h2 style={{ margin: 0, fontSize: '1.35rem' }}>{currentShadow.sentenceDe}</h2>
              <div className="muted">{t(lang, currentShadow.meaningBn, currentShadow.meaningEn)}</div>

              <div className="row-wrap">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={isListening}
                  onClick={() => void handleMicPractice(currentShadow.sentenceDe)}
                >
                  <Mic size={17} />
                  {isListening
                    ? t(lang, 'শুনছি... এখন জার্মানে বলুন', 'Listening... Speak German')
                    : t(lang, 'মাইক্রোফোনে বলুন (de-DE)', 'Speak with Mic (de-DE)')}
                </button>
              </div>

              {!isSpeechRecognitionAvailable() && (
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  {t(
                    lang,
                    'এই ব্রাউজারে সরাসরি ভয়েস রিকগনিশন নেই (অ্যান্ড্রয়েড ফোনে সরাসরি কাজ করবে)। চাইলে নিচে লিখেও ম্যাচ স্কোর পরীক্ষা করতে পারেন:',
                    'Live browser speech recognition is unavailable here (works natively on Android). You can also type what you spoke below to score:'
                  )}
                </div>
              )}

              {sttStatus && <div style={{ color: 'var(--danger)', fontSize: '0.88rem' }}>{sttStatus}</div>}

              <div className="row-wrap">
                <input
                  type="text"
                  value={spokenText}
                  onChange={(e) => setSpokenText(e.target.value)}
                  placeholder={t(
                    lang,
                    'আপনার বলা জার্মান বাক্য এখানে দেখাবে বা লিখুন...',
                    'Recognized speech appears here (or type to test)...'
                  )}
                  style={{
                    flex: '1 1 240px',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-alt)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => handleManualSpeechScore(currentShadow.sentenceDe)}
                >
                  {t(lang, 'ম্যাচ স্কোর দেখুন', 'Score Match')}
                </button>
              </div>

              {speechMatch && (
                <div className="dialogue-bubble stack-sm">
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong>{t(lang, 'উচ্চারণ মিল স্কোর:', 'Pronunciation Match Score:')}</strong>
                    <span
                      className={`article-badge ${
                        speechMatch.score >= 75 ? 'article-das' : 'article-die'
                      }`}
                      style={{ fontSize: '1rem' }}
                    >
                      {speechMatch.score}%
                    </span>
                  </div>
                  <div className="row-wrap">
                    {speechMatch.tokens.map((tk, idx) => (
                      <span
                        key={idx}
                        className="tile-chip"
                        style={{
                          borderColor: tk.matched ? 'var(--success)' : 'var(--danger)',
                          background: tk.matched ? 'var(--success-soft)' : 'var(--danger-soft)',
                        }}
                      >
                        {tk.target}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={shadowIdx === 0}
                  onClick={() => {
                    setShadowIdx((i) => Math.max(0, i - 1));
                    setSpeechMatch(null);
                    setSpokenText('');
                  }}
                >
                  {t(lang, 'আগের বাক্য', 'Previous')}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={shadowIdx + 1 >= shadowList.length}
                  onClick={() => {
                    setShadowIdx((i) => i + 1);
                    setSpeechMatch(null);
                    setSpokenText('');
                  }}
                >
                  {t(lang, 'পরবর্তী বাক্য', 'Next Sentence')}
                </button>
              </div>
            </div>
          )}

          {sprechenMode === 'cards' && currentCard && (
            <div className="stack-md">
              <div className="row-wrap">
                {cardsList.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`pill-btn ${cardIdx === i ? 'active' : ''}`}
                    onClick={() => {
                      setCardIdx(i);
                      setShowCardModel(false);
                      setSpeechMatch(null);
                      setSpokenText('');
                      setCardTimerSec(null);
                    }}
                  >
                    [{c.level}] {c.titleDe.split('—')[0].trim()}
                  </button>
                ))}
              </div>

              <div className="card stack-md">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <span className="article-badge article-der">{currentCard.mode}</span>
                    <h3 style={{ margin: '0.35rem 0 0' }}>
                      {currentCard.titleDe} — {t(lang, currentCard.titleBn, currentCard.titleEn)}
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={() => setCardTimerSec(60)}
                  >
                    <Timer size={15} />
                    {cardTimerSec !== null
                      ? `${cardTimerSec}s`
                      : t(lang, '৬০ সেকেন্ড টাইমার', '60s Timer')}
                  </button>
                </div>

                <p style={{ margin: 0 }}>{t(lang, currentCard.situationBn, currentCard.situationEn)}</p>

                <div className="row-wrap">
                  {currentCard.promptsDe.map((p) => (
                    <span key={p} className="tile-chip">
                      {p}
                    </span>
                  ))}
                </div>

                <div className="stack-sm">
                  <strong>{t(lang, 'সহায়ক বাক্যাংশ:', 'Useful Phrases:')}</strong>
                  {currentCard.usefulPhrases.map((up, i) => (
                    <div
                      key={i}
                      className="dialogue-bubble row-wrap"
                      style={{ justifyContent: 'space-between' }}
                    >
                      <div>
                        <strong>{up.de}</strong>
                        <div className="muted" style={{ fontSize: '0.85rem' }}>
                          {t(lang, up.bn, up.en)}
                        </div>
                      </div>
                      <AudioButton text={up.de} lang={lang} compact />
                    </div>
                  ))}
                </div>

                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={isListening}
                    onClick={() => void handleMicPractice(currentCard.modelAnswerDe)}
                  >
                    <Mic size={17} />
                    {isListening
                      ? t(lang, 'শুনছি...', 'Listening...')
                      : t(lang, 'মাইকে উত্তর দিন', 'Record Spoken Answer')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setShowCardModel((v) => !v)}
                  >
                    <Eye size={16} />
                    {showCardModel
                      ? t(lang, 'নমুনা উত্তর লুকান', 'Hide Model Answer')
                      : t(lang, 'নমুনা উত্তর শুনুন', 'Show & Hear Model Answer')}
                  </button>
                </div>

                {spokenText && (
                  <div className="dialogue-bubble">
                    <strong>{t(lang, 'আপনি বলেছেন:', 'Recognized:')}</strong> {spokenText}
                    {speechMatch && (
                      <div className="muted" style={{ fontSize: '0.85rem' }}>
                        {t(lang, 'মূল শব্দের সাথে মিল:', 'Keyword overlap with model:')}{' '}
                        {speechMatch.score}%
                      </div>
                    )}
                  </div>
                )}

                {showCardModel && (
                  <div
                    className="dialogue-bubble stack-sm"
                    style={{ borderColor: 'var(--primary)', background: 'var(--primary-soft)' }}
                  >
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <strong>{t(lang, 'পরীক্ষকের আদর্শ উত্তর:', 'Model Response:')}</strong>
                      <AudioButton text={currentCard.modelAnswerDe} lang={lang} compact />
                    </div>
                    <div>{currentCard.modelAnswerDe}</div>
                    <div className="muted" style={{ fontSize: '0.88rem' }}>
                      {t(lang, currentCard.modelAnswerBn, currentCard.modelAnswerEn)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. SCHREIBEN WORKSHOP */}
      {/* ======================================================== */}
      {activeSkill === 'schreiben' && currentSchreiben && (
        <div className="stack-md">
          <div className="row-wrap">
            {schreibenList.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className={`pill-btn ${schreibenIdx === i ? 'active' : ''}`}
                onClick={() => {
                  setSchreibenIdx(i);
                  setDraft('');
                  setEvalResult(null);
                  setShowModelLetter(false);
                }}
              >
                [{s.level}] {i + 1}. {s.register === 'formal' ? 'Sie' : 'du'}: {s.titleDe}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <div className="card stack-md">
              <div>
                <span className="article-badge article-der">
                  {currentSchreiben.register === 'formal'
                    ? t(lang, 'আনুষ্ঠানিক (Sie)', 'Formal (Sie)')
                    : t(lang, 'ব্যক্তিগত (du)', 'Informal (du)')}
                </span>
                <h3 style={{ margin: '0.4rem 0 0.2rem' }}>
                  {currentSchreiben.titleDe} —{' '}
                  {t(lang, currentSchreiben.titleBn, currentSchreiben.titleEn)}
                </h3>
                <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                  {t(lang, currentSchreiben.situationBn, currentSchreiben.situationEn)}
                </p>
              </div>

              <div className="stack-sm">
                <strong>{t(lang, 'অবশ্যই লিখবেন (Leitpunkte):', 'Checklist (Leitpunkte):')}</strong>
                {currentSchreiben.leitpunkte.map((lp, idx) => {
                  const hit = evalResult?.coveredLeitpunkte[idx];
                  return (
                    <div key={idx} className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{lp.de}</div>
                        <div className="muted" style={{ fontSize: '0.84rem' }}>
                          {t(lang, lp.bn, lp.en)}
                        </div>
                      </div>
                      {evalResult &&
                        (hit ? (
                          <CheckCircle2 size={18} color="var(--success)" />
                        ) : (
                          <XCircle size={18} color="var(--danger)" />
                        ))}
                    </div>
                  );
                })}
              </div>

              <div className="stack-sm">
                <strong>{t(lang, 'সহায়ক বাক্য (ক্লিক করে যোগ করুন):', 'Useful Phrases (tap to insert):')}</strong>
                {currentSchreiben.usefulPhrases.map((p, i) => (
                  <div
                    key={i}
                    className="dialogue-bubble row-wrap"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <button
                      type="button"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text)',
                        textAlign: 'left',
                        padding: 0,
                        flex: '1 1 180px',
                      }}
                      onClick={() =>
                        setDraft((prev) => (prev ? `${prev}\n${p.de}` : p.de))
                      }
                    >
                      <div style={{ fontWeight: 600 }}>+ {p.de}</div>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {t(lang, p.bn, p.en)}
                      </div>
                    </button>
                    <AudioButton text={p.de} lang={lang} compact showSlowOption={false} />
                  </div>
                ))}
              </div>
            </div>

            <div className="card stack-md">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <strong>{t(lang, 'আপনার ইমেইল / চিঠি লিখুন:', 'Write your letter / email:')}</strong>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setDraft(currentSchreiben.templateDe)}
                >
                  {t(lang, 'টেমপ্লেট বসান', 'Use Template')}
                </button>
              </div>

              <textarea
                rows={9}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t(
                  lang,
                  'এখানে জার্মান ভাষায় লিখুন...',
                  'Write your German email here...'
                )}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                  color: 'var(--text)',
                  lineHeight: 1.5,
                  fontSize: '0.96rem',
                }}
              />

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  {t(lang, 'শব্দ:', 'Words:')}{' '}
                  {draft.trim() ? draft.trim().split(/\s+/).length : 0} / {currentSchreiben.minWords}+
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setShowModelLetter((v) => !v)}
                  >
                    {showModelLetter
                      ? t(lang, 'নমুনা লুকান', 'Hide Model')
                      : t(lang, 'নমুনা চিঠি দেখুন', 'Model Letter')}
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!draft.trim() || evaluating}
                    onClick={() => void handleCheckWriting()}
                  >
                    <Sparkles size={16} />
                    {evaluating
                      ? t(lang, 'যাচাই হচ্ছে...', 'Checking...')
                      : aiCredentials.apiKey
                      ? t(lang, 'Gemini AI ফিডব্যাক নিন', 'Get Gemini AI Feedback')
                      : t(lang, 'অফলাইন চেক করুন', 'Check Offline')}
                  </button>
                </div>
              </div>

              {!aiCredentials.apiKey && (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  {t(
                    lang,
                    'টিপস: Gemini API Key ছাড়াও অফলাইন চেক কাজ করে। বিস্তারিত AI ব্যাকরণ ফিডব্যাকের জন্য Settings-এ আপনার Key যোগ করতে পারেন।',
                    'Offline check works without a key. Add your Gemini API key in Settings for AI grammar & style feedback.'
                  )}{' '}
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ padding: '0.15rem 0.5rem', fontSize: '0.78rem' }}
                    onClick={onOpenSettings}
                  >
                    Settings
                  </button>
                </div>
              )}

              {evalResult && (
                <div
                  className="dialogue-bubble stack-sm"
                  style={{
                    borderColor: evalResult.source === 'gemini' ? 'var(--primary)' : 'var(--border)',
                    background: 'var(--primary-soft)',
                  }}
                >
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong>
                      {evalResult.source === 'gemini'
                        ? t(lang, 'Gemini পরীক্ষক ফিডব্যাক:', 'Gemini Examiner Feedback:')
                        : t(lang, 'অফলাইন মূল্যায়ন:', 'Offline Check:')}
                    </strong>
                    {evalResult.rubric && (
                      <span className="article-badge article-das">
                        {evalResult.rubric.rubricScoreOutOf25} / 25 •{' '}
                        {t(lang, 'আনুমানিক — সরকারি নম্বর নয়', 'Estimate, not official')}
                      </span>
                    )}
                  </div>

                  {evalResult.rubric && (
                    <div className="row-wrap" style={{ fontSize: '0.82rem' }}>
                      <span className="pill-btn" style={{ cursor: 'default' }}>
                        {t(lang, 'পয়েন্ট ও বিষয়বস্তু:', 'Task/Leitpunkte:')}{' '}
                        {evalResult.rubric.subScores.taskAndLeitpunkte}/10
                      </span>
                      <span className="pill-btn" style={{ cursor: 'default' }}>
                        {t(lang, 'সাজানো ও du/Sie:', 'Structure/Register:')}{' '}
                        {evalResult.rubric.subScores.coherenceAndRegister}/7
                      </span>
                      <span className="pill-btn" style={{ cursor: 'default' }}>
                        {t(lang, 'ব্যাকরণ ও বানান:', 'Grammar/Spelling:')}{' '}
                        {evalResult.rubric.subScores.grammarAndSpelling}/8
                      </span>
                    </div>
                  )}

                  <div>{evalResult.feedbackText}</div>

                  {evalResult.rubric && evalResult.rubric.changes.length > 0 && (
                    <div className="stack-sm">
                      <strong style={{ fontSize: '0.86rem' }}>
                        {t(lang, 'সংশোধন ও ব্যাখ্যা:', 'Highlighted Corrections:')}
                      </strong>
                      {evalResult.rubric.changes.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          className="dialogue-bubble"
                          style={{ background: 'var(--surface)', fontSize: '0.85rem' }}
                        >
                          {c.original && (
                            <del style={{ color: 'var(--danger)', marginRight: '0.45rem' }}>
                              {c.original}
                            </del>
                          )}
                          <ins
                            style={{
                              color: 'var(--success)',
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            {c.corrected}
                          </ins>
                          <div className="muted" style={{ marginTop: '0.2rem' }}>
                            {t(lang, c.reasonBn, c.reasonEn)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {evalResult.correctedSample && (
                    <div className="dialogue-bubble" style={{ background: 'var(--surface)' }}>
                      <strong>{t(lang, 'উন্নত জার্মান সংস্করণ:', 'Improved German Version:')}</strong>
                      <div style={{ whiteSpace: 'pre-line', marginTop: '0.3rem' }}>
                        {evalResult.correctedSample}
                      </div>
                    </div>
                  )}

                  {evalResult.source === 'gemini' && (
                    <AIDisclaimerBar
                      lang={lang}
                      feature="writing_feedback"
                      snippet={evalResult.correctedSample ?? evalResult.feedbackText}
                    />
                  )}
                </div>
              )}

              {showModelLetter && (
                <div className="dialogue-bubble stack-sm">
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong>{t(lang, 'আদর্শ নমুনা উত্তর:', 'Model Letter:')}</strong>
                    <AudioButton text={currentSchreiben.modelLetterDe} lang={lang} compact />
                  </div>
                  <div style={{ whiteSpace: 'pre-line' }}>{currentSchreiben.modelLetterDe}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
