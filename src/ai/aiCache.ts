import type { MockExamDefinition } from '../types/exams';
import type { HoerenTask, LesenTask } from '../types/skills';
import type { AIExercisePack, SmartGreetingResult } from './schemas';

export interface ReportedAIItem {
  id: string;
  feature: string;
  snippet: string;
  note: string;
  reportedAt: number;
}

export interface AICacheState {
  drillPacks: AIExercisePack[];
  hoerenTasks: HoerenTask[];
  lesenTasks: LesenTask[];
  mockExams: MockExamDefinition[];
  dailyGreetings: Record<string, SmartGreetingResult>; // keyed by `${dateKey}:${level}`
  reportedItems: ReportedAIItem[];
}

export const DEFAULT_AI_CACHE: AICacheState = {
  drillPacks: [],
  hoerenTasks: [],
  lesenTasks: [],
  mockExams: [],
  dailyGreetings: {},
  reportedItems: [],
};

const LS_AI_CACHE_KEY = 'wortweg_ai_cache_v1';

export function loadAICache(): AICacheState {
  if (typeof localStorage === 'undefined') return DEFAULT_AI_CACHE;
  const raw = localStorage.getItem(LS_AI_CACHE_KEY);
  if (!raw) return DEFAULT_AI_CACHE;
  try {
    const parsed = JSON.parse(raw) as Partial<AICacheState>;
    return {
      drillPacks: Array.isArray(parsed.drillPacks) ? parsed.drillPacks : [],
      hoerenTasks: Array.isArray(parsed.hoerenTasks) ? parsed.hoerenTasks : [],
      lesenTasks: Array.isArray(parsed.lesenTasks) ? parsed.lesenTasks : [],
      mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : [],
      dailyGreetings: parsed.dailyGreetings ?? {},
      reportedItems: Array.isArray(parsed.reportedItems) ? parsed.reportedItems : [],
    };
  } catch {
    return DEFAULT_AI_CACHE;
  }
}

export function saveAICache(next: AICacheState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LS_AI_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota warnings cleanly
  }
}

export function appendDrillPackToCache(pack: AIExercisePack): AICacheState {
  const cur = loadAICache();
  const next: AICacheState = {
    ...cur,
    drillPacks: [pack, ...cur.drillPacks].slice(0, 12),
  };
  saveAICache(next);
  return next;
}

export function appendHoerenToCache(task: HoerenTask): AICacheState {
  const cur = loadAICache();
  const next: AICacheState = {
    ...cur,
    hoerenTasks: [task, ...cur.hoerenTasks].slice(0, 12),
  };
  saveAICache(next);
  return next;
}

export function appendLesenToCache(task: LesenTask): AICacheState {
  const cur = loadAICache();
  const next: AICacheState = {
    ...cur,
    lesenTasks: [task, ...cur.lesenTasks].slice(0, 12),
  };
  saveAICache(next);
  return next;
}

export function appendMockExamToCache(exam: MockExamDefinition): AICacheState {
  const cur = loadAICache();
  const next: AICacheState = {
    ...cur,
    mockExams: [exam, ...cur.mockExams].slice(0, 8),
  };
  saveAICache(next);
  return next;
}

export function saveDailyGreetingToCache(
  dateKey: string,
  level: string,
  greeting: SmartGreetingResult
): AICacheState {
  const cur = loadAICache();
  const next: AICacheState = {
    ...cur,
    dailyGreetings: {
      ...cur.dailyGreetings,
      [`${dateKey}:${level}`]: greeting,
    },
  };
  saveAICache(next);
  return next;
}

export function recordReportedAIItem(
  feature: string,
  snippet: string,
  note = ''
): AICacheState {
  const cur = loadAICache();
  const item: ReportedAIItem = {
    id: `rep-${Date.now()}`,
    feature,
    snippet: snippet.slice(0, 280),
    note: note.slice(0, 280),
    reportedAt: Date.now(),
  };
  const next: AICacheState = {
    ...cur,
    reportedItems: [item, ...cur.reportedItems].slice(0, 50),
  };
  saveAICache(next);
  return next;
}
