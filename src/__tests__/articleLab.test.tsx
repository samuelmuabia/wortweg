import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ArticleLab } from '../components/ArticleLab';
import { ArticleTrickLine } from '../components/ArticleTrickLine';
import { nextIntervalLabel, createInitialCard } from '../engine/sm2';
import type { VocabWord } from '../types/content';

vi.mock('../components/AudioButton', () => ({ AudioButton: () => null }));

const w = (id: string, word: string, article: 'der' | 'die' | 'das'): VocabWord => ({
  id, level: 'A1', unitId: 'u', word, article, plural: null, partOfSpeech: 'noun',
  meaningBn: 'অর্থ', meaningEn: 'meaning', examples: [{ de: `Das ist ${word}.`, bn: 'বাং', en: 'eng' }, { de: 'x', bn: 'x', en: 'x' }],
} as unknown as VocabWord);
const vocab = [w('1', 'Zeitung', 'die'), w('2', 'Tisch', 'der'), w('3', 'Kind', 'das'), w('4', 'Esstisch', 'der'), w('5', 'Tür', 'die'), w('6', 'Montag', 'der')];

describe('Article lab', () => {
  it('shows live rule counts and runs a drill with the trick after an answer', () => {
    const onAnswer = vi.fn();
    render(<ArticleLab lang="en" vocab={vocab} events={[]} onAnswer={onAnswer} />);
    expect(screen.getAllByText(/Matches \d+ words/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Article drill/i }));
    fireEvent.click(screen.getAllByRole('button', { name: 'der' })[0]);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Article trick/)).toBeInTheDocument();
  });
  it('is honest when a noun has no rule', () => {
    render(<ArticleTrickLine word={vocab[1]} vocab={vocab} lang="en" />);
    expect(screen.getByText(/No reliable rule/)).toBeInTheDocument();
  });
  it('uses the compound head', () => {
    render(<ArticleTrickLine word={vocab[3]} vocab={vocab} lang="en" />);
    expect(screen.getByText(/last part decides/)).toBeInTheDocument();
  });
});

describe('review interval labels', () => {
  it('previews the next interval, again always 10 minutes', () => {
    const c = createInitialCard('x', 'A1', 0);
    expect(nextIntervalLabel(c, 'again', 'en')).toBe('10 min');
    expect(nextIntervalLabel(c, 'good', 'en')).toBe('1 d');
    expect(nextIntervalLabel(c, 'easy', 'en')).toBe('2 d');
  });
});
