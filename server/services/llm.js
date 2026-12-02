import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

/**
 * Attempts to safely extract and repair JSON from model output
 */
export function extractAndParseJSON(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty text from model');
  }

  // 1. Direct parse attempt
  try {
    return JSON.parse(rawText.trim());
  } catch (_) {
    // Continue to repair
  }

  // 2. Strip markdown code fences ```json ... ```
  let cleaned = rawText
    .replace(/^```json\s*/im, '')
    .replace(/^```\s*/im, '')
    .replace(/\s*```$/im, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    // Continue
  }

  // 3. Extract outermost { ... } or [ ... ]
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = cleaned.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(candidate);
    } catch (_) {
      // Simple repair: replace trailing commas before } or ]
      const repaired = candidate
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":');
      try {
        return JSON.parse(repaired);
      } catch (err) {
        // Failed
      }
    }
  }

  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const candidate = cleaned.slice(firstBracket, lastBracket + 1);
    try {
      return JSON.parse(candidate);
    } catch (_) {}
  }

  throw new Error('Could not parse valid JSON from model response');
}

/**
 * Single provider interface: callLLM(prompt, schema)
 * Supports Gemini API (default), OpenAI, or local heuristic fallback
 */
export async function callLLM(prompt, schema = null, options = {}) {
  const retries = options.retries !== undefined ? options.retries : 2;

  const explicitProvider = (process.env.LLM_PROVIDER || '').toLowerCase();
  const useOllama =
    explicitProvider === 'ollama' ||
    (!explicitProvider && !process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) ||
    (!explicitProvider && Boolean(process.env.SAMBANOVA_API_KEY));
  const timeoutMs = options.timeout || (useOllama ? 60000 : 15000);
  const sambanovaKey = process.env.SAMBANOVA_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (useOllama) {
        return await callOllama(prompt, timeoutMs);
      } else if (sambanovaKey) {
        return await callSambaNova(prompt, sambanovaKey, timeoutMs);
      } else if (geminiKey) {
        return await callGemini(prompt, geminiKey, timeoutMs);
      } else if (openaiKey) {
        return await callOpenAI(prompt, openaiKey, timeoutMs);
      } else {
        // Fallback demo engine when no API keys are provided
        return callLocalFallback(prompt, schema);
      }
    } catch (err) {
      if (attempt === retries) {
        console.error(`[LLM Error after ${retries + 1} attempts]:`, err.message);
        // Do not silently treat a demo fallback response as a successful Ollama response
        if (useOllama) {
          const error = new Error('Ollama LLM call failed: ' + err.message);
          error.code = err.name === 'AbortError' ? 'LLM_TIMEOUT' : 'OLLAMA_ERROR';
          error.hint = 'Ensure Ollama is running at http://127.0.0.1:11434 with model qwen2.5:3b.';
          throw error;
        }
        // If external API failed, fallback gracefully to local engine for uninterrupted demo
        if (sambanovaKey || geminiKey || openaiKey) {
          console.warn('[LLM] Falling back to intelligent local fallback engine.');
          return callLocalFallback(prompt, schema);
        }
        const error = new Error('LLM call failed: ' + err.message);
        error.code = err.name === 'AbortError' ? 'LLM_TIMEOUT' : 'LLM_BAD_JSON';
        error.hint = 'The AI model timed out or returned invalid format. Please retry.';
        throw error;
      }
      // Brief delay before retry
      await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
    }
  }
}

/**
 * Call Google Gemini API
 */
async function callGemini(prompt, apiKey, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      }),
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 429) {
        const error = new Error('Rate limit exceeded');
        error.code = 'RATE_LIMITED';
        error.hint = 'LLM rate limit reached. Please wait a few seconds and try again.';
        throw error;
      }
      throw new Error(`Gemini API error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return extractAndParseJSON(candidateText);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call local Ollama /api/chat endpoint (non-streaming)
 */
async function callOllama(prompt, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const baseUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const modelName = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
  const url = `${baseUrl}/api/chat`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: prompt }],
        stream: false,
        format: 'json',
        options: { temperature: 0.1 }
      }),
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama API error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const candidateText = data.message?.content;
    return extractAndParseJSON(candidateText);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call SambaNova OpenAI-compatible API
 */
async function callSambaNova(prompt, apiKey, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const baseUrl = (process.env.SAMBANOVA_BASE_URL || 'https://api.sambanova.ai/v1').replace(/\/+$/, '');
  const modelName = process.env.SAMBANOVA_MODEL || 'MiniMax-M3.1-Flash';
  const url = `${baseUrl}/chat/completions`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      }),
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 429) {
        const error = new Error('Rate limit exceeded');
        error.code = 'RATE_LIMITED';
        error.hint = 'API rate limit reached. Please wait a few seconds.';
        throw error;
      }
      throw new Error(`SambaNova API error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const candidateText = data.choices?.[0]?.message?.content;
    return extractAndParseJSON(candidateText);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call OpenAI API
 */
async function callOpenAI(prompt, apiKey, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const modelName = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const url = 'https://api.openai.com/v1/chat/completions';

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      }),
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 429) {
        const error = new Error('Rate limit exceeded');
        error.code = 'RATE_LIMITED';
        error.hint = 'API rate limit reached. Please wait a few seconds.';
        throw error;
      }
      throw new Error(`OpenAI API error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const candidateText = data.choices?.[0]?.message?.content;
    return extractAndParseJSON(candidateText);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Intelligent local fallback when running without API keys or during offline demo
 */
function callLocalFallback(prompt, schema) {
  // Check if this is an ask prompt
  if (prompt.includes('QUESTION:')) {
    const questionMatch = prompt.match(/QUESTION:\s*([\s\S]*?)\n\nDOCUMENT PAGES:/i);
    const question = questionMatch ? questionMatch[1].trim().toLowerCase() : '';

    // Check document pages text in the prompt
    const pageBlocks = [...prompt.matchAll(/--- START PAGE (\d+) ---\n([\s\S]*?)--- END PAGE \1 ---/g)];

    // Check for rare or missing key nouns: if query has specific rare words not in retrieved pages, it's not found
    const allRetrievedText = pageBlocks.map(m => m[2]).join(' ').toLowerCase();
    const specificTerms = question.split(/\s+/).filter(w => w.length > 4 && !['university', 'residence', 'student', 'housing', 'hall'].includes(w));
    const hasMissingKeyConcept = specificTerms.length > 0 && specificTerms.every(term => !allRetrievedText.includes(term));
    if (hasMissingKeyConcept) {
      return {
        found: false,
        answer: 'Fine Print could not find proof of this in the document. As per our core thesis, we never guess.',
        confidence: 'low',
        citations: []
      };
    }

    // Try keyword matching against page blocks
    for (const match of pageBlocks) {
      const pageNum = parseInt(match[1], 10);
      const pageContent = match[2];

      const sentences = pageContent.split(/(?<=[.?!])\s+/);
      for (const sentence of sentences) {
        let sClean = sentence.replace(/HEADING:[^\n]*\n?/gi, '').replace(/\n/g, ' ').trim();
        if (sClean.length < 20) continue;

        const qWords = question.split(/\s+/).filter(w => w.length > 3);
        const matchCount = qWords.filter(w => sClean.toLowerCase().includes(w)).length;

        if (matchCount >= 2 || (qWords.length === 1 && matchCount === 1)) {
          return {
            found: true,
            answer: `According to page ${pageNum}: ${sClean}`,
            confidence: 'high',
            citations: [
              {
                page: pageNum,
                quote: sClean
              }
            ]
          };
        }
      }
    }

    return {
      found: false,
      answer: 'This topic is not addressed in the provided document pages.',
      confidence: 'low',
      citations: []
    };
  }

  // Check if this is a scan prompt
  if (prompt.includes('CLAUSE CHECKLIST:')) {
    const pageBlocks = [...prompt.matchAll(/--- START PAGE (\d+) ---\n([\s\S]*?)--- END PAGE \1 ---/g)];
    const flags = [];

    const triggers = [
      { regex: /penalty|fine|charge of \$?(\d+)|forfeit/i, category: 'Penalty', severity: 'high', plain: 'You may be fined or face financial loss.', action: 'Adhere to guidelines to avoid financial penalties.' },
      { regex: /deadline|by no later than|prior to|due date|on or before/i, category: 'Deadline', severity: 'high', plain: 'Strict date limitation applies.', action: 'Mark calendar and complete obligation before deadline.' },
      { regex: /fee|deposit|billing|non-refundable/i, category: 'Fee', severity: 'medium', plain: 'Additional charges or deposits apply.', action: 'Budget for this fee and keep receipt.' },
      { regex: /evict|terminate|cancel|immediate suspension/i, category: 'Termination', severity: 'high', plain: 'Risk of immediate loss of housing or status.', action: 'Comply with regulations immediately to avoid termination.' },
      { regex: /exception|exempt|discretion|not liable/i, category: 'Exception', severity: 'medium', plain: 'The institution limits its liability or grants exceptions.', action: 'Review exception criteria carefully.' },
      { regex: /notice of (\d+)\s*days|written notice/i, category: 'Notice Period', severity: 'medium', plain: 'Advance notice must be formally submitted.', action: 'Submit written notice within required timeframe.' }
    ];

    for (const match of pageBlocks) {
      const pageNum = parseInt(match[1], 10);
      const pageContent = match[2];
      const sentences = pageContent.split(/(?<=[.?!])\s+/);

      for (const sentence of sentences) {
        let sClean = sentence.replace(/HEADING:[^\n]*\n?/gi, '').replace(/\n/g, ' ').trim();
        if (sClean.length < 25 || sClean.length > 250) continue;

        for (const trig of triggers) {
          if (trig.regex.test(sClean)) {
            flags.push({
              category: trig.category,
              severity: trig.severity,
              page: pageNum,
              quote: sClean,
              plainMeaning: trig.plain,
              action: trig.action,
              dueDate: trig.category === 'Deadline' ? '2026-12-15' : null
            });
            break;
          }
        }
      }
    }

    return { flags: flags.slice(0, 5) };
  }

  // Suggest prompt fallback
  return {
    suggestedQuestions: [
      'What are the penalties for late fee payment?',
      'Under what conditions can housing be terminated?',
      'What is the notice period required before vacating?',
      'Are security deposits refundable upon move-out?'
    ]
  };
}
