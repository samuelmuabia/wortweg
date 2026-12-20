import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GrammarLab } from '../components/GrammarLab';
import type { UnitDefinition } from '../types/content';

const units = (['a1', 'a2', 'b1'] as const).flatMap(
  (l) => JSON.parse(readFileSync(`public/content/${l}/units_${l}.json`, 'utf8')) as UnitDefinition[]
);

describe('GrammarLab', () => {
  it('shows honest "not enough answers" mastery, opens a topic and logs practice answers', () => {
    const onAnswer = vi.fn();
    render(<GrammarLab lang="en" units={units} events={[]} onOpenUnit={() => {}} onAnswer={onAnswer} />);
    expect(screen.getAllByText('Not enough answers yet').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText(/Accusative: der → den/));
    expect(screen.getByText(/Watch out as a Bengali speaker/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Practise this topic/ }));
    const opts = screen.getAllByRole('button').filter((b) => b.className.includes('option-btn'));
    expect(opts.length).toBeGreaterThan(1);
    fireEvent.click(opts[0]);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer.mock.calls[0][0].focus).toContain('Akkusativ');
    expect(screen.getByText(/Next/)).toBeInTheDocument();
  });
});
