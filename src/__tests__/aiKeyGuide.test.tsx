import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../ai', () => ({
  testAICredentials: vi.fn(),
}));

import { testAICredentials } from '../ai';
import { AIKeyGuide } from '../components/AIKeyGuide';

const KEY = 'AIzaFAKEKEYFAKEKEYFAKEKEY12345';

function setup() {
  const onSaveKey = vi.fn().mockResolvedValue(undefined);
  render(<AIKeyGuide lang="en" model="gemini-x" onSaveKey={onSaveKey} onClose={vi.fn()} onOpenSettings={vi.fn()} />);
  return { onSaveKey, input: screen.getByLabelText('Gemini API key') };
}

describe('AIKeyGuide', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects keys with spaces without calling the API', () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: 'not a key at all really' } });
    expect(screen.getByText(/contains spaces/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /check and turn on/i })).toBeDisabled();
    expect(testAICredentials).not.toHaveBeenCalled();
  });

  it('shows the error and does not save when the key fails', async () => {
    vi.mocked(testAICredentials).mockResolvedValue({ ok: false, code: 'auth', messageBn: 'bn', messageEn: 'Key rejected' } as never);
    const { input, onSaveKey } = setup();
    fireEvent.change(input, { target: { value: KEY } });
    fireEvent.click(screen.getByRole('button', { name: /check and turn on/i }));
    expect(await screen.findByText('Key rejected')).toBeInTheDocument();
    expect(onSaveKey).not.toHaveBeenCalled();
  });

  it('saves a valid key', async () => {
    vi.mocked(testAICredentials).mockResolvedValue({ ok: true, data: 'ok' } as never);
    const { input, onSaveKey } = setup();
    fireEvent.change(input, { target: { value: ` ${KEY} ` } });
    fireEvent.click(screen.getByRole('button', { name: /check and turn on/i }));
    await waitFor(() => expect(onSaveKey).toHaveBeenCalledWith(KEY));
    expect(await screen.findByText(/AI tutor is on/i)).toBeInTheDocument();
  });
});
