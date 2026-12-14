import type { AIErrorCode, AIProvider, AIStructuredRequest, AIStructuredResult } from './provider';
import { DEFAULT_GEMINI_MODEL } from './keyStore';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_TIMEOUT_MS = 25_000;

function mapHttpError(
  status: number,
  apiMessage = ''
): { code: AIErrorCode; messageBn: string; messageEn: string } {
  const keyProblem = /api key not valid|api_key_invalid|permission_denied|unregistered/i.test(apiMessage);
  if (status === 404 || (status === 400 && /model/i.test(apiMessage) && !keyProblem)) {
    return {
      code: 'unknown',
      messageBn:
        'এই AI মডেলের নাম পাওয়া যায়নি বা আপনার কীর জন্য চালু নেই। Settings-এ মডেলের নাম বদলে (যেমন gemini-3.6-flash) আবার চেষ্টা করুন।',
      messageEn:
        'This AI model name was not found or is not available for your key. Change the model name in Settings (for example gemini-3.6-flash) and try again.',
    };
  }
  if (status === 400 && !keyProblem) {
    return {
      code: 'unknown',
      messageBn: `AI অনুরোধটি গ্রহণযোগ্য হয়নি (HTTP 400)। ${apiMessage ? `কারণ: ${apiMessage.slice(0, 160)}` : ''}`.trim(),
      messageEn: `The AI request was rejected (HTTP 400). ${apiMessage ? `Reason: ${apiMessage.slice(0, 160)}` : ''}`.trim(),
    };
  }
  if (status === 400 || status === 401 || status === 403) {
    return {
      code: 'invalid_key',
      messageBn: 'Gemini API Key-টি সঠিক নয় বা অনুমোদিত নয়। Settings থেকে কীটি পরীক্ষা করুন।',
      messageEn: 'Gemini API key is invalid or unauthorized. Please check your key in Settings.',
    };
  }
  if (status === 429) {
    return {
      code: 'rate_limit',
      messageBn: 'API ব্যবহারের সীমা (Quota/Rate limit) সাময়িকভাবে শেষ। একটু পর আবার চেষ্টা করুন।',
      messageEn: 'Gemini quota/rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    code: 'unknown',
    messageBn: `সার্ভার থেকে ত্রুটি এসেছে (HTTP ${status})। অফলাইন কনটেন্ট চালু রয়েছে।`,
    messageEn: `Gemini service returned HTTP ${status}. Offline content remains available.`,
  };
}

function extractTextCandidate(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
    .candidates;
  const parts = candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('');
  return text ? text : null;
}

function cleanJsonString(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function callGeminiOnce<T>(
  credentials: { apiKey: string; model: string },
  req: AIStructuredRequest<T>,
  extraRepairInstruction?: string
): Promise<
  | { ok: true; data: T }
  | {
      ok: false;
      retryableSchema: boolean;
      retryableServer?: boolean;
      status?: number;
      code: AIErrorCode;
      messageBn: string;
      messageEn: string;
    }
> {
  const key = credentials.apiKey.trim();
  const model = (credentials.model || DEFAULT_GEMINI_MODEL).trim();
  const endpoint = `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const combinedPrompt = extraRepairInstruction
      ? `${req.userPrompt}\n\n${extraRepairInstruction}`
      : req.userPrompt;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: req.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: combinedPrompt }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: req.responseSchema,
          temperature: Math.min(0.4, Math.max(0.1, req.temperature)),
        },
      }),
    });

    clearTimeout(timer);

    if (!res.ok) {
      let apiMessage = '';
      try {
        const errBody = (await res.json()) as { error?: { message?: string } };
        apiMessage = String(errBody?.error?.message ?? '');
      } catch {
        // Body was not JSON; the status code is enough.
      }
      return {
        ok: false,
        retryableSchema: false,
        retryableServer: res.status >= 500 && res.status < 600,
        status: res.status,
        ...mapHttpError(res.status, apiMessage),
      };
    }

    const rawBody = (await res.json()) as unknown;
    const text = extractTextCandidate(rawBody);
    if (!text) {
      return {
        ok: false,
        retryableSchema: true,
        code: 'invalid_schema',
        messageBn: 'AI থেকে অপ্রত্যাশিত বা খালি উত্তর এসেছে।',
        messageEn: 'Received an empty response from the AI model.',
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleanJsonString(text));
    } catch {
      return {
        ok: false,
        retryableSchema: true,
        code: 'invalid_schema',
        messageBn: 'AI-এর উত্তরটি সঠিক JSON ফরম্যাটে ছিল না।',
        messageEn: 'AI response was not valid JSON.',
      };
    }

    const validated = req.validator(parsed);
    if (!validated) {
      return {
        ok: false,
        retryableSchema: true,
        code: 'invalid_schema',
        messageBn: 'AI উত্তরটি অ্যাপের মানদণ্ড পূরণ করেনি।',
        messageEn: 'AI response failed content safety/schema checks.',
      };
    }

    return { ok: true, data: validated };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        retryableSchema: false,
        code: 'timeout',
        messageBn: 'অনুরোধের সময় শেষ হয়েছে (Timeout)। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
        messageEn: 'Request timed out. Please check your connection and try again.',
      };
    }
    return {
      ok: false,
      retryableSchema: false,
      code: 'offline',
      messageBn: 'নেটওয়ার্ক সংযোগ পাওয়া যায়নি। আপনি অফলাইনে থাকলে বিল্ট-ইন পাঠ ব্যবহার করতে পারেন।',
      messageEn: 'Network unavailable. Built-in offline content remains fully usable.',
    };
  }
}

export const geminiProvider: AIProvider = {
  id: 'gemini',

  async generateStructured<T>(
    credentials: { apiKey: string; model: string },
    req: AIStructuredRequest<T>
  ): Promise<AIStructuredResult<T>> {
    if (!credentials.apiKey.trim()) {
      return {
        ok: false,
        code: 'no_key',
        messageBn: 'Settings-এ Gemini API Key যোগ করলে এই AI সুবিধা চালু হবে।',
        messageEn: 'Add a Gemini API key in Settings to enable this AI feature.',
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        code: 'offline',
        messageBn: 'আপনি এখন অফলাইনে আছেন। ইন্টারনেট চালু হলে আবার চেষ্টা করুন।',
        messageEn: 'You appear to be offline. Try again when connected to the internet.',
      };
    }

    // Gemini often answers 503 "overloaded" for a moment: retry with growing pauses (1.5s, 3s, 6s).
    const callWithRetry = async (creds: { apiKey: string; model: string }) => {
      let res = await callGeminiOnce(creds, req);
      for (const wait of [1500, 3000, 6000]) {
        if (res.ok || !res.retryableServer) break;
        await new Promise((r) => setTimeout(r, wait));
        res = await callGeminiOnce(creds, req);
      }
      return res;
    };

    let first = await callWithRetry(credentials);
    // If the chosen model keeps failing (overloaded or not available for this key), fall back once to the default model.
    const chosen = (credentials.model || DEFAULT_GEMINI_MODEL).trim();
    if (
      !first.ok &&
      chosen !== DEFAULT_GEMINI_MODEL &&
      (first.retryableServer || first.status === 404)
    ) {
      const fallback = await callWithRetry({ ...credentials, model: DEFAULT_GEMINI_MODEL });
      if (fallback.ok) return { ok: true, data: fallback.data };
    }
    if (first.ok) {
      return { ok: true, data: first.data };
    }

    if (first.retryableSchema) {
      // Retry strictly once when JSON/schema validation fails
      const retry = await callGeminiOnce(
        credentials,
        req,
        'IMPORTANT RETRY: Your previous JSON failed strict schema validation. Return ONLY clean valid JSON matching all required fields, enum types, and exact option values.'
      );
      if (retry.ok) {
        return { ok: true, data: retry.data };
      }
      return {
        ok: false,
        code: retry.code,
        messageBn: retry.messageBn,
        messageEn: retry.messageEn,
      };
    }

    return {
      ok: false,
      code: first.code,
      messageBn: first.messageBn,
      messageEn: first.messageEn,
    };
  },

  async testKey(credentials: { apiKey: string; model: string }) {
    return this.generateStructured(credentials, {
      systemInstruction: 'Return JSON {"ok": true}.',
      userPrompt: 'Ping check.',
      responseSchema: {
        type: 'OBJECT',
        required: ['ok'],
        properties: { ok: { type: 'BOOLEAN' } },
      },
      temperature: 0.1,
      timeoutMs: 12_000,
      validator: (raw) =>
        typeof raw === 'object' && raw !== null && (raw as { ok?: boolean }).ok === true
          ? { ok: true as const }
          : null,
    });
  },
};
