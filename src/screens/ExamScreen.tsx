import { useEffect, useRef, useState } from 'react';
import { clearExamSnapshot, loadExamSnapshot, saveExamSnapshot } from '../services/examSnapshot';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  Headphones,
  Lightbulb,
  Mic,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  XCircle,
} from 'lucide-react';
import type { CEFRLevel } from '../types/content';
import type { MockExamAttemptResult, MockExamBundle, MockExamDefinition } from '../types/exams';
import type { UserProgressState, UserSettings } from '../types/progress';
import { evaluateMockExam, getGoetheGrade } from '../engine/examScoring';
import { scorePronunciation } from '../engine/speechScore';
import { generateAIMockExam, gradeMockExamOpenAnswers, type AICredentials } from '../ai';
import { appendMockExamToCache, loadAICache } from '../ai/aiCache';
import type { MockExamOpenGradeResult } from '../ai/schemas';
import { AIDisclaimerBar } from '../components/AIDisclaimerBar';
import { listenGermanSpeech } from '../services/stt';
import { speakDialogueSequence, stopSpeaking } from '../services/tts';
import { t } from '../i18n/labels';

interface ExamScreenProps {
  settings: UserSettings;
  aiCredentials: AICredentials;
  validUnitIds: string[];
  progress: UserProgressState;
  examBundle: MockExamBundle;
  onSaveAttempt: (attempt: MockExamAttemptResult) => void;
  onOpenUnit: (unitId: string) => void;
}

type ExamSectionKey = 'hoeren' | 'lesen' | 'schreiben' | 'sprechen';

const SECTION_ORDER: ExamSectionKey[] = ['hoeren', 'lesen', 'schreiben', 'sprechen'];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamScreen({
  settings,
  aiCredentials,
  validUnitIds,
  progress,
  examBundle,
  onSaveAttempt,
  onOpenUnit,
}: ExamScreenProps) {
  const lang = settings.language;
  const hasKey = Boolean(aiCredentials.apiKey.trim());
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel>(settings.startLevel);
  const [viewMode, setViewMode] = useState<'mock' | 'tips'>('mock');

  const [cachedAiExams, setCachedAiExams] = useState<MockExamDefinition[]>(
    () => loadAICache().mockExams
  );
  const [selectedAiExamId, setSelectedAiExamId] = useState<string | null>(null);
  const [generatingExam, setGeneratingExam] = useState(false);
  const [gradingOpen, setGradingOpen] = useState(false);
  const [aiExamError, setAiExamError] = useState<string | null>(null);
  const [aiOpenFeedback, setAiOpenFeedback] = useState<MockExamOpenGradeResult | null>(null);

  // Timed exam runner state
  const [examPhase, setExamPhase] = useState<'intro' | 'running' | 'report'>('intro');
  const [section, setSection] = useState<ExamSectionKey>('hoeren');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);

  const [hoerenPlays, setHoerenPlays] = useState<Record<string, number>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [hoerenAnswers, setHoerenAnswers] = useState<Record<string, string>>({});
  const [lesenAnswers, setLesenAnswers] = useState<Record<string, string>>({});
  const [schreibenDraft, setSchreibenDraft] = useState('');
  const [sprechenTranscripts, setSprechenTranscripts] = useState<Record<string, string>>({});
  const [sprechenScores, setSprechenScores] = useState<Record<string, number>>({});
  const [sprechenChecklists, setSprechenChecklists] = useState<Record<string, boolean[]>>({});
  const [listeningPromptId, setListeningPromptId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<MockExamAttemptResult | null>(null);

  const builtInExam =
    examBundle.exams.find((e) => e.level === selectedLevel) ?? examBundle.exams[0];
  const levelAiExams = cachedAiExams.filter((e) => e.level === selectedLevel);
  const activeExam =
    (selectedAiExamId ? levelAiExams.find((e) => e.id === selectedAiExamId) : null) ??
    builtInExam;
  const isAiGeneratedExam = Boolean(selectedAiExamId && activeExam?.id === selectedAiExamId);
  const activeGuide =
    examBundle.guides.find((g) => g.level === selectedLevel) ?? examBundle.guides[0];

  useEffect(() => {
    return () => {
      void stopSpeaking();
    };
  }, []);

  // A running exam is saved every few seconds and when you leave, so it can be resumed later.
  const [savedExam, setSavedExam] = useState(() => loadExamSnapshot());
  const latest = useRef<Parameters<typeof saveExamSnapshot>[0] | null>(null);
  useEffect(() => {
    latest.current = activeExam
      ? {
          examId: activeExam.id,
          level: selectedLevel,
          isAi: isAiGeneratedExam,
          section,
          secondsLeft,
          hoerenPlays,
          hoerenAnswers,
          lesenAnswers,
          schreibenDraft,
          sprechenTranscripts,
          sprechenScores,
          sprechenChecklists,
        }
      : null;
  });
  useEffect(() => {
    if (examPhase !== 'running') return;
    const save = () => {
      if (latest.current) saveExamSnapshot(latest.current);
    };
    const id = window.setInterval(save, 4000);
    return () => {
      window.clearInterval(id);
      save();
    };
  }, [examPhase]);

  const resumableExam = savedExam
    ? savedExam.isAi
      ? cachedAiExams.find((e) => e.id === savedExam.examId)
      : examBundle.exams.find((e) => e.id === savedExam.examId)
    : undefined;
  const resumeExam = () => {
    if (!savedExam || !resumableExam) return;
    setSelectedLevel(savedExam.level);
    setSelectedAiExamId(savedExam.isAi ? savedExam.examId : null);
    setHoerenPlays(savedExam.hoerenPlays);
    setHoerenAnswers(savedExam.hoerenAnswers);
    setLesenAnswers(savedExam.lesenAnswers);
    setSchreibenDraft(savedExam.schreibenDraft);
    setSprechenTranscripts(savedExam.sprechenTranscripts);
    setSprechenScores(savedExam.sprechenScores);
    setSprechenChecklists(savedExam.sprechenChecklists);
    setSection(savedExam.section as ExamSectionKey);
    setSecondsLeft(savedExam.secondsLeft);
    setTimerPaused(true); // starts paused so you can get ready
    setSavedExam(null);
    setExamPhase('running');
  };

  const timerActive = examPhase === 'running' && !timerPaused && secondsLeft > 0;
  useEffect(() => {
    if (!timerActive) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive]);

  // Time is up: move on to the next section automatically (the last one just shows the notice).
  useEffect(() => {
    if (examPhase !== 'running' || timerPaused || secondsLeft > 0 || !activeExam) return;
    const idx = SECTION_ORDER.indexOf(section);
    const next = SECTION_ORDER[idx + 1];
    if (!next) return;
    const id = window.setTimeout(() => {
      void stopSpeaking();
      setPlayingId(null);
      setSection(next);
      setSecondsLeft(activeExam.durationsMinutes[next] * 60);
    }, 0);
    return () => window.clearTimeout(id);
  }, [examPhase, timerPaused, secondsLeft, section, activeExam]);

  const startMockExam = () => {
    if (!activeExam) return;
    void stopSpeaking();
    setHoerenPlays({});
    setPlayingId(null);
    setHoerenAnswers({});
    setLesenAnswers({});
    setSchreibenDraft('');
    setSprechenTranscripts({});
    setSprechenScores({});
    setSprechenChecklists({});
    setAiOpenFeedback(null);
    setAiExamError(null);
    setLastResult(null);
    setSection('hoeren');
    setSecondsLeft(activeExam.durationsMinutes.hoeren * 60);
    setTimerPaused(false);
    setExamPhase('running');
  };

  const handleGenerateAiExam = async () => {
    setGeneratingExam(true);
    setAiExamError(null);
    const weakTopics = Array.from(
      new Set((progress.mockExams ?? []).flatMap((m) => m.weakTopics.map((w) => w.topicEn)))
    );
    const res = await generateAIMockExam(
      aiCredentials,
      { level: selectedLevel, appLang: lang, weakTopics },
      validUnitIds
    );
    setGeneratingExam(false);
    if (res.ok) {
      const nextCache = appendMockExamToCache(res.data);
      setCachedAiExams(nextCache.mockExams);
      setSelectedAiExamId(res.data.id);
    } else {
      setAiExamError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const switchSection = (next: ExamSectionKey) => {
    if (!activeExam) return;
    void stopSpeaking();
    setPlayingId(null);
    setSection(next);
    setSecondsLeft(activeExam.durationsMinutes[next] * 60);
  };

  const finishMockExam = async () => {
    if (!activeExam) return;
    void stopSpeaking();
    let evaluated = evaluateMockExam({
      exam: activeExam,
      hoerenAnswers,
      lesenAnswers,
      schreibenDraft,
      sprechenScores,
      sprechenChecklists,
    });

    if (hasKey && (schreibenDraft.trim() || Object.keys(sprechenTranscripts).length > 0)) {
      setGradingOpen(true);
      const weakTopics = evaluated.weakTopics.map((w) => w.topicEn);
      const aiRes = await gradeMockExamOpenAnswers(
        aiCredentials,
        { level: activeExam.level, appLang: lang, weakTopics },
        {
          exam: activeExam,
          schreibenDraft,
          sprechenAnswers: activeExam.sprechen.map((sp) => ({
            id: sp.id,
            titleDe: sp.titleDe,
            transcript: sprechenTranscripts[sp.id] ?? '',
          })),
        }
      );
      setGradingOpen(false);
      if (aiRes.ok) {
        setAiOpenFeedback(aiRes.data);
        const modScores = {
          ...evaluated.moduleScores,
          schreiben: aiRes.data.schreibenScore,
          sprechen: aiRes.data.sprechenScore,
        };
        const total =
          modScores.hoeren + modScores.lesen + modScores.schreiben + modScores.sprechen;
        const written = modScores.hoeren + modScores.lesen + modScores.schreiben;
        const passed =
          activeExam.level === 'A1'
            ? total >= 60
            : activeExam.level === 'A2'
            ? total >= 60 && written >= 45 && modScores.sprechen >= 15
            : modScores.hoeren >= 15 &&
              modScores.lesen >= 15 &&
              modScores.schreiben >= 15 &&
              modScores.sprechen >= 15;
        evaluated = {
          ...evaluated,
          moduleScores: modScores,
          totalScore: total,
          passed,
          gradeDe: getGoetheGrade(activeExam.level, total, passed),
        };
      }
    }

    clearExamSnapshot();
    setSavedExam(null);
    setLastResult(evaluated);
    setExamPhase('report');
    onSaveAttempt(evaluated);
  };

  const playHoerenPart = async (itemId: string, lines: string[], playLimit: number) => {
    const used = hoerenPlays[itemId] ?? 0;
    if (playingId === itemId) {
      await stopSpeaking();
      setPlayingId(null);
      return;
    }
    if (used >= playLimit) return;
    setHoerenPlays((prev) => ({ ...prev, [itemId]: used + 1 }));
    setPlayingId(itemId);
    await speakDialogueSequence(lines, 'normal');
    setPlayingId(null);
  };

  const levelHistory = (progress.mockExams ?? [])
    .filter((m) => m.level === selectedLevel)
    .slice(0, 5);

  const wordCount = schreibenDraft.trim() ? schreibenDraft.trim().split(/\s+/).length : 0;

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0 }}>
            {t(lang, 'পরীক্ষা মোড ও টিপস (Exam Mode)', 'Exam Mode & Tips')}
          </h2>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.9rem' }}>
            {t(
              lang,
              'Goethe / telc / DTZ ফরম্যাটে পূর্ণাঙ্গ সময়ভিত্তিক মক পরীক্ষা ও পাস পূর্বাভাস।',
              'Official Goethe / telc / DTZ timed mock exams with pass prediction & weak topics.'
            )}
          </p>
        </div>

        <div className="row-wrap">
          {(['A1', 'A2', 'B1'] as CEFRLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`pill-btn ${selectedLevel === lvl ? 'active' : ''}`}
              disabled={examPhase === 'running'}
              onClick={() => {
                setSelectedLevel(lvl);
                setExamPhase('intro');
                setLastResult(null);
              }}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Mode Switch */}
      {examPhase !== 'running' && (
        <div className="row-wrap">
          <button
            type="button"
            className={`pill-btn ${viewMode === 'mock' ? 'active' : ''}`}
            onClick={() => setViewMode('mock')}
          >
            <GraduationCap size={16} />
            {t(lang, `${selectedLevel} মক পরীক্ষা`, `${selectedLevel} Mock Exam`)}
          </button>
          <button
            type="button"
            className={`pill-btn ${viewMode === 'tips' ? 'active' : ''}`}
            onClick={() => setViewMode('tips')}
          >
            <Lightbulb size={16} />
            {t(lang, `${selectedLevel} পরীক্ষার নিয়ম ও টিপস`, `${selectedLevel} Exam Tips`)}
          </button>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 1: EXAM TIPS & FORMAT PER LEVEL */}
      {/* ======================================================= */}
      {viewMode === 'tips' && activeGuide && (
        <div className="stack-md">
          <div className="card stack-sm" style={{ borderColor: 'var(--primary)' }}>
            <h3 style={{ margin: 0 }}>{activeGuide.examTitleDe}</h3>
            <p style={{ margin: 0, fontWeight: 600, color: 'var(--success)' }}>
              {t(lang, activeGuide.passingRuleBn, activeGuide.passingRuleEn)}
            </p>
          </div>

          <div className="grid-2">
            {activeGuide.tips.map((sec) => (
              <div key={sec.moduleDe} className="card stack-sm">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <h4 style={{ margin: 0, fontSize: '1.08rem' }}>{sec.moduleDe}</h4>
                  <span className="article-badge article-der">
                    {t(lang, sec.durationBn, sec.durationEn)} • {sec.weightPoints} {t(lang, 'নম্বর', 'pts')}
                  </span>
                </div>

                <div>
                  <strong style={{ fontSize: '0.88rem' }}>
                    {t(lang, 'পরীক্ষার কাঠামো:', 'Exam Structure:')}
                  </strong>
                  <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.2rem', fontSize: '0.88rem' }}>
                    {(lang === 'bn' ? sec.partsBn : sec.partsEn).map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="dialogue-bubble" style={{ fontSize: '0.86rem' }}>
                  <strong>
                    {t(lang, 'পরীক্ষকেরা কী দেখেন (গোপন কৌশল):', 'What Examiners Expect:')}
                  </strong>
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                    {(lang === 'bn' ? sec.examinerExpectsBn : sec.examinerExpectsEn).map((ex) => (
                      <li key={ex}>{ex}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 2A: MOCK EXAM INTRO */}
      {/* ======================================================= */}
      {viewMode === 'mock' && examPhase === 'intro' && activeExam && (
        <div className="stack-md">
          {savedExam && resumableExam && (
            <div className="card stack-sm" style={{ borderColor: 'var(--primary)' }}>
              <strong>{t(lang, 'অসমাপ্ত পরীক্ষা পাওয়া গেছে', 'Unfinished exam found')}</strong>
              <span className="muted">
                {resumableExam.level} · {t(lang, 'আপনার উত্তরগুলো সংরক্ষিত আছে। টাইমার থামানো অবস্থায় শুরু হবে।', 'Your answers are saved. It resumes with the timer paused.')}
              </span>
              <div className="row-wrap">
                <button type="button" className="btn-primary" onClick={resumeExam}>
                  {t(lang, 'চালিয়ে যান', 'Resume')}
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    clearExamSnapshot();
                    setSavedExam(null);
                  }}
                >
                  {t(lang, 'বাদ দিন', 'Discard')}
                </button>
              </div>
            </div>
          )}
          <div
            className="card stack-md"
            style={{
              borderColor: 'var(--primary)',
              background: 'linear-gradient(135deg, var(--surface) 0%, var(--primary-soft) 150%)',
            }}
          >
            <div>
              <span className="article-badge article-das">{activeExam.level} OFFICIAL FORMAT</span>
              <h3 style={{ margin: '0.4rem 0 0.25rem' }}>{activeExam.titleDe}</h3>
              <p className="muted" style={{ margin: 0 }}>
                {t(lang, activeExam.titleBn, activeExam.titleEn)}
              </p>
            </div>

            <div className="grid-2">
              <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="row-wrap">
                  <Headphones size={16} color="var(--primary)" /> <strong>Hören</strong>
                </span>
                <span>{activeExam.durationsMinutes.hoeren} {t(lang, 'মিনিট • ২৫ নম্বর', 'min • 25 pts')}</span>
              </div>
              <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="row-wrap">
                  <BookOpen size={16} color="var(--success)" /> <strong>Lesen</strong>
                </span>
                <span>{activeExam.durationsMinutes.lesen} {t(lang, 'মিনিট • ২৫ নম্বর', 'min • 25 pts')}</span>
              </div>
              <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="row-wrap">
                  <PenTool size={16} color="var(--danger)" /> <strong>Schreiben</strong>
                </span>
                <span>{activeExam.durationsMinutes.schreiben} {t(lang, 'মিনিট • ২৫ নম্বর', 'min • 25 pts')}</span>
              </div>
              <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="row-wrap">
                  <Mic size={16} color="var(--accent)" /> <strong>Sprechen</strong>
                </span>
                <span>{activeExam.durationsMinutes.sprechen} {t(lang, 'মিনিট • ২৫ নম্বর', 'min • 25 pts')}</span>
              </div>
            </div>

            <div className="row-wrap">
              <button type="button" className="btn-primary" onClick={startMockExam}>
                <Play size={17} />
                {t(lang, `${selectedLevel} মক পরীক্ষা শুরু করুন`, `Start ${selectedLevel} Mock Exam`)}
              </button>
              {hasKey && (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={generatingExam}
                  onClick={() => void handleGenerateAiExam()}
                >
                  <Sparkles size={16} />
                  {generatingExam
                    ? t(lang, 'নতুন পরীক্ষা তৈরি হচ্ছে...', 'Generating Exam...')
                    : t(lang, 'AI দিয়ে নতুন পরীক্ষা তৈরি করুন', 'Generate AI Mock Exam')}
                </button>
              )}
              <button type="button" className="btn-secondary" onClick={() => setViewMode('tips')}>
                <Lightbulb size={16} />
                {t(lang, 'আগে পরীক্ষার টিপস দেখুন', 'Read Exam Tips First')}
              </button>
            </div>

            {levelAiExams.length > 0 && (
              <div className="row-wrap">
                <button
                  type="button"
                  className={`pill-btn ${!selectedAiExamId ? 'active' : ''}`}
                  onClick={() => setSelectedAiExamId(null)}
                >
                  {t(lang, 'বিল্ট-ইন পরীক্ষা', 'Built-in Exam')}
                </button>
                {levelAiExams.map((ae, idx) => (
                  <button
                    key={ae.id}
                    type="button"
                    className={`pill-btn ${selectedAiExamId === ae.id ? 'active' : ''}`}
                    onClick={() => setSelectedAiExamId(ae.id)}
                  >
                    <Sparkles size={13} />
                    AI #{idx + 1}
                  </button>
                ))}
              </div>
            )}

            {aiExamError && (
              <div style={{ color: 'var(--danger)', fontWeight: 600, fontSize: '0.86rem' }}>
                {aiExamError}
              </div>
            )}

            {isAiGeneratedExam && (
              <AIDisclaimerBar lang={lang} feature="mock_exam_generator" snippet={activeExam.titleDe} />
            )}
          </div>

          {levelHistory.length > 0 && (
            <div className="card stack-sm">
              <strong>{t(lang, `আগের ${selectedLevel} ফলাফল:`, `Previous ${selectedLevel} Attempts:`)}</strong>
              {levelHistory.map((att) => (
                <div
                  key={att.id}
                  className="dialogue-bubble row-wrap"
                  style={{ justifyContent: 'space-between' }}
                >
                  <div>
                    <strong>{att.totalScore} / 100</strong> • {att.gradeDe}
                  </div>
                  <span
                    className="article-badge"
                    style={{
                      background: att.passed ? 'var(--success-soft)' : 'var(--danger-soft)',
                      color: att.passed ? 'var(--success)' : 'var(--danger)',
                      borderColor: att.passed ? 'var(--success)' : 'var(--danger)',
                    }}
                  >
                    {att.passed ? t(lang, 'উত্তীর্ণ (Passed)', 'Passed') : t(lang, 'অকৃতকার্য', 'Not Passed')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 2B: TIMED MOCK EXAM RUNNER */}
      {/* ======================================================= */}
      {viewMode === 'mock' && examPhase === 'running' && activeExam && (
        <div className="stack-md">
          {/* Exam Sticky Header / Timer */}
          <div className="card stack-sm" style={{ borderColor: 'var(--primary)' }}>
            {secondsLeft === 0 && section === 'sprechen' && (
              <p style={{ color: 'var(--danger)', margin: 0 }}>
                {t(lang, 'সময় শেষ! এখন পরীক্ষা জমা দিন।', "Time is up! Please submit the exam now.")}
              </p>
            )}
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <strong>{activeExam.titleDe}</strong>
              <div className="row-wrap">
                <span
                  className="pill-btn active"
                  style={{
                    background: secondsLeft < 120 ? 'var(--danger)' : 'var(--primary)',
                    borderColor: secondsLeft < 120 ? 'var(--danger)' : 'var(--primary)',
                  }}
                >
                  <Clock size={14} />
                  <span>{formatCountdown(secondsLeft)}</span>
                </span>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => setTimerPaused((p) => !p)}
                >
                  {timerPaused ? t(lang, 'চালান', 'Resume') : t(lang, 'বিরতি', 'Pause')}
                </button>
              </div>
            </div>

            <div className="row-wrap">
              {SECTION_ORDER.map((key, idx) => (
                <button
                  key={key}
                  type="button"
                  className={`pill-btn ${section === key ? 'active' : ''}`}
                  onClick={() => switchSection(key)}
                >
                  {idx + 1}. {key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 1: HÖREN */}
          {section === 'hoeren' && (
            <div className="stack-md">
              {activeExam.hoeren.map((h) => {
                const used = hoerenPlays[h.id] ?? 0;
                const exhausted = used >= h.playLimit && playingId !== h.id;
                return (
                  <div key={h.id} className="card stack-sm">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <span className="article-badge article-der">{h.partLabelDe}</span>
                        <h4 style={{ margin: '0.35rem 0 0' }}>{t(lang, h.titleBn, h.titleEn)}</h4>
                      </div>
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={exhausted}
                        style={{ padding: '0.45rem 0.9rem', fontSize: '0.86rem' }}
                        onClick={() =>
                          void playHoerenPart(
                            h.id,
                            h.audioLines.map((l) => l.de),
                            h.playLimit
                          )
                        }
                      >
                        {playingId === h.id ? <Square size={14} /> : <Play size={14} />}
                        {playingId === h.id
                          ? t(lang, 'থামান', 'Stop')
                          : t(
                              lang,
                              `অডিও শুনুন (${used}/${h.playLimit})`,
                              `Play Audio (${used}/${h.playLimit})`
                            )}
                      </button>
                    </div>

                    {h.questions.map((q) => (
                      <div key={q.id} className="dialogue-bubble stack-sm">
                        <div style={{ fontWeight: 700 }}>{q.promptDe}</div>
                        <div className="muted" style={{ fontSize: '0.86rem' }}>
                          {t(lang, q.promptBn, q.promptEn)}
                        </div>
                        <div className="row-wrap">
                          {q.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              className={`pill-btn ${hoerenAnswers[q.id] === opt ? 'active' : ''}`}
                              onClick={() =>
                                setHoerenAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}

              <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn-primary" onClick={() => switchSection('lesen')}>
                  {t(lang, 'পরবর্তী অংশ: Lesen →', 'Next Section: Lesen →')}
                </button>
              </div>
            </div>
          )}

          {/* SECTION 2: LESEN */}
          {section === 'lesen' && (
            <div className="stack-md">
              {activeExam.lesen.map((l) => (
                <div key={l.id} className="card stack-sm">
                  <span className="article-badge article-das" style={{ alignSelf: 'flex-start' }}>
                    {l.partLabelDe}
                  </span>
                  <h4 style={{ margin: '0.2rem 0' }}>{l.passageTitleDe}</h4>
                  <div className="dialogue-bubble" style={{ whiteSpace: 'pre-line', lineHeight: 1.65 }}>
                    {l.passageDe}
                  </div>

                  {l.questions.map((q) => (
                    <div key={q.id} className="stack-sm" style={{ paddingTop: '0.4rem' }}>
                      <div style={{ fontWeight: 700 }}>{q.promptDe}</div>
                      <div className="muted" style={{ fontSize: '0.85rem' }}>
                        {t(lang, q.promptBn, q.promptEn)}
                      </div>
                      <div className="row-wrap">
                        {q.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`pill-btn ${lesenAnswers[q.id] === opt ? 'active' : ''}`}
                            onClick={() =>
                              setLesenAnswers((prev) => ({ ...prev, [q.id]: opt }))
                            }
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <button type="button" className="btn-secondary" onClick={() => switchSection('hoeren')}>
                  ← Hören
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => switchSection('schreiben')}
                >
                  {t(lang, 'পরবর্তী অংশ: Schreiben →', 'Next Section: Schreiben →')}
                </button>
              </div>
            </div>
          )}

          {/* SECTION 3: SCHREIBEN */}
          {section === 'schreiben' && (
            <div className="card stack-md">
              <div>
                <span className="article-badge article-der">
                  {activeExam.schreiben.register === 'formal' ? 'Formell (Sie)' : 'Informell (du)'}
                </span>
                <h3 style={{ margin: '0.35rem 0 0.2rem' }}>{activeExam.schreiben.titleDe}</h3>
                <p style={{ margin: '0 0 0.3rem', fontWeight: 600 }}>
                  {activeExam.schreiben.situationDe}
                </p>
                <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                  {t(lang, activeExam.schreiben.situationBn, activeExam.schreiben.situationEn)}
                </p>
              </div>

              <div className="dialogue-bubble stack-sm">
                <strong>
                  {t(
                    lang,
                    `অবশ্যই নিচের সব বুলেট পয়েন্ট (Leitpunkte) লিখুন (ন্যূনতম ${activeExam.schreiben.minWords} শব্দ):`,
                    `Cover all bullet points below (min ${activeExam.schreiben.minWords} words):`
                  )}
                </strong>
                <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                  {activeExam.schreiben.leitpunkte.map((lp) => {
                    const hit = lp.keywords.some((kw) =>
                      schreibenDraft.toLowerCase().includes(kw.toLowerCase())
                    );
                    return (
                      <li key={lp.de} style={{ color: hit ? 'var(--success)' : 'inherit' }}>
                        {hit ? '✓ ' : '• '}
                        <strong>{lp.de}</strong> — {t(lang, lp.bn, lp.en)}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <textarea
                rows={8}
                value={schreibenDraft}
                onChange={(e) => setSchreibenDraft(e.target.value)}
                placeholder={t(
                  lang,
                  'এখানে জার্মান ভাষায় আপনার চিঠি/ইমেইল লিখুন...',
                  'Write your German email/letter here...'
                )}
                style={{
                  width: '100%',
                  padding: '0.8rem',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                  color: 'var(--text)',
                  fontFamily: 'inherit',
                  fontSize: '1rem',
                }}
              />

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="muted" style={{ fontSize: '0.86rem' }}>
                  {t(lang, 'শব্দসংখ্যা:', 'Word count:')} <strong>{wordCount}</strong> /{' '}
                  {activeExam.schreiben.minWords}
                </span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => switchSection('lesen')}
                  >
                    ← Lesen
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => switchSection('sprechen')}
                  >
                    {t(lang, 'পরবর্তী অংশ: Sprechen →', 'Next Section: Sprechen →')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: SPRECHEN */}
          {section === 'sprechen' && (
            <div className="stack-md">
              {activeExam.sprechen.map((sp) => {
                const checks = sprechenChecklists[sp.id] ?? sp.checklistBn.map(() => false);
                const speechPct = sprechenScores[sp.id];

                return (
                  <div key={sp.id} className="card stack-sm">
                    <span className="article-badge article-der" style={{ alignSelf: 'flex-start' }}>
                      {sp.mode.toUpperCase()}
                    </span>
                    <h4 style={{ margin: '0.2rem 0' }}>{sp.titleDe}</h4>
                    <div className="muted" style={{ fontSize: '0.88rem' }}>
                      {t(lang, sp.titleBn, sp.titleEn)}
                    </div>
                    <div className="row-wrap">
                      {sp.promptsDe.map((p) => (
                        <span key={p} className="pill-btn" style={{ cursor: 'default' }}>
                          {p}
                        </span>
                      ))}
                    </div>

                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={listeningPromptId === sp.id}
                        style={{ padding: '0.45rem 0.9rem', fontSize: '0.86rem' }}
                        onClick={async () => {
                          setListeningPromptId(sp.id);
                          const res = await listenGermanSpeech();
                          setListeningPromptId(null);
                          if (res.transcript) {
                            setSprechenTranscripts((prev) => ({
                              ...prev,
                              [sp.id]: res.transcript,
                            }));
                            const sc = scorePronunciation(sp.sampleExpectedDe, res.transcript);
                            setSprechenScores((prev) => ({ ...prev, [sp.id]: sc.score }));
                          }
                        }}
                      >
                        <Mic size={15} />
                        {listeningPromptId === sp.id
                          ? t(lang, 'শুনছি...', 'Listening...')
                          : t(lang, 'মাইকে উত্তর বলুন', 'Record Answer')}
                      </button>

                      {speechPct !== undefined && (
                        <span className="article-badge article-das">
                          {t(lang, 'উচ্চারণ মিল:', 'Match:')} {speechPct}%
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      value={sprechenTranscripts[sp.id] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSprechenTranscripts((prev) => ({ ...prev, [sp.id]: val }));
                        if (val.trim()) {
                          const sc = scorePronunciation(sp.sampleExpectedDe, val);
                          setSprechenScores((prev) => ({ ...prev, [sp.id]: sc.score }));
                        }
                      }}
                      placeholder={t(
                        lang,
                        'অথবা আপনার জার্মান উত্তর এখানে লিখে যাচাই করুন...',
                        'Or type your spoken response here to score...'
                      )}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-alt)',
                        color: 'var(--text)',
                      }}
                    />

                    <div className="dialogue-bubble stack-sm">
                      <strong style={{ fontSize: '0.86rem' }}>
                        {t(
                          lang,
                          'স্ব-মূল্যায়ন চেকলিস্ট (যেগুলো বলেছেন সেগুলোতে টিক দিন):',
                          'Self-Evaluation Checklist (check what you covered):'
                        )}
                      </strong>
                      {(lang === 'bn' ? sp.checklistBn : sp.checklistEn).map((label, cIdx) => (
                        <label
                          key={label}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(checks[cIdx])}
                            onChange={(e) => {
                              const next = [...checks];
                              next[cIdx] = e.target.checked;
                              setSprechenChecklists((prev) => ({ ...prev, [sp.id]: next }));
                            }}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => switchSection('schreiben')}
                >
                  ← Schreiben
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={gradingOpen}
                  onClick={() => void finishMockExam()}
                >
                  <FileCheck2 size={17} />
                  {gradingOpen
                    ? t(lang, 'AI মূল্যায়ন হচ্ছে...', 'Grading Open Answers...')
                    : t(lang, 'পরীক্ষা জমা দিন ও ফলাফল দেখুন', 'Submit Exam & Get Prediction')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB 2C: POST-EXAM REPORT (PASS PREDICTION + WEAK TOPICS) */}
      {/* ======================================================= */}
      {viewMode === 'mock' && examPhase === 'report' && lastResult && activeExam && (
        <div className="stack-md">
          {aiOpenFeedback && (
            <div className="card stack-sm" style={{ borderColor: 'var(--primary)' }}>
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <strong>{t(lang, 'AI ওপেন-উত্তর পরীক্ষক মূল্যায়ন', 'AI Open-Answer Feedback')}</strong>
                <span className="article-badge article-das">
                  {t(lang, 'আনুমানিক স্কোর — সরকারি পরীক্ষার নম্বর নয়', 'Estimate, not official')}
                </span>
              </div>
              <div className="dialogue-bubble">
                <strong>Schreiben ({lastResult.moduleScores.schreiben}/25): </strong>
                {t(lang, aiOpenFeedback.schreibenFeedbackBn, aiOpenFeedback.schreibenFeedbackEn)}
              </div>
              <div className="dialogue-bubble">
                <strong>Sprechen ({lastResult.moduleScores.sprechen}/25): </strong>
                {t(lang, aiOpenFeedback.sprechenFeedbackBn, aiOpenFeedback.sprechenFeedbackEn)}
                <div className="muted" style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
                  <em>
                    {t(
                      lang,
                      'উচ্চারণ (আনুমানিক — ট্রান্সক্রিপ্ট ভিত্তিক):',
                      'Pronunciation (approximate, transcript-based):'
                    )}
                  </em>{' '}
                  {t(lang, aiOpenFeedback.pronunciationNotesBn, aiOpenFeedback.pronunciationNotesEn)}
                </div>
              </div>
              <AIDisclaimerBar lang={lang} feature="mock_exam_grader" snippet={aiOpenFeedback.schreibenFeedbackEn} />
            </div>
          )}
          <div
            className="card stack-md"
            style={{
              borderColor: lastResult.passed ? 'var(--success)' : 'var(--danger)',
              background: lastResult.passed ? 'var(--success-soft)' : 'var(--danger-soft)',
            }}
          >
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div className="row-wrap">
                {lastResult.passed ? (
                  <CheckCircle2 size={28} color="var(--success)" />
                ) : (
                  <XCircle size={28} color="var(--danger)" />
                )}
                <div>
                  <h3 style={{ margin: 0 }}>
                    {lastResult.passed
                      ? t(lang, 'পূর্বাভাস: আপনি পরীক্ষায় পাস করবেন!', 'Prediction: Likely PASS!')
                      : t(
                          lang,
                          'পূর্বাভাস: এখনো পাসের নিচে — আরও অনুশীলন দরকার',
                          'Prediction: Needs More Practice Before Exam'
                        )}
                  </h3>
                  <div className="muted" style={{ fontSize: '0.9rem' }}>
                    {lastResult.level} • {t(lang, 'গ্রেড:', 'Grade:')} <strong>{lastResult.gradeDe}</strong>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800 }}>
                {lastResult.totalScore} / 100
              </div>
            </div>
          </div>

          {/* 4 Module Breakdown */}
          <div className="card stack-sm">
            <div className="row-wrap">
              <Award size={18} color="var(--primary)" />
              <strong>{t(lang, 'মডিউল অনুযায়ী নম্বর (প্রতিটি ২৫ নম্বরে)', 'Scores by Module (out of 25 each)')}</strong>
            </div>

            <div className="grid-2">
              {(
                [
                  ['Hören', lastResult.moduleScores.hoeren],
                  ['Lesen', lastResult.moduleScores.lesen],
                  ['Schreiben', lastResult.moduleScores.schreiben],
                  ['Sprechen', lastResult.moduleScores.sprechen],
                ] as Array<[string, number]>
              ).map(([modName, sc]) => {
                const pct = Math.round((sc / 25) * 100);
                return (
                  <div key={modName} className="dialogue-bubble stack-sm">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <strong>{modName}</strong>
                      <strong>
                        {sc} / 25 ({pct}%)
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${pct}%`,
                          background: pct >= 60 ? 'var(--success)' : 'var(--danger)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weak Topics List */}
          <div className="card stack-sm">
            <div className="row-wrap">
              <AlertTriangle
                size={18}
                color={lastResult.weakTopics.length > 0 ? 'var(--accent)' : 'var(--success)'}
              />
              <strong>
                {t(lang, 'দুর্বল বিষয় ও পুনরায় অনুশীলনের তালিকা:', 'Weak Topics to Strengthen:')}
              </strong>
            </div>

            {lastResult.weakTopics.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                {t(
                  lang,
                  'চমৎকার! কোনো দুর্বল অধ্যায় ধরা পড়েনি — আপনি আসল পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত।',
                  'Excellent! No weak topics flagged — you are ready for the official exam.'
                )}
              </p>
            ) : (
              <div className="stack-sm">
                {lastResult.weakTopics.map((wt) => (
                  <div
                    key={`${wt.recommendedUnitId}-${wt.topicEn}`}
                    className="dialogue-bubble row-wrap"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <div>
                      <strong>{t(lang, wt.topicBn, wt.topicEn)}</strong>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {t(lang, 'ভুল হয়েছে:', 'Missed:')} {wt.missedCount} •{' '}
                        {t(lang, 'প্রস্তাবিত পাঠ:', 'Recommended:')} {wt.recommendedUnitId.toUpperCase()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ padding: '0.4rem 0.85rem', fontSize: '0.84rem' }}
                      onClick={() => onOpenUnit(wt.recommendedUnitId)}
                    >
                      {t(lang, 'অনুশীলন করুন', 'Practice Unit')}
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="row-wrap" style={{ marginTop: '0.3rem' }}>
              <button type="button" className="btn-primary" onClick={startMockExam}>
                <RotateCcw size={15} />
                {t(lang, 'আবার মক পরীক্ষা দিন', 'Retake Mock Exam')}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setExamPhase('intro')}
              >
                {t(lang, 'পরীক্ষা তালিকায় ফিরুন', 'Back to Exam Overview')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
