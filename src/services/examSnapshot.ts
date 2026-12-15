import type { CEFRLevel } from '../types/content';

const KEY = 'wortweg_exam_snapshot_v1';
const MAX_AGE_MS = 48 * 60 * 60 * 1000;

export interface ExamSnapshot {
  examId: string;
  level: CEFRLevel;
  isAi: boolean;
  section: string;
  secondsLeft: number;
  hoerenPlays: Record<string, number>;
  hoerenAnswers: Record<string, string>;
  lesenAnswers: Record<string, string>;
  schreibenDraft: string;
  sprechenTranscripts: Record<string, string>;
  sprechenScores: Record<string, number>;
  sprechenChecklists: Record<string, boolean[]>;
  savedAt: number;
}

export function saveExamSnapshot(snapshot: Omit<ExamSnapshot, 'savedAt'>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...snapshot, savedAt: Date.now() }));
  } catch {
    // Storage full or blocked: resuming is a convenience, so ignore.
  }
}

export function loadExamSnapshot(now = Date.now()): ExamSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamSnapshot;
    if (!parsed || typeof parsed.examId !== 'string' || now - parsed.savedAt > MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearExamSnapshot(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
