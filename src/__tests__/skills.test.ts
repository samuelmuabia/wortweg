import { describe, expect, it, vi } from 'vitest';
import { scorePronunciation } from '../engine/speechScore';
import { evaluateWritingOffline, evaluateWritingWithGemini } from '../engine/geminiClient';
import type { SchreibenTask } from '../types/skills';

describe('Pronunciation Matching (Sprechen)', () => {
  it('scores exact and umlaut-equivalent German matches accurately', () => {
    const exact = scorePronunciation(
      'Ich möchte gern ein Konto eröffnen.',
      'Ich möchte gern ein Konto eröffnen'
    );
    expect(exact.score).toBe(100);
    expect(exact.tokens.every((tk) => tk.matched)).toBe(true);

    const partial = scorePronunciation(
      'Ich fahre mit dem Zug nach Köln.',
      'Ich fahre mit Bus nach Koeln'
    );
    expect(partial.score).toBeGreaterThanOrEqual(70);
    expect(partial.score).toBeLessThan(100);
  });
});

describe('Schreiben Offline & Gemini Evaluation', () => {
  const sampleTask: SchreibenTask = {
    id: 'sch-1',
    level: 'A1',
    register: 'formal',
    titleDe: 'Wohnungsbesichtigung',
    titleBn: 'বাসা দেখা',
    titleEn: 'Apartment Viewing',
    situationBn: 'সাহায্য',
    situationEn: 'Help',
    situationDe: 'Wohnung besichtigen',
    leitpunkte: [
      { de: 'Name', bn: 'নাম', en: 'Name', keywords: ['heiße', 'bin'] },
      { de: 'Termin', bn: 'সময়', en: 'Appointment', keywords: ['termin', 'wann'] },
    ],
    minWords: 15,
    templateDe: '',
    usefulPhrases: [],
    modelLetterDe: '',
  };

  it('evaluates Leitpunkte and formal register offline', () => {
    const res = evaluateWritingOffline(
      sampleTask,
      'Sehr geehrter Herr Becker, ich heiße Rafiq. Wann kann ich einen Termin haben? Mit freundlichen Grüßen, Rafiq',
      'bn'
    );
    expect(res.source).toBe('offline');
    expect(res.registerOk).toBe(true);
    expect(res.coveredLeitpunkte).toEqual([true, true]);
  });

  it('calls Gemini API when key is provided and parses JSON feedback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      rubricScoreOutOf25: 22,
                      subScores: {
                        taskAndLeitpunkte: 9,
                        coherenceAndRegister: 6,
                        grammarAndSpelling: 7,
                      },
                      coveredLeitpunkte: [true, true],
                      registerOk: true,
                      feedbackBn: 'খুব সুন্দর ও ভদ্রভাবে লিখেছেন।',
                      feedbackEn: 'Very polite and clear.',
                      correctedLetterDe: 'Sehr geehrter Herr Becker, ...',
                      changes: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }))
    );

    const res = await evaluateWritingWithGemini({
      apiKey: 'test-key-123',
      task: sampleTask,
      draft: 'Sehr geehrter Herr Becker, ich heiße Rafiq. Wann ist ein Termin frei?',
      level: 'A1',
      lang: 'bn',
    });

    expect(res.source).toBe('gemini');
    expect(res.feedbackText).toContain('ভদ্রভাবে');
    expect(res.correctedSample).toContain('Sehr geehrter Herr Becker');
  });
});
