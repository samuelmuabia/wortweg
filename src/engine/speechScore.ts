export interface WordMatchToken {
  target: string;
  matched: boolean;
}

export interface SpeechMatchResult {
  score: number; // 0-100
  tokens: WordMatchToken[];
  spokenNormalized: string;
}

function normalizeGerman(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function rawTokens(text: string): string[] {
  return text
    .replace(/[.,!?;:"„“()]/g, '')
    .split(/\s+/)
    .filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function isTokenFuzzyMatch(targetNorm: string, spokenPool: string[]): boolean {
  for (const s of spokenPool) {
    if (s === targetNorm) return true;
    const maxDist = targetNorm.length >= 6 ? 2 : targetNorm.length >= 4 ? 1 : 0;
    if (maxDist > 0 && levenshtein(targetNorm, s) <= maxDist) {
      return true;
    }
  }
  return false;
}

export function scorePronunciation(targetSentence: string, spokenText: string): SpeechMatchResult {
  const displayTokens = rawTokens(targetSentence);
  const normTargets = normalizeGerman(targetSentence);
  const normSpoken = normalizeGerman(spokenText);

  if (normTargets.length === 0) {
    return { score: 0, tokens: [], spokenNormalized: '' };
  }

  let matchedCount = 0;
  const tokens: WordMatchToken[] = displayTokens.map((raw, idx) => {
    const norm = normTargets[idx] ?? raw.toLowerCase();
    const matched = normSpoken.length > 0 && isTokenFuzzyMatch(norm, normSpoken);
    if (matched) matchedCount += 1;
    return { target: raw, matched };
  });

  const score = Math.round((matchedCount / displayTokens.length) * 100);
  return {
    score,
    tokens,
    spokenNormalized: normSpoken.join(' '),
  };
}
