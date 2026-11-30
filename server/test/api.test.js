import test from 'node:test';
import assert from 'node:assert/strict';
import { dbStore } from '../models/store.js';
import { verifyQuoteOnPage } from '../services/verification.js';
import { getOrBuildBM25Index, answerQuestion } from '../services/ask.js';
import { extractPdfPages } from '../services/pdf.js';
import { RULEBOOK_PATH } from '../seed/generateRulebookPdf.js';

test('1. Document & Ingestion: 42 pages extracted with text and headings', async () => {
  const { pageCount, pages } = await extractPdfPages(RULEBOOK_PATH);
  assert.equal(pageCount, 42, 'Must have exactly 42 pages');
  assert.ok(pages.length === 42, 'Extracted 42 page objects');
  assert.ok(pages[30].pageNumber === 31, 'Page 31 matches 1-based index');
  assert.ok(pages[30].text.includes('Failure to vacate'), 'Page 31 contains planted penalty');
});

test('2. Verification Engine: exact and fuzzy matching threshold >= 0.90', () => {
  const samplePage = 'Section 30: Failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit.';
  
  // Exact quote
  const exact = 'Failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit.';
  const res1 = verifyQuoteOnPage(exact, samplePage);
  assert.equal(res1.verified, true);
  assert.ok(res1.score >= 0.95);

  // Minor whitespace and punctuation variation
  const variation = 'failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit';
  const res2 = verifyQuoteOnPage(variation, samplePage);
  assert.equal(res2.verified, true);
  assert.ok(res2.score >= 0.90);

  // Complete hallucination / fabricated quote
  const fake = 'All students will receive free pizza every Friday at the campus dining hall.';
  const res3 = verifyQuoteOnPage(fake, samplePage);
  assert.equal(res3.verified, false);
});

test('3. Blind Needle Test: All 3 planted clauses exist and verify on cited pages', () => {
  const flags = dbStore.getFlags('seed-rulebook-doc-1');
  assert.ok(flags.length >= 3, 'At least 3 flags present in seed document');

  // Needle 1: Page 31 Penalty
  const f31 = flags.find(f => f.page === 31);
  assert.ok(f31, 'Page 31 penalty flag exists');
  assert.equal(f31.category, 'Penalty');
  assert.equal(f31.verified, true);
  assert.ok(f31.quote.includes('150 per day'));

  // Needle 2: Page 35 Fee
  const f35 = flags.find(f => f.page === 35);
  assert.ok(f35, 'Page 35 cleaning surcharge fee flag exists');
  assert.equal(f35.category, 'Fee');
  assert.equal(f35.verified, true);
  assert.ok(f35.quote.includes('120'));

  // Needle 3: Page 38 Exception
  const f38 = flags.find(f => f.page === 38);
  assert.ok(f38, 'Page 38 administrative exception flag exists');
  assert.equal(f38.category, 'Exception');
  assert.equal(f38.verified, true);
});

test('4. BM25 Retrieval & Honest Not-Found Answers', async () => {
  // Test retrieval of penalty
  const q1 = await answerQuestion('seed-rulebook-doc-1', 'What is the fine for failing to vacate in 24 hours?');
  assert.equal(q1.found, true);
  assert.ok(q1.citations.length > 0);
  assert.equal(q1.citations[0].page, 31);
  assert.equal(q1.citations[0].verified, true);

  // Test retrieval of out-of-scope question
  const q2 = await answerQuestion('seed-rulebook-doc-1', 'How do I register a helicopter on the residence hall roof?');
  assert.equal(q2.found, false);
  assert.equal(q2.citations.length, 0);
  assert.ok(q2.answer.includes('never guess') || q2.answer.includes('not found') || q2.answer.includes('could not verify'));
});
