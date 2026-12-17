import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/tts', () => ({ speakGerman: vi.fn().mockResolvedValue(undefined), speakDialogueSequence: vi.fn(), stopSpeaking: vi.fn() }));
vi.mock('../components/AudioButton', () => ({ AudioButton: () => null }));
vi.mock('../ai', () => ({ generateUnitScene: vi.fn() }));

import { generateUnitScene } from '../ai';
import { validateUnitScene } from '../ai/unitScene';
import { UnitAIScene } from '../components/UnitAIScene';
import type { UnitDefinition, VocabWord } from '../types/content';

const rawScene = {
  titleDe: 'Im Café',
  titleBn: 'ক্যাফেতে',
  titleEn: 'In the cafe',
  situationBn: 'আপনি কফি অর্ডার করছেন।',
  situationEn: 'You order a coffee.',
  turns: [
    { speaker: 'Kellner', role: 'npc', de: 'Guten Tag! Was möchten Sie?', bn: 'b', en: 'e', wrongOptions: [] },
    { speaker: 'Sie', role: 'you', de: 'Einen Kaffee, bitte.', bn: 'b', en: 'e', wrongOptions: ['Ich bin Kaffee.', 'Kaffee ich gehe.'] },
    { speaker: 'Kellner', role: 'npc', de: 'Gern. Sonst noch etwas?', bn: 'b', en: 'e', wrongOptions: [] },
    { speaker: 'Sie', role: 'you', de: 'Nein, danke.', bn: 'b', en: 'e', wrongOptions: ['Nein, bitte.'] },
  ],
  questions: [{ promptBn: 'p', promptEn: 'p', options: ['a', 'b'], correctAnswer: 'a', explanationBn: 'x', explanationEn: 'x' }],
};

const unit = { id: 'u1', level: 'A1', unitNumber: 1, topicTag: 'cafe', titleDe: 'Café', grammarFocus: 'Akkusativ' } as unknown as UnitDefinition;
const words = [{ id: 'w1', word: 'Kaffee', article: 'der' }] as unknown as VocabWord[];

describe('validateUnitScene', () => {
  it('keeps real choices and turns a one-distractor choice into a plain line', () => {
    const scene = validateUnitScene(rawScene)!;
    expect(scene.turns[1].role).toBe('you');
    expect(scene.turns[1].wrongOptions).toHaveLength(2);
    expect(scene.turns[3].role).toBe('npc');
    expect(scene.questions).toHaveLength(1);
  });

  it('rejects scenes with no real choice or a bad question', () => {
    expect(validateUnitScene({ ...rawScene, turns: rawScene.turns.slice(0, 1) })).toBeNull();
    const bad = validateUnitScene({ ...rawScene, questions: [{ ...rawScene.questions[0], correctAnswer: 'zzz' }] })!;
    expect(bad.questions).toHaveLength(0);
  });
});

describe('UnitAIScene', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses a scene that was prepared in the background without asking again', async () => {
    const u2 = { ...unit, id: 'u-prefetch' } as UnitDefinition;
    const creds = { apiKey: 'AIzaKEY', model: 'm' };
    vi.mocked(generateUnitScene).mockResolvedValue({ ok: true, data: validateUnitScene(rawScene)! } as never);
    const { prefetchScene } = await import('../services/sceneStore');
    await prefetchScene(u2, words, creds, 'en');
    render(<UnitAIScene lang="en" unit={u2} words={words} credentials={creds} ttsSpeed="normal" onAwardXP={vi.fn()} onOpenAISetup={vi.fn()} />);
    expect(await screen.findByText('Im Café')).toBeInTheDocument();
    expect(generateUnitScene).toHaveBeenCalledTimes(1);
  });

  it('shows a locked teaser and opens setup when no key is saved', () => {
    const onOpenAISetup = vi.fn();
    render(
      <UnitAIScene lang="en" unit={unit} words={words} credentials={{ apiKey: '', model: 'm' }} ttsSpeed="normal" onAwardXP={vi.fn()} onOpenAISetup={onOpenAISetup} />
    );
    fireEvent.click(screen.getByRole('button', { name: /add a free key/i }));
    expect(onOpenAISetup).toHaveBeenCalled();
    expect(generateUnitScene).not.toHaveBeenCalled();
  });

  it('generates a scene and shows the error when generation fails', async () => {
    vi.mocked(generateUnitScene).mockResolvedValue({ ok: false, code: 'unknown', messageBn: 'bn', messageEn: 'Gemini is busy' } as never);
    render(
      <UnitAIScene lang="en" unit={unit} words={words} credentials={{ apiKey: 'AIzaKEY', model: 'm' }} ttsSpeed="normal" onAwardXP={vi.fn()} onOpenAISetup={vi.fn()} />
    );
    fireEvent.click(screen.getByRole('button', { name: /create a scene/i }));
    expect(await screen.findByText('Gemini is busy')).toBeInTheDocument();
  });
});
