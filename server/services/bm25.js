/**
 * Fine Print - BM25 In-Memory Retrieval Engine
 * Okapi BM25 ranking algorithm per document pages with heading boost
 */

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'aren',
  'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from',
  'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most',
  'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other',
  'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such',
  'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your'
]);

export function tokenize(text = '') {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w));
}

export class BM25Index {
  constructor(pages = [], k1 = 1.5, b = 0.75) {
    this.pages = pages;
    this.k1 = k1;
    this.b = b;
    this.docCount = pages.length;
    this.docLengths = new Map();
    this.totalDocLength = 0;
    this.invertedIndex = new Map(); // term -> Map(pageNumber, termFreq)

    this.buildIndex();
  }

  buildIndex() {
    if (this.docCount === 0) return;

    for (const page of this.pages) {
      const tokens = tokenize(page.text + ' ' + (page.heading || ''));
      const length = tokens.length;
      this.docLengths.set(page.pageNumber, length);
      this.totalDocLength += length;

      const termCounts = new Map();
      for (const token of tokens) {
        termCounts.set(token, (termCounts.get(token) || 0) + 1);
      }

      for (const [term, freq] of termCounts.entries()) {
        if (!this.invertedIndex.has(term)) {
          this.invertedIndex.set(term, new Map());
        }
        this.invertedIndex.get(term).set(page.pageNumber, freq);
      }
    }

    this.avgDocLength = this.totalDocLength / (this.docCount || 1);
  }

  search(query, topK = 8) {
    if (!query || this.docCount === 0) return [];

    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) {
      return this.pages.slice(0, topK);
    }

    const scores = new Map(); // pageNumber -> score

    for (const token of queryTokens) {
      const posting = this.invertedIndex.get(token);
      if (!posting) continue;

      const docFreq = posting.size;
      // Standard Okapi BM25 IDF
      const idf = Math.log(1 + (this.docCount - docFreq + 0.5) / (docFreq + 0.5));

      for (const [pageNumber, freq] of posting.entries()) {
        const docLen = this.docLengths.get(pageNumber) || this.avgDocLength;
        const numerator = freq * (this.k1 + 1);
        const denominator = freq + this.k1 * (1 - this.b + this.b * (docLen / this.avgDocLength));
        const termScore = idf * (numerator / denominator);

        scores.set(pageNumber, (scores.get(pageNumber) || 0) + termScore);
      }
    }

    // Boost scores if page heading matches query tokens directly
    for (const page of this.pages) {
      if (page.heading) {
        const headingTokens = tokenize(page.heading);
        const overlap = queryTokens.filter(t => headingTokens.includes(t)).length;
        if (overlap > 0) {
          scores.set(page.pageNumber, (scores.get(page.pageNumber) || 0) + (overlap * 2.0));
        }
      }
    }

    // Sort pages by score descending
    const sortedPageNumbers = Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);

    const resultPages = [];
    for (const pNum of sortedPageNumbers) {
      const page = this.pages.find(p => p.pageNumber === pNum);
      if (page) resultPages.push(page);
      if (resultPages.length >= topK) break;
    }

    // Fallback if very few matches: pad with adjacent or initial pages
    if (resultPages.length === 0) {
      return this.pages.slice(0, topK);
    }

    return resultPages;
  }
}
