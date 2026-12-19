import type { LearningEvent, MistakeCategory, NewLearningEvent } from '../types/learning';

/** The log keeps only the most recent events, so storage and cloud sync stay small. */
export const MAX_LEARNING_EVENTS = 600;

let counter = 0;

function makeId(at: number): string {
  counter = (counter + 1) % 1_000_000;
  return `${at.toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function appendEvent(
  events: LearningEvent[] | undefined,
  input: NewLearningEvent,
  now = Date.now()
): LearningEvent[] {
  const at = input.at ?? now;
  const event: LearningEvent = { ...input, id: makeId(at), at };
  const next = [...(events ?? []), event];
  return next.length > MAX_LEARNING_EVENTS ? next.slice(next.length - MAX_LEARNING_EVENTS) : next;
}

/** Joins two devices' logs: same id counts once, oldest first, capped. Never loses newer events. */
export function mergeEvents(a: LearningEvent[] | undefined, b: LearningEvent[] | undefined): LearningEvent[] {
  const byId = new Map<string, LearningEvent>();
  for (const e of [...(a ?? []), ...(b ?? [])]) {
    if (e && typeof e.id === 'string' && typeof e.at === 'number') byId.set(e.id, e);
  }
  const all = [...byId.values()].sort((x, y) => x.at - y.at);
  return all.length > MAX_LEARNING_EVENTS ? all.slice(all.length - MAX_LEARNING_EVENTS) : all;
}

export interface TopicStat {
  topic: string;
  attempts: number;
  correct: number;
  accuracy: number; // 0-1
}

/** Accuracy per topic over answered questions. A topic needs a few attempts before it counts. */
export function topicStats(events: LearningEvent[] | undefined, minAttempts = 3): TopicStat[] {
  const map = new Map<string, { attempts: number; correct: number }>();
  for (const e of events ?? []) {
    if (e.type !== 'question_answered' || !e.topic || typeof e.correct !== 'boolean') continue;
    const s = map.get(e.topic) ?? { attempts: 0, correct: 0 };
    s.attempts += 1;
    if (e.correct) s.correct += 1;
    map.set(e.topic, s);
  }
  return [...map.entries()]
    .filter(([, s]) => s.attempts >= minAttempts)
    .map(([topic, s]) => ({ topic, attempts: s.attempts, correct: s.correct, accuracy: s.correct / s.attempts }))
    .sort((x, y) => x.accuracy - y.accuracy);
}

export function categoryCounts(events: LearningEvent[] | undefined): Partial<Record<MistakeCategory, number>> {
  const out: Partial<Record<MistakeCategory, number>> = {};
  for (const e of events ?? []) {
    if (e.type === 'question_answered' && e.correct === false && e.category) {
      out[e.category] = (out[e.category] ?? 0) + 1;
    }
  }
  return out;
}
