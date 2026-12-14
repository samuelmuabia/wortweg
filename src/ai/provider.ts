export type AIErrorCode =
  | 'no_key'
  | 'offline'
  | 'invalid_key'
  | 'rate_limit'
  | 'timeout'
  | 'invalid_schema'
  | 'unknown';

export interface AIStructuredRequest<T> {
  systemInstruction: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  temperature: number;
  validator: (raw: unknown) => T | null;
  timeoutMs?: number;
  maxOutputTokens?: number;
}

export type AIStructuredResult<T> =
  | { ok: true; data: T; usedModel?: string }
  | {
      ok: false;
      code: AIErrorCode;
      messageBn: string;
      messageEn: string;
    };

export interface AIProvider {
  readonly id: string;
  generateStructured<T>(
    credentials: { apiKey: string; model: string },
    req: AIStructuredRequest<T>
  ): Promise<AIStructuredResult<T>>;
  testKey(credentials: {
    apiKey: string;
    model: string;
  }): Promise<AIStructuredResult<{ ok: true; activeModel?: string }>>;
}
