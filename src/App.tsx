import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import {
  BarChart3,
  BookOpen,
  Compass,
  Globe2,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { CEFRLevel, ExerciseItem, VocabWord } from './types/content';
import type { SkillKey, UserProgressState, UserSettings } from './types/progress';
import {
  DEFAULT_GEMINI_MODEL,
  loadGeminiCredentials,
  normalizeModelName,
  removeGeminiApiKey,
  saveGeminiApiKey,
  saveGeminiModel,
} from './ai/keyStore';
import type { AICredentials } from './ai';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadProgress,
  loadSettings,
  resetAllProgress,
  saveProgress,
  saveSettings,
} from './services/storage';
import { loadSyllabus, type LoadedSyllabus } from './services/contentLoader';
import { mergeProgressStates, stableStringify, subscribeGoogleAuth, syncProgressToCloud } from './services/cloudSync';
import {
  createInitialCard,
  recordMistake,
  resolveMistake,
  reviewSRSCard,
  type ReviewQuality,
} from './engine/sm2';
import { classifyMistake } from './engine/feedback';
import { appendEvent } from './engine/learningEvents';
import type { MistakeCategory, NewLearningEvent } from './types/learning';
import { logStudyProgress } from './engine/dailyPlan';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PathScreen } from './screens/PathScreen';
import { SkillsScreen } from './screens/SkillsScreen';
import { UnitPlayerScreen } from './screens/UnitPlayerScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { GrammarScreen } from './screens/GrammarScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ExamScreen } from './screens/ExamScreen';
import { AITutorScreen } from './screens/AITutorScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { t } from './i18n/labels';

type NavTab = 'home' | 'path' | 'skills' | 'review' | 'grammar' | 'progress' | 'exam' | 'ai' | 'settings' | 'explore';

export function App() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syllabus, setSyllabus] = useState<LoadedSyllabus | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [aiCredentials, setAiCredentials] = useState<AICredentials>({
    apiKey: '',
    model: DEFAULT_GEMINI_MODEL,
  });
  const [progress, setProgress] = useState<UserProgressState>(DEFAULT_PROGRESS);

  const [tab, setTab] = useState<NavTab>('home');
  const [pathLevel, setPathLevel] = useState<CEFRLevel>('A1');
  const [reviewCategory, setReviewCategory] = useState<MistakeCategory | 'all'>('all');
  const [reviewSubTab, setReviewSubTab] = useState<'srs' | 'mistakes' | 'wordlist' | 'quiz' | 'session'>('srs');
  const [activeSkill, setActiveSkill] = useState<SkillKey>('hoeren');
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadSettings(), loadProgress(), loadSyllabus(), loadGeminiCredentials()])
      .then(([loadedSettings, loadedProgress, loadedSyllabus, loadedCreds]) => {
        if (!mounted) return;
        setSettings(loadedSettings);
        setAiCredentials(loadedCreds);
        setPathLevel(loadedSettings.startLevel);
        setProgress(loadedProgress);
        setSyllabus(loadedSyllabus);
        setReady(true);
      })
      .catch((err) => {
        if (!mounted) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load Wortweg');
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-font-scale', settings.fontScale);
    document.documentElement.lang = settings.language;
  }, [settings.fontScale, settings.language, settings.theme]);

  const updateSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  };

  const updateProgress = (updater: (prev: UserProgressState) => UserProgressState) => {
    setProgress((prev) => {
      const next = updater(prev);
      void saveProgress(next);
      return next;
    });
  };

  // Automatic cloud sync: only when already signed in, online, and the data really changed.
  const settingsRef = useRef(settings);
  const progressRef = useRef(progress);
  const aiCredentialsRef = useRef(aiCredentials);
  const lastSyncedJson = useRef<string | null>(null);
  const signedIn = useRef(false);
  const syncing = useRef(false);
  useEffect(() => {
    settingsRef.current = settings;
    progressRef.current = progress;
    aiCredentialsRef.current = aiCredentials;
  }, [settings, progress, aiCredentials]);

  useEffect(() => {
    if (!ready || !settings.onboardingCompleted) return;
    const unsub = subscribeGoogleAuth(settings, (user) => {
      signedIn.current = Boolean(user);
    });
    return () => unsub();
  }, [ready, settings]);

  useEffect(() => {
    if (!ready) return;
    const run = async () => {
      if (!signedIn.current || syncing.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const json = stableStringify(progressRef.current);
      if (json === lastSyncedJson.current) return;
      syncing.current = true;
      try {
        const res = await syncProgressToCloud(settingsRef.current, progressRef.current);
        if (res.ok && res.mergedProgress) {
          const merged = res.mergedProgress;
          // Compare with sorted keys, otherwise key order alone would trigger a sync every 30 seconds forever.
          const next = stableStringify(mergeProgressStates(progressRef.current, merged));
          lastSyncedJson.current = next;
          if (next !== json) {
            updateProgress((prev) => mergeProgressStates(prev, merged));
          }
          updateSettings({ lastSyncedAt: res.syncedAt ?? Date.now() });
        }
      } finally {
        syncing.current = false;
      }
    };
    const id = window.setTimeout(() => void run(), 30000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, progress]);

  const logEvent = (event: NewLearningEvent) => {
    updateProgress((prev) => ({ ...prev, events: appendEvent(prev.events, event) }));
  };

  const answerWord = (wordId: string, correct: boolean) => {
    updateProgress((prev) => {
      const logged = {
        ...logStudyProgress(prev, { xp: correct ? 2 : 0, minutes: 0, words: 1 }),
      };
      const hadHistory = (logged.srsCards[wordId]?.repetitions ?? 0) > 0;
      logged.events = appendEvent(logged.events, {
        type: !correct && hadHistory ? 'vocabulary_forgotten' : 'vocabulary_reviewed',
        skill: 'vocab',
        itemId: wordId,
        correct,
      });
      const card = logged.srsCards[wordId];
      // A miss always reschedules the word soon; a hit only counts when the card was due.
      if (!card || (correct && card.dueAt > Date.now())) return logged;
      const updated = reviewSRSCard(card, correct ? 'good' : 'again');
      return { ...logged, srsCards: { ...logged.srsCards, [wordId]: updated } };
    });
  };

  const vocabByUnit = useMemo(() => {
    const map = new Map<string, VocabWord[]>();
    if (!syllabus) return map;
    for (const w of syllabus.allVocab) {
      const arr = map.get(w.unitId) ?? [];
      arr.push(w);
      map.set(w.unitId, arr);
    }
    return map;
  }, [syllabus]);

  const activeUnit = useMemo(
    () => syllabus?.allUnits.find((u) => u.id === activeUnitId) ?? null,
    [activeUnitId, syllabus]
  );

  const backState = useRef({ activeUnitId, tab });
  useEffect(() => {
    backState.current = { activeUnitId, tab };
  }, [activeUnitId, tab]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    let cancelled = false;
    void CapApp.addListener('backButton', () => {
      const { activeUnitId: unit, tab: current } = backState.current;
      if (unit) setActiveUnitId(null);
      else if (current !== 'home') setTab('home');
      else void CapApp.minimizeApp();
    }).then((h) => {
      if (cancelled) void h.remove();
      else handle = h;
    });
    return () => {
      cancelled = true;
      if (handle) void handle.remove();
    };
  }, []);

  if (!ready) {
    return (
      <div style={{ padding: '3rem 1rem', textAlign: 'center' }}>
        <h2>Wortweg</h2>
        <p className="muted">লোড হচ্ছে... / Loading...</p>
      </div>
    );
  }

  if (loadError || !syllabus) {
    return (
      <div style={{ padding: '2rem 1rem', maxWidth: '520px', margin: '0 auto' }}>
        <div className="card stack-sm">
          <h2 style={{ margin: 0 }}>Wortweg</h2>
          <p style={{ color: 'var(--danger)' }}>{loadError ?? 'Syllabus unavailable'}</p>
          <button className="btn-primary" type="button" onClick={() => window.location.reload()}>
            আবার চেষ্টা করুন / Retry
          </button>
        </div>
      </div>
    );
  }

  if (!settings.onboardingCompleted) {
    return (
      <OnboardingScreen
        settings={settings}
        questions={syllabus.placementQuestions}
        onChangeLanguage={(language) => updateSettings({ language })}
        onComplete={(startLevel: CEFRLevel, dailyGoalMinutes: number) => {
          updateSettings({
            onboardingCompleted: true,
            startLevel,
            dailyGoalMinutes,
            weeklyGoalMinutes: dailyGoalMinutes * 7,
          });
          setPathLevel(startLevel);
        }}
      />
    );
  }

  const lang = settings.language;

  const bottomNavItems: Array<{ id: NavTab; labelBn: string; labelEn: string; icon: typeof Home }> = [
    { id: 'home', labelBn: 'আজ', labelEn: 'Today', icon: Home },
    { id: 'path', labelBn: 'পাঠ', labelEn: 'Units', icon: Layers },
    { id: 'skills', labelBn: 'দক্ষতা', labelEn: 'Skills', icon: Headphones },
    { id: 'exam', labelBn: 'পরীক্ষা', labelEn: 'Exam', icon: GraduationCap },
    { id: 'ai', labelBn: 'AI টিউটর', labelEn: 'AI Tutor', icon: Sparkles },
    { id: 'review', labelBn: 'রিভিশন', labelEn: 'Review', icon: RotateCcw },
  ];

  const railNavItems: Array<{ id: NavTab; labelBn: string; labelEn: string; icon: typeof Home }> = [
    { id: 'home', labelBn: 'আজ', labelEn: 'Today', icon: Home },
    { id: 'path', labelBn: 'পাঠ', labelEn: 'Units', icon: Layers },
    { id: 'skills', labelBn: 'দক্ষতা', labelEn: 'Skills', icon: Headphones },
    { id: 'exam', labelBn: 'মক পরীক্ষা', labelEn: 'Exam Mode', icon: GraduationCap },
    { id: 'ai', labelBn: 'AI টিউটর', labelEn: 'AI Mode', icon: Sparkles },
    { id: 'review', labelBn: 'রিভিশন', labelEn: 'Review', icon: RotateCcw },
    { id: 'grammar', labelBn: 'ব্যাকরণ', labelEn: 'Grammar', icon: BookOpen },
    { id: 'progress', labelBn: 'অগ্রগতি', labelEn: 'Progress', icon: BarChart3 },
    { id: 'settings', labelBn: 'সেটিংস', labelEn: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-mark">
          <Compass size={22} />
          <span>Wortweg</span>
          <span className="article-badge article-das brand-level">
            {settings.startLevel} • A1–B1
          </span>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className={`pill-btn ${tab === 'settings' && !activeUnit ? 'active' : ''}`}
            onClick={() => {
              setActiveUnitId(null);
              setTab('settings');
            }}
            aria-label={t(lang, 'সেটিংস', 'Settings')}
          >
            <Settings size={14} />
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'grammar' && !activeUnit ? 'active' : ''}`}
            onClick={() => {
              setActiveUnitId(null);
              setTab('grammar');
            }}
            aria-label="Open grammar glossary"
          >
            <BookOpen size={14} />
          </button>
          <button
            type="button"
            className={`pill-btn ${tab === 'progress' && !activeUnit ? 'active' : ''}`}
            onClick={() => {
              setActiveUnitId(null);
              setTab('progress');
            }}
            aria-label="Open progress dashboard"
          >
            <BarChart3 size={14} />
            <span>{progress.xp} XP</span>
          </button>
          <button
            type="button"
            className="pill-btn top-extra"
            onClick={() => updateSettings({ language: lang === 'bn' ? 'en' : 'bn' })}
            aria-label="Toggle language"
          >
            <Globe2 size={15} />
            <span className="pill-label">{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>
          <button
            type="button"
            className="pill-btn top-extra"
            onClick={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
            aria-label="Toggle theme"
          >
            {settings.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      <div className="shell-body">
        <aside className="tablet-rail" aria-label="Main navigation">
          {railNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !activeUnit;
            return (
              <button
                key={item.id}
                type="button"
                className={`rail-item ${active ? 'active' : ''}`}
                onClick={() => {
                  setActiveUnitId(null);
                  setTab(item.id);
                }}
              >
                <Icon size={18} />
                <span>{t(lang, item.labelBn, item.labelEn)}</span>
              </button>
            );
          })}
        </aside>

        <main className="main-content">
          {activeUnit ? (
            <UnitPlayerScreen
              unit={activeUnit}
              words={vocabByUnit.get(activeUnit.id) ?? []}
              glossary={syllabus.glossary}
              settings={settings}
              progress={progress}
              aiCredentials={aiCredentials}
              onOpenAISetup={() => {
                setActiveUnitId(null);
                setTab('ai');
              }}
              onExit={() => setActiveUnitId(null)}
              onEnrollWords={(wordIds) => {
                updateProgress((prev) => {
                  const nextCards = { ...prev.srsCards };
                  const now = Date.now();
                  const wordKey = (id: string) => {
                    const w = syllabus.allVocab.find((v) => v.id === id);
                    return w ? `${w.article ?? ''} ${w.word}`.trim().toLowerCase() : id;
                  };
                  const enrolled = new Set(Object.keys(nextCards).map(wordKey));
                  for (const id of wordIds) {
                    const key = wordKey(id);
                    if (!nextCards[id] && !enrolled.has(key)) {
                      enrolled.add(key);
                      nextCards[id] = createInitialCard(id, activeUnit.level, now);
                    }
                  }
                  return { ...prev, srsCards: nextCards };
                });
              }}
              onMarkTermSeen={(termId) => {
                updateProgress((prev) => {
                  if (prev.seenGrammarTerms.includes(termId)) return prev;
                  return { ...prev, seenGrammarTerms: [...prev.seenGrammarTerms, termId] };
                });
              }}
              onLearningEvent={logEvent}
              onPracticeCategory={(category) => {
                setActiveUnitId(null);
                setReviewCategory(category as MistakeCategory);
                setReviewSubTab('mistakes');
                setTab('review');
              }}
              onRecordMistake={(unitId: string, ex: ExerciseItem, userAnswer: string) => {
                updateProgress((prev) => ({
                  ...prev,
                  mistakes: recordMistake(prev.mistakes, unitId, ex, userAnswer),
                }));
              }}
              onCompleteUnitStep={(unitId, patch) => {
                updateProgress((prev) => {
                  const existing = prev.units[unitId] ?? {
                    unitId,
                    level: activeUnit.level,
                    wordsCompleted: false,
                    dialogueCompleted: false,
                    grammarCompleted: false,
                    exercisesScore: 0,
                    testScore: 0,
                    stars: 0,
                    completedAt: null,
                  };
                  const bestStars = Math.max(existing.stars, patch.stars ?? 0) as 0 | 1 | 2 | 3;
                  const updatedUnit = {
                    ...existing,
                    wordsCompleted: existing.wordsCompleted || Boolean(patch.wordsCompleted),
                    dialogueCompleted:
                      existing.dialogueCompleted || Boolean(patch.dialogueCompleted),
                    grammarCompleted:
                      existing.grammarCompleted || Boolean(patch.grammarCompleted),
                    exercisesScore: Math.max(existing.exercisesScore, patch.exercisesScore ?? 0),
                    testScore: Math.max(existing.testScore, patch.testScore ?? 0),
                    stars: bestStars,
                    completedAt:
                      bestStars > 0 ? existing.completedAt ?? Date.now() : existing.completedAt,
                  };
                  // Replays pay little XP: a step only pays in full the first time, or when the score improves.
                  const improved =
                    (patch.exercisesScore ?? 0) > existing.exercisesScore ||
                    (patch.testScore ?? 0) > existing.testScore ||
                    (patch.stars ?? 0) > existing.stars;
                  const firstTime =
                    (patch.wordsCompleted && !existing.wordsCompleted) ||
                    (patch.dialogueCompleted && !existing.dialogueCompleted) ||
                    (patch.grammarCompleted && !existing.grammarCompleted);
                  const xpFactor = firstTime || improved || patch.fullXp ? 1 : 0.2;
                  const withLog = logStudyProgress(prev, {
                    xp: Math.round((patch.xpDelta ?? 0) * xpFactor),
                    minutes: patch.minutesDelta ?? 0,
                    exercises: patch.exercisesDelta ?? 0,
                  });
                  return {
                    ...withLog,
                    units: {
                      ...withLog.units,
                      [unitId]: updatedUnit,
                    },
                  };
                });
              }}
            />
          ) : (
            <>
              {tab === 'home' && (
                <HomeScreen
                  settings={settings}
                  aiCredentials={aiCredentials}
                  progress={progress}
                  units={syllabus.allUnits}
                  onStartUnit={(id) => setActiveUnitId(id)}
                  onChangeDailyMinutes={(minutes) =>
                    updateSettings({ dailyGoalMinutes: minutes, weeklyGoalMinutes: minutes * 7 })
                  }
                  onNavigate={(nextTab, subTab, skill) => {
                    if (subTab) setReviewSubTab(subTab);
                    if (skill) setActiveSkill(skill);
                    setTab(nextTab);
                  }}
                />
              )}
              {tab === 'path' && (
                <PathScreen
                  key={pathLevel}
                  settings={settings}
                  progress={progress}
                  units={syllabus.allUnits}
                  initialLevel={pathLevel}
                  onSelectUnit={(id) => setActiveUnitId(id)}
                />
              )}
              {tab === 'skills' && (
                <SkillsScreen
                  key={activeSkill}
                  settings={settings}
                  aiCredentials={aiCredentials}
                  progress={progress}
                  skills={syllabus.allSkills}
                  initialSkill={activeSkill}
                  onRecordSkillProgress={(skill, scoreDelta, xpDelta, minutesDelta) => {
                    updateProgress((prev) => {
                      const logged = logStudyProgress(prev, {
                        xp: xpDelta,
                        minutes: minutesDelta,
                      });
                      const currentScore = logged.skills[skill];
                      const skillEvent: NewLearningEvent =
                        skill === 'sprechen'
                          ? { type: 'speaking_attempt_completed', skill: 'speaking' }
                          : skill === 'hoeren'
                          ? { type: 'listening_completed', skill: 'listening' }
                          : skill === 'lesen'
                          ? { type: 'reading_completed', skill: 'reading' }
                          : { type: 'writing_attempt_completed', skill: 'writing' };
                      return {
                        ...logged,
                        events: appendEvent(logged.events, skillEvent),
                        skills: {
                          ...logged.skills,
                          [skill]: Math.min(100, currentScore + scoreDelta),
                        },
                      };
                    });
                  }}
                  onOpenSettings={() => setTab('settings')}
                />
              )}
              {tab === 'explore' && (
                <ExploreScreen
                  settings={settings}
                  progress={progress}
                  vocab={syllabus.allVocab}
                  onQuizAnswer={(wordId, correct) => answerWord(wordId, correct)}
                  onStoryComplete={(score, total) => {
                    updateProgress((prev) =>
                      logStudyProgress(prev, { xp: 6 + score * 3, minutes: Math.max(2, total) })
                    );
                  }}
                />
              )}
              {tab === 'review' && (
                <ReviewScreen
                  key={reviewSubTab}
                  settings={settings}
                  progress={progress}
                  vocab={syllabus.allVocab}
                  initialTab={reviewSubTab}
                  initialCategory={reviewCategory}
                  onReviewCard={(wordId: string, quality: ReviewQuality) => {
                    updateProgress((prev) => {
                      const card = prev.srsCards[wordId];
                      if (!card) return prev;
                      const updatedCard = reviewSRSCard(card, quality);
                      const logged = logStudyProgress(prev, { xp: 5, minutes: 1, words: 1 });
                      return {
                        ...logged,
                        events: appendEvent(logged.events, {
                          type: quality === 'again' && card.repetitions > 0 ? 'vocabulary_forgotten' : 'vocabulary_reviewed',
                          skill: 'vocab',
                          itemId: wordId,
                          correct: quality !== 'again',
                        }),
                        srsCards: { ...logged.srsCards, [wordId]: updatedCard },
                      };
                    });
                  }}
                  onQuizAnswer={(wordId: string, correct: boolean) => answerWord(wordId, correct)}
                  onArticleAnswer={(wordId: string, correct: boolean) => answerWord(wordId, correct)}
                  onSessionAnswer={(q, correct) => {
                    if (q.mistakeId) {
                      const id = q.mistakeId;
                      updateProgress((prev) => ({
                        ...prev,
                        mistakes: correct ? resolveMistake(prev.mistakes, id) : prev.mistakes,
                        events: appendEvent(prev.events, {
                          type: 'question_answered',
                          itemId: id,
                          skill: 'grammar',
                          topic: 'mistake-review',
                          correct,
                        }),
                      }));
                    } else {
                      answerWord(q.wordId, correct);
                    }
                  }}
                  onSessionComplete={(score, total) => {
                    updateProgress((prev) =>
                      logStudyProgress(prev, { xp: 10 + score * 2, minutes: Math.max(1, Math.round(total / 2)) })
                    );
                  }}
                  onResolveMistake={(mistakeId: string) => {
                    updateProgress((prev) => {
                      const logged = logStudyProgress(prev, { xp: 8, minutes: 1 });
                      return {
                        ...logged,
                        mistakes: resolveMistake(logged.mistakes, mistakeId),
                      };
                    });
                  }}
                />
              )}
              {tab === 'grammar' && (
                <GrammarScreen
                  settings={settings}
                  progress={progress}
                  glossary={syllabus.glossary}
                  units={syllabus.allUnits}
                  onOpenUnit={(id) => setActiveUnitId(id)}
                  onLabAnswer={(q, chosen, correct) => {
                    updateProgress((prev) => {
                      const found = correct ? null : classifyMistake(q.exercise, chosen);
                      const logged = logStudyProgress(prev, { xp: correct ? 3 : 0, minutes: 0, words: 0 });
                      return {
                        ...logged,
                        events: appendEvent(logged.events, {
                          type: 'question_answered',
                          unitId: q.unitId,
                          level: q.unitId.startsWith('a1') ? 'A1' : q.unitId.startsWith('a2') ? 'A2' : 'B1',
                          topic: q.focus,
                          skill: 'grammar',
                          correct,
                          ...(found && found.confidence === 'high' ? { category: found.category } : {}),
                        }),
                        mistakes: correct ? logged.mistakes : recordMistake(logged.mistakes, q.unitId, q.exercise, chosen),
                      };
                    });
                  }}
                />
              )}
              {tab === 'progress' && (
                <ProgressScreen
                  settings={settings}
                  progress={progress}
                  units={syllabus.allUnits}
                  vocab={syllabus.allVocab}
                  glossary={syllabus.glossary}
                  onOpenSkill={(skill) => {
                    setActiveSkill(skill);
                    setTab('skills');
                  }}
                  onOpenLevel={(lvl) => {
                    setPathLevel(lvl);
                    setTab('path');
                  }}
                  onOpenMistakes={() => {
                    setReviewSubTab('mistakes');
                    setTab('review');
                  }}
                  onOpenGrammar={() => setTab('grammar')}
                />
              )}
              {tab === 'exam' && (
                <ExamScreen
                  settings={settings}
                  aiCredentials={aiCredentials}
                  validUnitIds={syllabus.allUnits.map((u) => u.id)}
                  progress={progress}
                  examBundle={syllabus.mockExams}
                  onOpenUnit={(id) => setActiveUnitId(id)}
                  onSaveAttempt={(attempt) => {
                    updateProgress((prev) => {
                      const logged = logStudyProgress(prev, {
                        xp: Math.max(25, Math.round(attempt.totalScore / 2)),
                        minutes: 15,
                      });
                      const nextHistory = [attempt, ...(logged.mockExams ?? [])].slice(0, 20);
                      return {
                        ...logged,
                        mockExams: nextHistory,
                      };
                    });
                  }}
                />
              )}
              {tab === 'ai' && (
                <AITutorScreen
                  settings={settings}
                  aiCredentials={aiCredentials}
                  progress={progress}
                  onOpenSettings={() => setTab('settings')}
                  onClose={() => setTab('home')}
                  onSaveApiKey={async (key) => {
                    const trimmed = key.trim();
                    aiCredentialsRef.current = { ...aiCredentialsRef.current, apiKey: trimmed };
                    setAiCredentials((prev) => ({ ...prev, apiKey: trimmed }));
                    await saveGeminiApiKey(trimmed);
                  }}
                  onRecordSkillXP={(skill, xpDelta, minutesDelta) => {
                    updateProgress((prev) => {
                      const logged = logStudyProgress(prev, { xp: xpDelta, minutes: minutesDelta });
                      const skillEvent: NewLearningEvent | null =
                        skill === 'sprechen'
                          ? { type: 'speaking_attempt_completed', skill: 'speaking' }
                          : skill === 'hoeren'
                          ? { type: 'listening_completed', skill: 'listening' }
                          : skill === 'lesen'
                          ? { type: 'reading_completed', skill: 'reading' }
                          : skill === 'schreiben'
                          ? { type: 'writing_attempt_completed', skill: 'writing' }
                          : null;
                      return {
                        ...logged,
                        events: skillEvent ? appendEvent(logged.events, skillEvent) : logged.events,
                        skills: {
                          ...logged.skills,
                          [skill]: Math.min(100, logged.skills[skill] + 8),
                        },
                      };
                    });
                  }}
                  onRecordDrillResult={(item, userAnswer, correct, focusWordDe) => {
                    updateProgress((prev) => {
                      let next = logStudyProgress(prev, {
                        xp: correct ? 10 : 3,
                        minutes: 1,
                        exercises: 1,
                      });
                      next = {
                        ...next,
                        events: appendEvent(next.events, {
                          type: 'question_answered',
                          itemId: item.id,
                          skill: item.type === 'audio_match' ? 'listening' : 'grammar',
                          topic: 'ai-drill',
                          correct,
                        }),
                      };
                      if (!correct) {
                        next = {
                          ...next,
                          mistakes: recordMistake(next.mistakes, 'ai-drills', item, userAnswer),
                        };
                      }
                      if (focusWordDe) {
                        const matched = syllabus.allVocab.find(
                          (w) => w.word.toLowerCase() === focusWordDe.toLowerCase()
                        );
                        if (matched && !next.srsCards[matched.id]) {
                          next = {
                            ...next,
                            srsCards: {
                              ...next.srsCards,
                              [matched.id]: createInitialCard(
                                matched.id,
                                matched.level,
                                Date.now()
                              ),
                            },
                          };
                        }
                      }
                      return next;
                    });
                  }}
                />
              )}
              {tab === 'settings' && (
                <SettingsScreen
                  settings={settings}
                  aiCredentials={aiCredentials}
                  progress={progress}
                  onUpdateSettings={updateSettings}
                  onUpdateAICredentials={async (patch) => {
                    const prev = aiCredentialsRef.current;
                    const nextKey =
                      patch.apiKey !== undefined ? patch.apiKey.trim() : prev.apiKey;
                    const nextModel =
                      patch.model !== undefined
                        ? normalizeModelName(patch.model) || DEFAULT_GEMINI_MODEL
                        : prev.model;
                    const updated = { apiKey: nextKey, model: nextModel };
                    aiCredentialsRef.current = updated;
                    setAiCredentials(updated);
                    if (patch.apiKey !== undefined) {
                      await saveGeminiApiKey(nextKey);
                    }
                    if (patch.model !== undefined) {
                      await saveGeminiModel(nextModel);
                    }
                  }}
                  onRemoveAIKey={async () => {
                    await removeGeminiApiKey();
                    setAiCredentials((prev) => ({ ...prev, apiKey: '' }));
                  }}
                  onMergeProgress={(merged) => {
                    updateProgress((prev) => mergeProgressStates(prev, merged));
                  }}
                  onRetakePlacement={() => updateSettings({ onboardingCompleted: false })}
                  onResetProgress={() => {
                    void resetAllProgress();
                    setProgress(DEFAULT_PROGRESS);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {!activeUnit && (
        <nav className="bottom-nav" aria-label="Bottom navigation">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${active ? 'active' : ''} ${item.id === 'ai' ? 'nav-ai' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <span className="nav-icon">
                  <Icon size={item.id === 'ai' ? 22 : 20} />
                  {item.id === 'ai' && !aiCredentials.apiKey.trim() && <i className="nav-dot" aria-hidden="true" />}
                </span>
                <span>{t(lang, item.labelBn, item.labelEn)}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export default App;
