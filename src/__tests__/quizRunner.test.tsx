import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuizRunner } from '../components/QuizRunner';
import type { QuizQuestion } from '../engine/quizGen';

vi.mock('../services/tts', () => ({
  speakGerman: vi.fn(async () => {}),
  stopSpeaking: vi.fn(async () => {}),
  speakDialogueSequence: vi.fn(async () => {}),
}));

const qs: QuizQuestion[] = [
  { id: 'a', kind: 'type_de', wordId: 'w1', prompt: 'girl', options: [], answer: 'das Mädchen', exampleDe: 'Das Mädchen lacht.', exampleTr: 'The girl laughs.' },
  { id: 'b', kind: 'de_to_meaning', wordId: 'w2', prompt: 'der Tisch', options: ['table', 'chair', 'door', 'lamp'], answer: 'table' },
];

describe('QuizRunner', () => {
  it('grades typed (ae for ä) and choice answers, shows the example, then finishes', () => {
    const onAnswer = vi.fn();
    const onFinish = vi.fn();
    render(<QuizRunner questions={qs} lang="en" ttsSpeed="normal" onAnswer={onAnswer} onFinish={onFinish} finishLabel="Done" />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'das Maedchen' } });
    fireEvent.click(screen.getByRole('button', { name: /^Check$/ }));
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText('Das Mädchen lacht.')).toBeInTheDocument();
    expect(onAnswer).toHaveBeenLastCalledWith(qs[0], true);

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(screen.getByRole('button', { name: 'chair' }));
    expect(onAnswer).toHaveBeenLastCalledWith(qs[1], false);
    expect(screen.getByText(/Correct answer: table/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledWith(1, 2);
  });
});
