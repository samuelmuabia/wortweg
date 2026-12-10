import type { CEFRLevel } from '../types/content';
import type {
  MockExamAttemptResult,
  MockExamDefinition,
  WeakTopicItem,
} from '../types/exams';

export interface MockExamSubmissionInput {
  exam: MockExamDefinition;
  hoerenAnswers: Record<string, string>;
  lesenAnswers: Record<string, string>;
  schreibenDraft: string;
  sprechenScores: Record<string, number>; // 0-100 per sprechen prompt
  sprechenChecklists: Record<string, boolean[]>;
  nowTs?: number;
}

export function getGoetheGrade(level: CEFRLevel, totalScore: number, passed: boolean): string {
  if (!passed) {
    return level === 'B1' ? 'nicht bestanden / Teilprüfung prüfen' : 'nicht bestanden';
  }
  if (totalScore >= 90) return 'sehr gut';
  if (totalScore >= 80) return 'gut';
  if (totalScore >= 70) return 'befriedigend';
  return 'ausreichend';
}

export function evaluateMockExam({
  exam,
  hoerenAnswers,
  lesenAnswers,
  schreibenDraft,
  sprechenScores,
  sprechenChecklists,
  nowTs = Date.now(),
}: MockExamSubmissionInput): MockExamAttemptResult {
  const weakMap = new Map<string, WeakTopicItem>();
  const addWeakTopic = (topicBn: string, topicEn: string, recommendedUnitId: string) => {
    const key = `${recommendedUnitId}:${topicEn}`;
    const existing = weakMap.get(key);
    if (existing) {
      existing.missedCount += 1;
    } else {
      weakMap.set(key, {
        topicBn,
        topicEn,
        recommendedUnitId,
        missedCount: 1,
      });
    }
  };

  // 1. Hören (25 pts)
  const hoerenQuestions = exam.hoeren.flatMap((h) => h.questions);
  let hoerenCorrect = 0;
  for (const q of hoerenQuestions) {
    if (hoerenAnswers[q.id] === q.correctAnswer) {
      hoerenCorrect += 1;
    } else {
      addWeakTopic(q.weakTopicBn, q.weakTopicEn, q.recommendedUnitId);
    }
  }
  const hoerenScore =
    hoerenQuestions.length > 0 ? Math.round((hoerenCorrect / hoerenQuestions.length) * 25) : 0;

  // 2. Lesen (25 pts)
  const lesenQuestions = exam.lesen.flatMap((l) => l.questions);
  let lesenCorrect = 0;
  for (const q of lesenQuestions) {
    if (lesenAnswers[q.id] === q.correctAnswer) {
      lesenCorrect += 1;
    } else {
      addWeakTopic(q.weakTopicBn, q.weakTopicEn, q.recommendedUnitId);
    }
  }
  const lesenScore =
    lesenQuestions.length > 0 ? Math.round((lesenCorrect / lesenQuestions.length) * 25) : 0;

  // 3. Schreiben (25 pts)
  const lowerDraft = schreibenDraft.toLowerCase();
  const wordCount = schreibenDraft.trim() ? schreibenDraft.trim().split(/\s+/).length : 0;
  let coveredLp = 0;
  for (const lp of exam.schreiben.leitpunkte) {
    if (lp.keywords.some((kw) => lowerDraft.includes(kw.toLowerCase()))) {
      coveredLp += 1;
    }
  }
  const lengthRatio = Math.min(1, wordCount / Math.max(1, exam.schreiben.minWords));
  const lpRatio =
    exam.schreiben.leitpunkte.length > 0 ? coveredLp / exam.schreiben.leitpunkte.length : 0;
  const hasGreeting = /(liebe|lieber|hallo|sehr geehrte)/i.test(schreibenDraft);
  const hasClosing = /(grüße|grüßen|bis bald|viele grüße|freundlichen)/i.test(schreibenDraft);
  const formatBonus = (hasGreeting ? 1.5 : 0) + (hasClosing ? 1.5 : 0);
  const rawSchreiben = wordCount === 0 ? 0 : Math.round(lpRatio * 14 + lengthRatio * 8 + formatBonus);
  const schreibenScore = Math.min(25, Math.max(0, rawSchreiben));
  if (schreibenScore < 15) {
    addWeakTopic(
      `${exam.level} চিঠি ও কাঠামো (Schreiben: ${exam.schreiben.titleDe})`,
      `${exam.level} Writing structure & bullet points`,
      exam.schreiben.recommendedUnitId
    );
  }

  // 4. Sprechen (25 pts)
  let sprechenRatioSum = 0;
  for (const sp of exam.sprechen) {
    const speechPct = sprechenScores[sp.id] ?? 0;
    const checks = sprechenChecklists[sp.id] ?? [];
    const checkedCount = checks.filter(Boolean).length;
    const checkPct = sp.checklistBn.length > 0 ? (checkedCount / sp.checklistBn.length) * 100 : 0;
    const bestRatio = Math.max(speechPct, checkPct) / 100;
    sprechenRatioSum += bestRatio;
    if (bestRatio < 0.6) {
      addWeakTopic(
        `${exam.level} মৌখিক উপস্থাপনা (${sp.titleDe})`,
        `${exam.level} Speaking fluency & card prompts`,
        sp.recommendedUnitId
      );
    }
  }
  const sprechenScore =
    exam.sprechen.length > 0 ? Math.round((sprechenRatioSum / exam.sprechen.length) * 25) : 0;

  const totalScore = hoerenScore + lesenScore + schreibenScore + sprechenScore;
  const writtenScore = hoerenScore + lesenScore + schreibenScore;

  let passed = false;
  if (exam.level === 'A1') {
    passed = totalScore >= 60;
  } else if (exam.level === 'A2') {
    passed = totalScore >= 60 && writtenScore >= 45 && sprechenScore >= 15;
  } else {
    passed =
      hoerenScore >= 15 &&
      lesenScore >= 15 &&
      schreibenScore >= 15 &&
      sprechenScore >= 15;
  }

  const weakTopics = [...weakMap.values()].sort((a, b) => b.missedCount - a.missedCount);

  return {
    id: `attempt-${exam.id}-${nowTs}`,
    examId: exam.id,
    level: exam.level,
    completedAt: nowTs,
    totalScore,
    passed,
    gradeDe: getGoetheGrade(exam.level, totalScore, passed),
    moduleScores: {
      hoeren: hoerenScore,
      lesen: lesenScore,
      schreiben: schreibenScore,
      sprechen: sprechenScore,
    },
    weakTopics,
  };
}
