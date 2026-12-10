import type { CEFRLevel, PlacementQuestion } from '../types/content';

export interface PlacementResult {
  recommendedLevel: CEFRLevel;
  a1Score: number;
  a2Score: number;
  b1Score: number;
  totalCorrect: number;
  totalQuestions: number;
}

export function evaluatePlacement(
  questions: PlacementQuestion[],
  answers: Record<string, string>
): PlacementResult {
  const stats: Record<CEFRLevel, { correct: number; total: number }> = {
    A1: { correct: 0, total: 0 },
    A2: { correct: 0, total: 0 },
    B1: { correct: 0, total: 0 },
  };

  let totalCorrect = 0;
  for (const q of questions) {
    stats[q.targetLevel].total += 1;
    if ((answers[q.id] ?? '').trim() === q.correctAnswer.trim()) {
      stats[q.targetLevel].correct += 1;
      totalCorrect += 1;
    }
  }

  const pct = (lvl: CEFRLevel) =>
    stats[lvl].total === 0 ? 0 : stats[lvl].correct / stats[lvl].total;

  const a1Pct = pct('A1');
  const a2Pct = pct('A2');
  const b1Pct = pct('B1');

  let recommendedLevel: CEFRLevel = 'A1';
  if (a1Pct >= 0.75 && a2Pct >= 0.7) {
    recommendedLevel = b1Pct >= 0.5 ? 'B1' : 'A2';
  } else if (a1Pct >= 0.75) {
    recommendedLevel = 'A2';
  }

  return {
    recommendedLevel,
    a1Score: Math.round(a1Pct * 100),
    a2Score: Math.round(a2Pct * 100),
    b1Score: Math.round(b1Pct * 100),
    totalCorrect,
    totalQuestions: questions.length,
  };
}
