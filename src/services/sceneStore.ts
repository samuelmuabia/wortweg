import { generateUnitScene, type AICredentials, type UnitScene } from '../ai';
import type { AIStructuredResult } from '../ai/provider';
import type { AppLanguage, UnitDefinition, VocabWord } from '../types/content';

interface UnitEntry {
  /** Every scene shown or built so far for this unit (used to avoid repeats). */
  titles: string[];
  /** A finished scene that nobody has opened yet. */
  ready: UnitScene | null;
  /** The scene the learner is currently looking at (kept when switching stages). */
  current: UnitScene | null;
  pending: Promise<AIStructuredResult<UnitScene>> | null;
  lastError: string | null;
}

const entries = new Map<string, UnitEntry>();

function entryFor(unitId: string): UnitEntry {
  let e = entries.get(unitId);
  if (!e) {
    e = { titles: [], ready: null, current: null, pending: null, lastError: null };
    entries.set(unitId, e);
  }
  return e;
}

/**
 * Starts building a scene in the background. Calling it again while one is being built
 * (or while a finished one waits) does nothing extra, so opening a unit costs one request.
 */
export function prefetchScene(
  unit: UnitDefinition,
  words: VocabWord[],
  creds: AICredentials,
  lang: AppLanguage
): Promise<AIStructuredResult<UnitScene>> | null {
  if (!creds.apiKey.trim()) return null;
  const e = entryFor(unit.id);
  if (e.pending) return e.pending;
  if (e.ready) return null;

  e.lastError = null;
  const p = generateUnitScene(
    creds,
    { level: unit.level, appLang: lang, weakTopics: [unit.grammarFocus] },
    {
      unitTitleDe: unit.titleDe,
      topicTag: unit.topicTag,
      grammarFocus: unit.grammarFocus,
      words: words.slice(0, 14).map((w) => `${w.article ? `${w.article} ` : ''}${w.word}`),
      variant: e.titles.length + 1,
      avoidTitles: e.titles.slice(-4),
    }
  );
  e.pending = p;
  void p
    .then((res) => {
      e.pending = null;
      if (res.ok) {
        e.ready = res.data;
        e.titles.push(res.data.titleDe);
      } else {
        e.lastError = `${res.messageBn}\n${res.messageEn}`;
      }
    })
    .catch(() => {
      e.pending = null;
    });
  return p;
}

export function getSceneState(unitId: string): {
  current: UnitScene | null;
  ready: UnitScene | null;
  pending: Promise<AIStructuredResult<UnitScene>> | null;
} {
  const e = entryFor(unitId);
  return { current: e.current, ready: e.ready, pending: e.pending };
}

/** Moves the waiting scene to "current" and returns it. */
export function takeReadyScene(unitId: string): UnitScene | null {
  const e = entryFor(unitId);
  if (!e.ready) return e.current;
  e.current = e.ready;
  e.ready = null;
  return e.current;
}
