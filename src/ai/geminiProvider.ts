import type { AIErrorCode, AIProvider, AIStructuredRequest, AIStructuredResult } from './provider';
import { DEFAULT_GEMINI_MODEL, normalizeModelName } from './keyStore';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_TIMEOUT_MS = 25_000;
const FALLBACK_FLASH_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.6-flash',
] as const;
// Tried one after another at run time when the chosen model is out of quota or unavailable.
const RUNTIME_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
] as const;

function sanitizeApiMessage(msg: string): string {
  return msg.replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]').trim().slice(0, 180);
}

function isAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'AbortError'
  );
}

function mapHttpError(
  status: number,
  apiMessage = ''
): { code: AIErrorCode; messageBn: string; messageEn: string } {
  const safeMsg = sanitizeApiMessage(apiMessage);
  const keyProblem = /api key not valid|api_key_invalid|unregistered/i.test(safeMsg);

  if (status === 404 || (status === 400 && /model|not found|is not supported/i.test(safeMsg) && !keyProblem)) {
    return {
      code: 'unknown',
      messageBn:
        `এই AI মডেলটি আপনার কীর জন্য পাওয়া যায়নি (HTTP ${status})। Settings-এ "${DEFAULT_GEMINI_MODEL}" বা "কী পরীক্ষা করুন" চাপুন।${safeMsg ? ` (${safeMsg})` : ''}`,
      messageEn:
        `This AI model is unavailable for your key (HTTP ${status}). Try "${DEFAULT_GEMINI_MODEL}" or tap "Test key" to auto-detect a working model.${safeMsg ? ` (${safeMsg})` : ''}`,
    };
  }

  if (status === 400 && !keyProblem) {
    return {
      code: 'unknown',
      messageBn: `AI অনুরোধটি গ্রহণযোগ্য হয়নি (HTTP 400)। ${safeMsg ? `কারণ: ${safeMsg}` : ''}`.trim(),
      messageEn: `The AI request was rejected (HTTP 400). ${safeMsg ? `Reason: ${safeMsg}` : ''}`.trim(),
    };
  }

  if (status === 403) {
    const restrictionHint = /referer|android|blocked|ip|origin/i.test(safeMsg);
    const apiDisabledHint = /has not been used|disabled|not enabled/i.test(safeMsg);
    if (restrictionHint) {
      return {
        code: 'invalid_key',
        messageBn: `API Key-তে অ্যাপ/ওয়েবসাইট Restriction থাকার কারণে ব্লক হয়েছে (HTTP 403)। Google AI Studio / Cloud Console-এ Key restriction "None" রাখুন।${safeMsg ? ` (${safeMsg})` : ''}`,
        messageEn: `API key was blocked by application/referrer restrictions (HTTP 403). Set Key restrictions to "None" in Google AI Studio / Cloud Console.${safeMsg ? ` (${safeMsg})` : ''}`,
      };
    }
    if (apiDisabledHint) {
      return {
        code: 'invalid_key',
        messageBn: `এই প্রজেক্টে Generative Language API চালু নেই (HTTP 403)। Google AI Studio থেকে নতুন কী তৈরি করুন।${safeMsg ? ` (${safeMsg})` : ''}`,
        messageEn: `Generative Language API is not enabled for this key's project (HTTP 403). Create a new key in Google AI Studio.${safeMsg ? ` (${safeMsg})` : ''}`,
      };
    }
    return {
      code: 'invalid_key',
      messageBn: `Gemini API Key-টি অনুমোদিত নয় বা বাতিল হয়েছে (HTTP 403)।${safeMsg ? ` (${safeMsg})` : ''}`,
      messageEn: `Gemini API key is invalid or unauthorized (HTTP 403).${safeMsg ? ` (${safeMsg})` : ''}`,
    };
  }

  if (status === 400 || status === 401) {
    return {
      code: 'invalid_key',
      messageBn: `Gemini API Key-টি সঠিক নয় বা অনুমোদিত নয় (HTTP ${status})। Settings থেকে কীটি পরীক্ষা করুন।${safeMsg ? ` (${safeMsg})` : ''}`,
      messageEn: `Gemini API key is invalid or unauthorized (HTTP ${status}). Please check your key in Settings.${safeMsg ? ` (${safeMsg})` : ''}`,
    };
  }

  if (status === 429) {
    const zeroLimit = /limit:\s*0|free_tier/i.test(safeMsg);
    return {
      code: 'rate_limit',
      messageBn: zeroLimit
        ? `এই মডেলের ফ্রি কোটা বর্তমানে বন্ধ/০ (HTTP 429)। অন্য মডেল (যেমন gemini-2.5-flash-lite) চেষ্টা করুন অথবা কী পরীক্ষা করুন।${safeMsg ? ` (${safeMsg})` : ''}`
        : `API ব্যবহারের সীমা (Quota/Rate limit) সাময়িকভাবে শেষ (HTTP 429)। একটু পর আবার চেষ্টা করুন।${safeMsg ? ` (${safeMsg})` : ''}`,
      messageEn: zeroLimit
        ? `Free-tier quota for this model is 0 or restricted (HTTP 429). Try another Flash model (e.g. gemini-2.5-flash-lite) or tap "Test key".${safeMsg ? ` (${safeMsg})` : ''}`
        : `Gemini quota/rate limit reached (HTTP 429). Please wait a moment and try again.${safeMsg ? ` (${safeMsg})` : ''}`,
    };
  }

  return {
    code: 'unknown',
    messageBn: `সার্ভার থেকে ত্রুটি এসেছে (HTTP ${status})।${safeMsg ? ` (${safeMsg})` : ''}`,
    messageEn: `Gemini service returned HTTP ${status}.${safeMsg ? ` (${safeMsg})` : ''}`,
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
  const model = normalizeModelName(credentials.model) || DEFAULT_GEMINI_MODEL;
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
          ...(typeof req.maxOutputTokens === 'number'
            ? { maxOutputTokens: req.maxOutputTokens }
            : {}),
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
    if (isAbortError(err)) {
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

interface ListModelsOutcome {
  ok: boolean;
  models: string[];
  code?: AIErrorCode;
  messageBn?: string;
  messageEn?: string;
}

async function listAvailableFlashModels(apiKey: string): Promise<ListModelsOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7_000);
  try {
    const res = await fetch(`${GEMINI_BASE}?pageSize=50`, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey.trim() },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      let apiMessage = '';
      try {
        const errBody = (await res.json()) as { error?: { message?: string } };
        apiMessage = String(errBody?.error?.message ?? '');
      } catch {
        // Ignore body parse errors
      }
      const mapped = mapHttpError(res.status, apiMessage);
      return { ok: false, models: [], ...mapped };
    }
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const ids = (data.models ?? [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => normalizeModelName(m.name))
      .filter(Boolean);
    ids.sort((a, b) => {
      const score = (id: string) =>
        id === DEFAULT_GEMINI_MODEL
          ? 0
          : /flash-lite/i.test(id)
            ? 2
            : /flash/i.test(id) && !/image|tts|audio|live|thinking/i.test(id)
              ? 1
              : 3;
      return score(a) - score(b);
    });
    return { ok: true, models: ids };
  } catch (err) {
    clearTimeout(timer);
    if (isAbortError(err)) {
      return {
        ok: false,
        models: [],
        code: 'timeout',
        messageBn: 'Google AI সার্ভারে (generativelanguage.googleapis.com) সংযোগ টাইমআউট হয়েছে। VPN/ফায়ারওয়াল/ইন্টারনেট পরীক্ষা করুন।',
        messageEn: 'Connection to generativelanguage.googleapis.com timed out. Check VPN, firewall, ad-blocker, or network.',
      };
    }
    return {
      ok: false,
      models: [],
      code: 'offline',
      messageBn: 'Google AI সার্ভারে পৌঁছানো যায়নি। নেটওয়ার্ক বা ব্রাউজার ব্লকার পরীক্ষা করুন।',
      messageEn: 'Could not reach generativelanguage.googleapis.com. Check network or browser blockers.',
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
    // If the chosen model fails (overloaded, 404, 429 quota, or timeout), walk down a list of other
    // models. Free-tier quota is counted per model, so another model often still has room.
    const chosen = normalizeModelName(credentials.model) || DEFAULT_GEMINI_MODEL;
    type Failed = Extract<typeof first, { ok: false }>;
    const canFallBack = (r: typeof first): r is Failed =>
      !r.ok && (r.retryableServer || r.status === 404 || r.status === 429 || r.code === 'timeout');
    if (canFallBack(first)) {
      const chain = [DEFAULT_GEMINI_MODEL, ...RUNTIME_FALLBACK_MODELS]
        .filter((m, i, all) => m !== chosen && all.indexOf(m) === i)
        .slice(0, 4);
      let last: Failed = first;
      for (const model of chain) {
        const attempt = await callGeminiOnce({ ...credentials, model }, req);
        if (attempt.ok) {
          return { ok: true, data: attempt.data, usedModel: model };
        }
        if (attempt.code === 'invalid_key') {
          last = attempt;
          break;
        }
        last = attempt;
        if (!canFallBack(attempt)) break;
      }
      // Report the most useful reason: the quota error beats a later 404 for a model the key lacks.
      if (last.status === 404 && first.status === 429) last = first;
      first = last;
    }
    if (first.ok) {
      return { ok: true, data: first.data, usedModel: chosen };
    }

    if (first.retryableSchema) {
      // Retry strictly once when JSON/schema validation fails
      const retry = await callGeminiOnce(
        credentials,
        req,
        'IMPORTANT RETRY: Your previous JSON failed strict schema validation. Return ONLY clean valid JSON matching all required fields, enum types, and exact option values.'
      );
      if (retry.ok) {
        return { ok: true, data: retry.data, usedModel: chosen };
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
    const pingReq: AIStructuredRequest<{ ok: true }> = {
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
    };

    const chosen = normalizeModelName(credentials.model) || DEFAULT_GEMINI_MODEL;
    const primary = await this.generateStructured({ apiKey: credentials.apiKey, model: chosen }, pingReq);
    if (primary.ok) {
      return {
        ok: true as const,
        data: { ok: true as const, activeModel: primary.usedModel ?? chosen },
      };
    }

    if (
      primary.code === 'no_key' ||
      primary.code === 'offline' ||
      primary.code === 'invalid_key'
    ) {
      return primary;
    }

    // Check which models actually exist for this key on Google AI Studio before more timeouts.
    const listOutcome = await listAvailableFlashModels(credentials.apiKey);
    if (!listOutcome.ok) {
      if (listOutcome.code === 'invalid_key' || listOutcome.code === 'timeout' || listOutcome.code === 'offline') {
        return {
          ok: false as const,
          code: listOutcome.code,
          messageBn: listOutcome.messageBn ?? primary.messageBn,
          messageEn: listOutcome.messageEn ?? primary.messageEn,
        };
      }
    }

    const tried = new Set<string>([
      chosen,
      chosen !== DEFAULT_GEMINI_MODEL ? DEFAULT_GEMINI_MODEL : 'gemini-2.5-flash',
    ]);
    const candidates = [...new Set([...listOutcome.models, ...FALLBACK_FLASH_MODELS])].filter(
      (id) =>
        id &&
        !tried.has(id) &&
        /flash/i.test(id) &&
        !/image|tts|audio|live|thinking|robotics/i.test(id)
    );

    for (const candidate of candidates.slice(0, 2)) {
      const probe = await callGeminiOnce({ apiKey: credentials.apiKey, model: candidate }, pingReq);
      if (probe.ok) {
        return { ok: true as const, data: { ok: true as const, activeModel: candidate } };
      }
      if (probe.code === 'invalid_key') {
        return {
          ok: false as const,
          code: probe.code,
          messageBn: probe.messageBn,
          messageEn: probe.messageEn,
        };
      }
    }

    if (listOutcome.ok && listOutcome.models.length > 0) {
      const sample = listOutcome.models.slice(0, 4).join(', ');
      return {
        ok: false as const,
        code: primary.code,
        messageBn: `${primary.messageBn} (আপনার কীর জন্য চালু মডেল: ${sample})`,
        messageEn: `${primary.messageEn} (Models available on your key: ${sample})`,
      };
    }

    return primary;
  },
};
