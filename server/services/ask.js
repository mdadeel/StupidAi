import { BM25Index } from './bm25.js';
import { buildAskPrompt } from '../prompts/ask.v1.js';
import { callLLM } from './llm.js';
import { verifyQuoteOnPage } from './verification.js';
import { dbStore } from '../models/store.js';

// Cache BM25 indices per document
const bm25Indices = new Map();

export function getOrBuildBM25Index(documentId) {
  if (bm25Indices.has(documentId)) {
    return bm25Indices.get(documentId);
  }
  const pages = dbStore.getPages(documentId);
  const index = new BM25Index(pages);
  bm25Indices.set(documentId, index);
  return index;
}

export function invalidateBM25Index(documentId) {
  bm25Indices.delete(documentId);
}

/**
 * Executes the ask pipeline
 */
export async function answerQuestion(documentId, questionText) {
  const doc = dbStore.getDocument(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.code = 'DOC_NOT_FOUND';
    err.hint = 'The requested document does not exist.';
    throw err;
  }

  if (doc.status !== 'ready') {
    const err = new Error('Document is still processing');
    err.code = 'DOC_NOT_READY';
    err.hint = 'Please wait for document ingestion to complete before asking questions.';
    throw err;
  }

  const cleanQuestion = (questionText || '').trim();
  if (!cleanQuestion) {
    const err = new Error('Question cannot be empty');
    err.code = 'EMPTY_QUESTION';
    err.hint = 'Please enter a non-empty question.';
    throw err;
  }

  // 1. Retrieve top 8 pages using BM25
  const index = getOrBuildBM25Index(documentId);
  let retrievedPages = index.search(cleanQuestion, 8);

  // For document overview/meta questions, prioritize the opening/overview pages
  const isOverviewQuestion = /\b(purpose|overview|summary|summarize|about|topic|subject|introduction|scope|goal|main\s+idea)\b/i.test(cleanQuestion);
  if (isOverviewQuestion) {
    const openingPages = dbStore
      .getPages(documentId)
      .filter((p) => p.text && p.text.trim().length > 0)
      .slice(0, 4);
    const seen = new Set(openingPages.map((p) => p.pageNumber));
    retrievedPages = [
      ...openingPages,
      ...retrievedPages.filter((p) => !seen.has(p.pageNumber))
    ].slice(0, 8);
  }

  if (retrievedPages.length === 0) {
    const saved = dbStore.createQuestion({
      documentId,
      question: cleanQuestion,
      found: false,
      answer: 'This information is not found in the document.',
      confidence: 'low',
      citations: []
    });
    return saved;
  }

  // 2. Build prompt and query model
  const prompt = buildAskPrompt(cleanQuestion, retrievedPages);
  let modelResult = null;

  try {
    modelResult = await callLLM(prompt, 'ask');
  } catch (err) {
    console.error('[Ask] LLM call failure:', err.message);
    throw err;
  }

  let found = Boolean(modelResult?.found);
  let answer = modelResult?.answer || 'No answer generated.';
  let confidence = modelResult?.confidence || 'medium';
  const rawCitations = Array.isArray(modelResult?.citations) ? modelResult.citations : [];

  // 3. Strict Quote Verification: every citation MUST be machine-checked against cited page
  const verifiedCitations = [];

  for (const cit of rawCitations) {
    if (!cit.quote || !cit.page) continue;
    const pageNumber = parseInt(cit.page, 10);
    const pageObj = dbStore.getPage(documentId, pageNumber);

    if (pageObj && pageObj.text) {
      const check = verifyQuoteOnPage(cit.quote, pageObj.text);
      if (check.verified) {
        verifiedCitations.push({
          page: pageNumber,
          quote: check.matchedQuote || cit.quote,
          verified: true
        });
      }
    }
  }

  // Reject false positives where the model states the topic is not mentioned
  const isNegativeAnswer = /\b(no mention|not mentioned|does not mention|doesn't mention|not stated|not found|no information|cannot find|could not find|not specified|not addressed)\b/i.test(answer);
  if (!found || isNegativeAnswer) {
    found = false;
    verifiedCitations.length = 0;
  }

  // Drop citations that fail verification.
  // Rule: If no citation survives, return found = false
  if (verifiedCitations.length === 0) {
    found = false;
    confidence = 'low';
    answer = 'Fine Print could not verify proof of this in the document. As per our core thesis, we never guess.';
  }

  // 4. Save question, answer, citations to document history
  const saved = dbStore.createQuestion({
    documentId,
    question: cleanQuestion,
    found,
    answer,
    confidence,
    citations: verifiedCitations
  });

  return saved;
}
