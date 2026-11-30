/**
 * Fine Print - Quote Verification Engine
 * Validates that every AI-generated citation quote strictly exists on the cited page.
 * Uses normalized exact substring search and fuzzy similarity (threshold >= 0.90).
 */

export function normalizeText(str = '') {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Calculates Levenshtein distance between two short strings
 */
function levenshteinDistance(s1, s2) {
  const m = s1.length;
  const n = s2.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }
  return dp[m][n];
}

/**
 * Check if quote exists on the given page text.
 * Returns { verified: boolean, score: number, matchedQuote?: string }
 */
export function verifyQuoteOnPage(quote, pageText) {
  if (!quote || !pageText) {
    return { verified: false, score: 0 };
  }

  const normQuote = normalizeText(quote);
  const normPage = normalizeText(pageText);

  if (normQuote.length === 0 || normPage.length === 0) {
    return { verified: false, score: 0 };
  }

  // 1. Direct normalized substring match
  if (normPage.includes(normQuote)) {
    return { verified: true, score: 1.0, matchedQuote: quote };
  }

  // 2. Sliding window fuzzy matching for near-exact quotes (e.g. minor OCR/whitespace variation)
  const quoteWords = normQuote.split(' ');
  const pageWords = normPage.split(' ');
  const windowLen = quoteWords.length;

  if (windowLen <= 0 || pageWords.length < windowLen) {
    // If page is shorter than quote, check overall similarity
    const maxLen = Math.max(normQuote.length, normPage.length);
    const dist = levenshteinDistance(normQuote, normPage);
    const score = 1 - (dist / maxLen);
    return { verified: score >= 0.90, score };
  }

  let bestScore = 0;
  let bestWindowText = '';

  // Slide window of word length [windowLen - 2, windowLen + 2]
  for (let delta = -1; delta <= 1; delta++) {
    const curLen = windowLen + delta;
    if (curLen <= 0) continue;

    for (let i = 0; i <= pageWords.length - curLen; i++) {
      const windowStr = pageWords.slice(i, i + curLen).join(' ');
      const maxL = Math.max(normQuote.length, windowStr.length);
      if (maxL === 0) continue;

      // Quick length heuristic
      if (Math.abs(normQuote.length - windowStr.length) / maxL > 0.15) {
        continue;
      }

      const dist = levenshteinDistance(normQuote, windowStr);
      const score = 1 - (dist / maxL);

      if (score > bestScore) {
        bestScore = score;
        bestWindowText = windowStr;
      }

      if (bestScore >= 0.95) break;
    }
    if (bestScore >= 0.95) break;
  }

  return {
    verified: bestScore >= 0.90,
    score: Math.round(bestScore * 100) / 100,
    matchedQuote: bestScore >= 0.90 ? bestWindowText : null
  };
}
