import { buildScanPrompt } from '../prompts/scan.v1.js';
import { callLLM } from './llm.js';
import { verifyQuoteOnPage } from './verification.js';
import { dbStore } from '../models/store.js';

// Concurrency runner with limit
async function asyncPool(limit, items, iteratorFn) {
  const ret = [];
  const executing = [];
  for (const item of items) {
    const p = Promise.resolve().then(() => iteratorFn(item));
    ret.push(p);
    if (limit <= items.length) {
      const e = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= limit) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(ret);
}

// Global active scan progress store: documentId -> { done: number, total: number, status: string }
export const activeScanProgress = new Map();

/**
 * Executes full risk scan pipeline
 */
export async function runRiskScan(documentId) {
  const doc = dbStore.getDocument(documentId);
  if (!doc) throw new Error('Document not found');

  const allPages = dbStore.getPages(documentId);
  // Cost control: filter out pages with under 30 words
  const validPages = allPages.filter(p => p.wordCount >= 30);
  const totalPages = allPages.length;

  if (validPages.length === 0) {
    dbStore.updateDocument(documentId, { scanStatus: 'completed' });
    return [];
  }

  // 1. Build windows of 3 pages with 1 page overlap
  const windows = [];
  const step = 2; // stride of 2 gives 1 page overlap for 3-page windows
  for (let i = 0; i < validPages.length; i += step) {
    const slice = validPages.slice(i, i + 3);
    if (slice.length > 0) {
      windows.push(slice);
    }
  }

  const totalWindows = windows.length;
  activeScanProgress.set(documentId, { done: 0, total: totalPages, status: 'running' });
  dbStore.updateDocument(documentId, { scanStatus: 'running' });

  const rawFlags = [];
  let scannedPagesCount = 0;

  // 2. Run windows in parallel with concurrency limit of 4
  await asyncPool(4, windows, async (win) => {
    try {
      const prompt = buildScanPrompt(win);
      const res = await callLLM(prompt, 'scan');
      if (res && Array.isArray(res.flags)) {
        rawFlags.push(...res.flags);
      }
    } catch (err) {
      console.error(`[Scan] Error processing window starting at page ${win[0]?.pageNumber}:`, err.message);
    } finally {
      scannedPagesCount = Math.min(totalPages, scannedPagesCount + win.length);
      activeScanProgress.set(documentId, {
        done: scannedPagesCount,
        total: totalPages,
        status: 'running'
      });
    }
  });

  // 3. Deduplicate by quote similarity
  const dedupedFlags = [];
  for (const flag of rawFlags) {
    if (!flag.quote || !flag.page) continue;

    // Check if duplicate of already collected flag
    const isDupe = dedupedFlags.some(existing => {
      if (existing.page !== flag.page) return false;
      const q1 = existing.quote.toLowerCase().replace(/\s+/g, '');
      const q2 = flag.quote.toLowerCase().replace(/\s+/g, '');
      return q1.includes(q2) || q2.includes(q1);
    });

    if (!isDupe) {
      dedupedFlags.push(flag);
    }
  }

  // 4. Verify each quote against its cited page
  const verifiedFlags = [];
  for (const flag of dedupedFlags) {
    const pageObj = dbStore.getPage(documentId, flag.page);
    let verified = false;

    if (pageObj && pageObj.text) {
      const check = verifyQuoteOnPage(flag.quote, pageObj.text);
      verified = check.verified;
      if (check.matchedQuote) {
        flag.quote = check.matchedQuote;
      }
    }

    verifiedFlags.push({
      documentId,
      category: flag.category || 'General',
      severity: flag.severity || 'medium',
      page: flag.page,
      quote: flag.quote,
      plainMeaning: flag.plainMeaning || flag.plain_meaning || '',
      action: flag.action || '',
      verified: verified,
      dueDate: flag.dueDate || flag.due_date || null
    });
  }

  // 5. Clear old flags and save fresh verified flags
  dbStore.clearFlags(documentId);
  const saved = dbStore.createFlags(verifiedFlags);

  dbStore.updateDocument(documentId, { scanStatus: 'completed' });
  activeScanProgress.set(documentId, { done: totalPages, total: totalPages, status: 'completed' });

  return saved;
}
