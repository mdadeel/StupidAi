import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

class DatabaseStore {
  constructor() {
    this.data = {
      documents: [],
      pages: [],
      questions: [],
      flags: []
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(raw);
      }
    } catch (err) {
      console.warn('[DB] Failed to load data from disk, using fresh memory state:', err.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DB] Failed to persist data to disk:', err.message);
    }
  }

  // Documents
  findDocuments() {
    return this.data.documents.map(doc => {
      const flagCount = this.data.flags.filter(f => f.documentId === doc._id || f.documentId === doc.id).length;
      return {
        id: doc._id || doc.id,
        title: doc.title,
        pageCount: doc.pageCount,
        createdAt: doc.createdAt,
        flagCount,
        scanStatus: doc.scanStatus || 'idle',
        status: doc.status || 'ready'
      };
    });
  }

  getDocument(id) {
    return this.data.documents.find(d => d._id === id || d.id === id);
  }

  getDocumentByHash(fileHash) {
    return this.data.documents.find(d => d.fileHash === fileHash);
  }

  createDocument(doc) {
    const id = doc._id || doc.id || crypto.randomUUID();
    const newDoc = {
      _id: id,
      id: id,
      title: doc.title || 'Untitled Document',
      filename: doc.filename,
      pageCount: doc.pageCount || 0,
      status: doc.status || 'processing',
      fileHash: doc.fileHash || '',
      createdAt: doc.createdAt || new Date().toISOString(),
      scanStatus: doc.scanStatus || 'idle',
      suggestedQuestions: doc.suggestedQuestions || []
    };
    this.data.documents.push(newDoc);
    this.save();
    return newDoc;
  }

  updateDocument(id, updates) {
    const doc = this.getDocument(id);
    if (!doc) return null;
    Object.assign(doc, updates);
    this.save();
    return doc;
  }

  deleteDocument(id) {
    const initialDocCount = this.data.documents.length;
    this.data.documents = this.data.documents.filter(d => d._id !== id && d.id !== id);
    this.data.pages = this.data.pages.filter(p => p.documentId !== id);
    this.data.questions = this.data.questions.filter(q => q.documentId !== id);
    this.data.flags = this.data.flags.filter(f => f.documentId !== id);
    this.save();
    return this.data.documents.length < initialDocCount;
  }

  // Pages
  createPages(pages) {
    for (const page of pages) {
      const pageRecord = {
        _id: page._id || crypto.randomUUID(),
        documentId: page.documentId,
        pageNumber: page.pageNumber,
        heading: page.heading || '',
        text: page.text || '',
        wordCount: page.wordCount || (page.text ? page.text.trim().split(/\s+/).length : 0)
      };
      this.data.pages.push(pageRecord);
    }
    this.save();
  }

  getPages(documentId) {
    return this.data.pages
      .filter(p => p.documentId === documentId)
      .sort((a, b) => a.pageNumber - b.pageNumber);
  }

  getPage(documentId, pageNumber) {
    return this.data.pages.find(p => p.documentId === documentId && p.pageNumber === Number(pageNumber));
  }

  // Questions
  createQuestion(record) {
    const id = record._id || crypto.randomUUID();
    const q = {
      _id: id,
      id: id,
      documentId: record.documentId,
      question: record.question,
      found: record.found,
      answer: record.answer,
      confidence: record.confidence || 'medium',
      citations: record.citations || [],
      createdAt: record.createdAt || new Date().toISOString()
    };
    this.data.questions.push(q);
    this.save();
    return q;
  }

  getQuestions(documentId) {
    return this.data.questions
      .filter(q => q.documentId === documentId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  // Flags
  createFlags(flags) {
    const saved = [];
    for (const flag of flags) {
      const id = flag._id || crypto.randomUUID();
      const f = {
        _id: id,
        id: id,
        documentId: flag.documentId,
        category: flag.category || 'General',
        severity: flag.severity || 'medium',
        page: flag.page,
        quote: flag.quote || '',
        plainMeaning: flag.plainMeaning || '',
        action: flag.action || '',
        verified: flag.verified !== false,
        dueDate: flag.dueDate || null
      };
      this.data.flags.push(f);
      saved.push(f);
    }
    this.save();
    return saved;
  }

  getFlags(documentId, severity = null) {
    let result = this.data.flags.filter(f => f.documentId === documentId);
    if (severity) {
      result = result.filter(f => f.severity.toLowerCase() === severity.toLowerCase());
    }
    return result.sort((a, b) => {
      const sevOrder = { high: 3, medium: 2, low: 1 };
      const diff = (sevOrder[b.severity?.toLowerCase()] || 0) - (sevOrder[a.severity?.toLowerCase()] || 0);
      if (diff !== 0) return diff;
      return a.page - b.page;
    });
  }

  clearFlags(documentId) {
    this.data.flags = this.data.flags.filter(f => f.documentId !== documentId);
    this.save();
  }
}

export const dbStore = new DatabaseStore();
