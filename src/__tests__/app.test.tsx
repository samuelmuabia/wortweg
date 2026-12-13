import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import App from '../App';
import { clearSyllabusCache } from '../services/contentLoader';

const loadJson = (rel: string) =>
  JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public', rel), 'utf8'));

describe('Wortweg App Smoke Flow', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSyllabusCache();
    const files: Record<string, unknown> = {
      'grammar_terms.json': loadJson('content/glossary/grammar_terms.json'),
      'placement_test.json': loadJson('content/placement_test.json'),
      'vocab_a1.json': loadJson('content/a1/vocab_a1.json'),
      'vocab_a2.json': loadJson('content/a2/vocab_a2.json'),
      'vocab_b1.json': loadJson('content/b1/vocab_b1.json'),
      'units_a1.json': loadJson('content/a1/units_a1.json'),
      'units_a2.json': loadJson('content/a2/units_a2.json'),
      'units_b1.json': loadJson('content/b1/units_b1.json'),
      'skills_a1.json': loadJson('content/skills/skills_a1.json'),
      'skills_a2.json': loadJson('content/skills/skills_a2.json'),
      'skills_b1.json': loadJson('content/skills/skills_b1.json'),
      'mock_exams.json': loadJson('content/exams/mock_exams.json'),
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        for (const [key, data] of Object.entries(files)) {
          if (url.includes(key)) {
            return { ok: true, json: async () => data };
          }
        }
        return { ok: false, status: 404 };
      })
    );
  });

  it('renders onboarding in Bengali, toggles to English, and enters A1 Unit 1', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/জার্মানিতে নতুন জীবন/)).toBeInTheDocument();
    });

    // Toggle to English
    fireEvent.click(screen.getByRole('button', { name: /English/i }));
    expect(screen.getByText(/Your Interactive Path to German/)).toBeInTheDocument();

    // Start at A1 Unit 1
    fireEvent.click(screen.getByRole('button', { name: /Start at A1 Unit 1/i }));

    await waitFor(() => {
      expect(screen.getByText(/Today’s 15–20 Min Study Plan/i)).toBeInTheDocument();
    });

    // Enter Unit 1
    fireEvent.click(screen.getByRole('button', { name: /Continue Lesson/i }));
    await waitFor(() => {
      expect(screen.getByText(/Word Card 1 \/ 26/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Hallo' })).toBeInTheDocument();
    });

    // Jump to Grammar stage and verify first-appearance plain definition badge
    fireEvent.click(screen.getByRole('button', { name: /3\. Grammar/i }));
    await waitFor(() => {
      expect(screen.getByText(/Plain-word grammar term definitions/i)).toBeInTheDocument();
    });

    // Jump to Drills and test answering first drill
    fireEvent.click(screen.getByRole('button', { name: /4\. Drills/i }));
    await waitFor(() => {
      expect(screen.getByText(/Interactive Drill \(1 \/ 16\)/i)).toBeInTheDocument();
    });
    // Drill order and option order are shuffled, so pick the first option and just expect feedback.
    const firstOption = document.querySelector('.option-btn') as HTMLElement;
    fireEvent.click(firstOption);
    fireEvent.click(screen.getByRole('button', { name: /Check Answer/i }));
    expect(document.querySelector('.option-btn.correct')).not.toBeNull();

    // Exit unit and test Skills Hub (Hören -> Transcript unlock, Lesen, Sprechen, Schreiben)
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /Skills/i })[0]);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Durchsage am Hauptbahnhof/i })
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Falsch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gleis 7' }));
    fireEvent.click(screen.getByRole('button', { name: /Check Answers & Reveal Transcript/i }));
    expect(screen.getByText(/Audio Transcript:/i)).toBeInTheDocument();

    // Switch to Lesen
    fireEvent.click(screen.getByRole('button', { name: /Lesen/i }));
    expect(screen.getByText(/Liebe Grüße von Lukas/i)).toBeInTheDocument();

    // Switch to Sprechen and score a sentence
    fireEvent.click(screen.getByRole('button', { name: /Sprechen/i }));
    fireEvent.change(screen.getByPlaceholderText(/Recognized speech appears here/i), {
      target: { value: 'Guten Tag ich heiße Tanvir und komme aus Bangladesch' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Score Match/i }));
    expect(screen.getByText('100%')).toBeInTheDocument();

    // Switch to Schreiben and run offline check
    fireEvent.click(screen.getByRole('button', { name: /Schreiben/i }));
    fireEvent.click(screen.getByRole('button', { name: /Use Template/i }));
    fireEvent.click(screen.getByRole('button', { name: /Check Offline/i }));
    await waitFor(() => {
      expect(screen.getByText(/Offline Check:/i)).toBeInTheDocument();
    });

    // Switch to B1 filter in Skills
    fireEvent.click(screen.getByRole('button', { name: 'B1' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Goethe B1 Teil 1: Neue Wohnung/i })).toBeInTheDocument();
    });

    // Open Learning Path and verify A2 and B1 units unlock (25 each)
    fireEvent.click(screen.getAllByRole('button', { name: /Units/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /A2 \(25\)/i }));
    expect(screen.getByText(/A2 • Unit 1 •/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /B1 \(25\)/i }));
    expect(screen.getByText(/B1 • Unit 1 •/i)).toBeInTheDocument();

    // Open Progress Dashboard from top bar and verify 4 skills + A1/A2/B1 cards + 2401 total words
    fireEvent.click(screen.getByRole('button', { name: /Open progress dashboard/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Progress Dashboard/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Four Exam Skills Progress/i)).toBeInTheDocument();
    expect(screen.getByText(/Level Progress \(A1 • A2 • B1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1,300 total/i)).toBeInTheDocument();
    expect(screen.getByText(/2,400 total/i)).toBeInTheDocument();
    expect(screen.getByText(/Last 7 Days Activity/i)).toBeInTheDocument();

    // Open Exam Mode from bottom/rail navigation -> check Tips + Mock Exam
    fireEvent.click(screen.getAllByRole('button', { name: /Exam/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Exam Mode & Tips/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /A1 Exam Tips/i }));
    expect(screen.getAllByText(/What Examiners Expect/i)).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: /A1 Mock Exam/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start A1 Mock Exam/i }));
    fireEvent.click(screen.getByRole('button', { name: /4\. Sprechen/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Exam & Get Prediction/i }));
    await waitFor(() => {
      expect(screen.getByText(/Scores by Module/i)).toBeInTheDocument();
      expect(screen.getByText(/Weak Topics to Strengthen/i)).toBeInTheDocument();
    });

    // Open AI Mode without key -> confirm bilingual notice + CTA to Settings
    fireEvent.click(screen.getByRole('button', { name: /Open AI Mode/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Add a Gemini API Key to Unlock AI Mode/i })).toBeInTheDocument();
    });

    // Navigate to Settings via CTA and verify AI key controls, Google Sign-In, Reminder
    fireEvent.click(screen.getByRole('button', { name: /Go to Settings to Add Key/i }));
    await waitFor(() => {
      expect(screen.getByText(/Google Sign-In & Cloud Progress Save/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Gemini API Key/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Gemini Model Name/i)).toHaveValue('gemini-3.6-flash');
    expect(screen.getByRole('button', { name: /Test key/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Sign in with Google to Save Progress/i })).toBeInTheDocument();
    expect(screen.getByText(/Daily Study Reminder/i)).toBeInTheDocument();
  });
});
