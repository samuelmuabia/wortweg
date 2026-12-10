import { describe, expect, it } from 'vitest';
import {
  createInitialCard,
  getDueCards,
  recordMistake,
  resolveMistake,
  reviewSRSCard,
} from '../engine/sm2';
import { evaluatePlacement } from '../engine/placement';
import {
  buildDailyPlan,
  calculateUnitStars,
  computeUpdatedStreak,
  logStudyProgress,
} from '../engine/dailyPlan';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from '../services/storage';
import { evaluateMockExam } from '../engine/examScoring';
import { mergeProgressStates, parseAndMergeBackup, serializeBackupEnvelope } from '../services/cloudSync';
import type { ExerciseItem, PlacementQuestion, UnitDefinition } from '../types/content';
import type { MockExamDefinition } from '../types/exams';

describe('SM-2 & Mistakes Deck', () => {
  it('advances intervals on good/easy and resets on again', () => {
    const now = 1_700_000_000_000;
    const c0 = createInitialCard('a1-u01-w01', 'A1', now);
    const c1 = reviewSRSCard(c0, 'good', now);
    expect(c1.repetitions).toBe(1);
    expect(c1.intervalDays).toBe(1);

    const c2 = reviewSRSCard(c1, 'good', now + 86_400_000);
    expect(c2.repetitions).toBe(2);
    expect(c2.intervalDays).toBe(4);

    const cAgain = reviewSRSCard(c2, 'again', now + 2 * 86_400_000);
    expect(cAgain.repetitions).toBe(0);
    expect(cAgain.lapses).toBe(1);
    expect(getDueCards({ w1: cAgain }, now + 2 * 86_400_000 + 11 * 60 * 1000).length).toBe(1);
  });

  it('records and resolves mistakes', () => {
    const ex: ExerciseItem = {
      id: 'ex-1',
      type: 'gap_fill',
      promptBn: 'শূন্যস্থান পূরণ করুন',
      promptEn: 'Fill in',
      promptDe: 'Ich ___ aus Dhaka.',
      options: ['komme', 'kommst'],
      correctAnswer: 'komme',
      explanationBn: 'ব্যাখ্যা',
      explanationEn: 'Explanation',
    };
    const m1 = recordMistake({}, 'a1-u01', ex, 'kommst', 1000);
    expect(m1['ex-1'].wrongCount).toBe(1);
    expect(m1['ex-1'].resolved).toBe(false);

    const m2 = resolveMistake(m1, 'ex-1', 2000);
    expect(m2['ex-1'].resolved).toBe(true);
  });
});

describe('Placement Evaluation', () => {
  const qs: PlacementQuestion[] = [
    {
      id: 'q1',
      targetLevel: 'A1',
      promptBn: 'p',
      promptEn: 'p',
      questionDe: 'd',
      options: ['a', 'b'],
      correctAnswer: 'a',
    },
    {
      id: 'q2',
      targetLevel: 'A2',
      promptBn: 'p',
      promptEn: 'p',
      questionDe: 'd',
      options: ['a', 'b'],
      correctAnswer: 'a',
    },
    {
      id: 'q3',
      targetLevel: 'B1',
      promptBn: 'p',
      promptEn: 'p',
      questionDe: 'd',
      options: ['a', 'b'],
      correctAnswer: 'a',
    },
  ];

  it('recommends A1 for beginners, A2 for A1-pass, B1 for all-pass', () => {
    expect(evaluatePlacement(qs, { q1: 'b', q2: 'b', q3: 'b' }).recommendedLevel).toBe('A1');
    expect(evaluatePlacement(qs, { q1: 'a', q2: 'b', q3: 'b' }).recommendedLevel).toBe('A2');
    expect(evaluatePlacement(qs, { q1: 'a', q2: 'a', q3: 'a' }).recommendedLevel).toBe('B1');
  });
});

describe('Daily Plan, Stars & Streak', () => {
  it('computes streaks and unit stars accurately', () => {
    expect(computeUpdatedStreak(null, 0, '2026-12-10')).toBe(1);
    expect(computeUpdatedStreak('2026-12-09', 3, '2026-12-10')).toBe(4);
    expect(computeUpdatedStreak('2026-12-07', 5, '2026-12-10')).toBe(1);

    expect(calculateUnitStars(95)).toBe(3);
    expect(calculateUnitStars(78)).toBe(2);
    expect(calculateUnitStars(60)).toBe(1);
    expect(calculateUnitStars(55)).toBe(0);
  });

  it('logs XP and builds daily plan steps', () => {
    const next = logStudyProgress(DEFAULT_PROGRESS, { xp: 30, minutes: 8 }, '2026-12-10');
    expect(next.xp).toBe(30);
    expect(next.dailyLogs['2026-12-10'].minutesStudied).toBe(8);

    const mockUnit = {
      id: 'a1-u01',
      level: 'A1',
      unitNumber: 1,
      titleBn: 'হ্যালো',
      titleEn: 'Hello',
      subtitleBn: 'পরিচয়',
      subtitleEn: 'Intro',
    } as UnitDefinition;

    const plan = buildDailyPlan(next, DEFAULT_SETTINGS, [mockUnit]);
    expect(plan.steps).toHaveLength(3);
    expect(plan.nextUnit?.id).toBe('a1-u01');
  });
});

describe('Mock Exam Evaluation & Cloud Sync Merge', () => {
  const sampleExam: MockExamDefinition = {
    id: 'mock-a1',
    level: 'A1',
    titleDe: 'A1 Volltest',
    titleBn: 'A1 টেস্ট',
    titleEn: 'A1 Test',
    durationsMinutes: { hoeren: 20, lesen: 25, schreiben: 20, sprechen: 15 },
    hoeren: [
      {
        id: 'h1',
        partLabelDe: 'Teil 1',
        titleBn: 't',
        titleEn: 't',
        audioLines: [{ speaker: 'A', de: 'Hallo' }],
        playLimit: 2,
        questions: [
          {
            id: 'hq1',
            promptDe: 'Frage?',
            promptBn: 'p',
            promptEn: 'p',
            options: ['A', 'B'],
            correctAnswer: 'A',
            weakTopicBn: 'সংখ্যা',
            weakTopicEn: 'Numbers',
            recommendedUnitId: 'a1-u06',
            explanationBn: 'e',
            explanationEn: 'e',
          },
        ],
      },
    ],
    lesen: [
      {
        id: 'l1',
        partLabelDe: 'Teil 1',
        passageTitleDe: 'Text',
        passageDe: 'Hallo.',
        questions: [
          {
            id: 'lq1',
            promptDe: 'Frage?',
            promptBn: 'p',
            promptEn: 'p',
            options: ['Richtig', 'Falsch'],
            correctAnswer: 'Richtig',
            weakTopicBn: 'সময়',
            weakTopicEn: 'Time',
            recommendedUnitId: 'a1-u08',
            explanationBn: 'e',
            explanationEn: 'e',
          },
        ],
      },
    ],
    schreiben: {
      id: 'sc1',
      titleDe: 'Brief',
      titleBn: 'চিঠি',
      titleEn: 'Letter',
      register: 'informal',
      situationDe: 'Schreiben Sie.',
      situationBn: 'লিখুন',
      situationEn: 'Write',
      leitpunkte: [
        { de: 'Warum?', bn: 'কেন', en: 'Why', keywords: ['leider'] },
      ],
      minWords: 10,
      recommendedUnitId: 'a1-u24',
    },
    sprechen: [
      {
        id: 'sp1',
        mode: 'introduce',
        titleDe: 'Vorstellen',
        titleBn: 'পরিচয়',
        titleEn: 'Intro',
        promptsDe: ['Name'],
        sampleExpectedDe: 'Ich heiße Rafi.',
        checklistBn: ['নাম বলেছেন'],
        checklistEn: ['Said name'],
        recommendedUnitId: 'a1-u01',
      },
    ],
  };

  it('scores passing mock exam and flags weak topics cleanly on misses', () => {
    const passRes = evaluateMockExam({
      exam: sampleExam,
      hoerenAnswers: { hq1: 'A' },
      lesenAnswers: { lq1: 'Richtig' },
      schreibenDraft: 'Liebe Sara, leider kann ich am Samstag nicht kommen. Viele Grüße',
      sprechenScores: { sp1: 95 },
      sprechenChecklists: { sp1: [true] },
    });
    expect(passRes.passed).toBe(true);
    expect(passRes.totalScore).toBeGreaterThanOrEqual(80);
    expect(passRes.weakTopics).toHaveLength(0);

    const failRes = evaluateMockExam({
      exam: sampleExam,
      hoerenAnswers: { hq1: 'B' },
      lesenAnswers: { lq1: 'Falsch' },
      schreibenDraft: '',
      sprechenScores: {},
      sprechenChecklists: {},
    });
    expect(failRes.passed).toBe(false);
    expect(failRes.totalScore).toBe(0);
    expect(failRes.weakTopics.length).toBeGreaterThanOrEqual(3);
  });

  it('merges local and cloud/backup progress keeping highest XP, stars, and mock exams', () => {
    const local = {
      ...DEFAULT_PROGRESS,
      xp: 120,
      streakDays: 2,
      seenGrammarTerms: ['artikel'],
      skills: { hoeren: 40, lesen: 20, sprechen: 10, schreiben: 5 },
    };
    const remote = {
      ...DEFAULT_PROGRESS,
      xp: 260,
      streakDays: 5,
      seenGrammarTerms: ['konjugation'],
      skills: { hoeren: 25, lesen: 75, sprechen: 30, schreiben: 0 },
    };
    const merged = mergeProgressStates(local, remote);
    expect(merged.xp).toBe(260);
    expect(merged.streakDays).toBe(5);
    expect(merged.seenGrammarTerms).toEqual(['artikel', 'konjugation']);
    expect(merged.skills.hoeren).toBe(40);
    expect(merged.skills.lesen).toBe(75);

    const envelope = serializeBackupEnvelope(merged, 'A2');
    const restored = parseAndMergeBackup(envelope, DEFAULT_PROGRESS);
    expect(restored.xp).toBe(260);
  });
});

import {
  DEFAULT_DEBUG_SHA1,
  diagnoseGoogleSignInError,
  hasBuiltInCloudConfig,
  resolveFirebaseConfig,
} from '../services/cloudSync';

describe('cloud config resolution', () => {
  it('reports whether Firebase and Google client config are baked into the build', () => {
    expect(typeof hasBuiltInCloudConfig()).toBe('boolean');
  });

  it('prefers a valid config pasted in Settings', () => {
    const cfg = resolveFirebaseConfig({
      firebaseConfigJson: JSON.stringify({
        apiKey: 'k',
        authDomain: 'a.firebaseapp.com',
        projectId: 'p',
        appId: 'id',
      }),
    } as never);
    expect(cfg?.projectId).toBe('p');
  });

  it('classifies Android Credential Manager and Firestore errors clearly', () => {
    const shaErr = diagnoseGoogleSignInError(
      'GetCredentialCustomException: [28444] Developer console is not set up correctly'
    );
    expect(shaErr.code).toBe('android_sha1_mismatch');
    expect(shaErr.messageEn).toContain(DEFAULT_DEBUG_SHA1);

    const permErr = diagnoseGoogleSignInError(
      'FirebaseError: Missing or insufficient permissions.'
    );
    expect(permErr.code).toBe('firestore_permission');

    const reauthErr = diagnoseGoogleSignInError('[16] Account reauth failed');
    expect(reauthErr.code).toBe('reauth_failed');

    const disabledErr = diagnoseGoogleSignInError('Firebase: Error (auth/operation-not-allowed).');
    expect(disabledErr.code).toBe('provider_disabled');
  });
});
