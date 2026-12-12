import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { speakDialogueSequence, stopSpeaking } from '../services/tts';

class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

describe('speakDialogueSequence', () => {
  const spoken: string[] = [];

  beforeEach(() => {
    spoken.length = 0;
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      getVoices: () => [],
      speak: (u: FakeUtterance) => {
        spoken.push(u.text);
        setTimeout(() => u.onend?.(), 0);
      },
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: (globalThis as unknown as { speechSynthesis: unknown }).speechSynthesis,
      configurable: true,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: FakeUtterance,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('plays every line in order and then reports that playback ended', async () => {
    const starts: number[] = [];
    await speakDialogueSequence(['Hallo', 'Wie geht es dir', 'Gut, danke'], 'normal', (i) =>
      starts.push(i)
    );
    expect(spoken).toEqual(['Hallo', 'Wie geht es dir', 'Gut, danke']);
    expect(starts).toEqual([0, 1, 2, -1]);
  });

  it('stops the remaining lines when stopSpeaking is called mid-dialogue', async () => {
    const starts: number[] = [];
    const run = speakDialogueSequence(['Eins', 'Zwei', 'Drei'], 'normal', (i) => starts.push(i));
    await new Promise((r) => setTimeout(r, 5));
    await stopSpeaking();
    await run;
    expect(spoken.length).toBeLessThan(3);
    expect(starts).not.toContain(-1);
  });
});
