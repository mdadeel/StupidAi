import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dbStore } from '../models/store.js';
import { extractPdfPages } from '../services/pdf.js';
import { answerQuestion, invalidateBM25Index } from '../services/ask.js';
import { runRiskScan, activeScanProgress } from '../services/scan.js';
import { buildSuggestPrompt } from '../prompts/suggest.v1.js';
import { callLLM } from '../services/llm.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    // Sanitize filename
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 } // 25 MB max upload
});

const router = express.Router();

// Helper to format student-friendly error shape per TRD 2.8
function sendError(res, status, code, message, hint) {
  return res.status(status).json({
    error: {
      code,
      message,
      hint
    }
  });
}

/**
 * POST /api/documents
 * Upload PDF and extract pages
 */
router.post('/documents', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return sendError(res, 400, 'INVALID_FILE', 'No file was uploaded.', 'Select a valid PDF document to upload.');
  }

  const filePath = req.file.path;
  const originalName = req.file.originalname;

  try {
    const { fileHash, pageCount, pages } = await extractPdfPages(filePath);

    // Cost control: Check if identical document already uploaded
    const existing = dbStore.getDocumentByHash(fileHash);
    if (existing) {
      return res.status(200).json({
        id: existing.id || existing._id,
        title: existing.title,
        status: existing.status,
        pageCount: existing.pageCount
      });
    }

    const title = originalName.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ');

    const newDoc = dbStore.createDocument({
      title,
      filename: req.file.filename,
      pageCount,
      status: 'processing',
      fileHash,
      scanStatus: 'idle',
      suggestedQuestions: []
    });

    // Attach documentId to pages and store
    const docPages = pages.map(p => ({
      ...p,
      documentId: newDoc.id
    }));
    dbStore.createPages(docPages);

    // Generate suggested questions in background or immediately
    try {
      const samplePages = pages.slice(0, 6);
      const suggestPrompt = buildSuggestPrompt(samplePages);
      const suggestRes = await callLLM(suggestPrompt, 'suggest');
      if (suggestRes?.suggestedQuestions && Array.isArray(suggestRes.suggestedQuestions)) {
        newDoc.suggestedQuestions = suggestRes.suggestedQuestions.slice(0, 5);
      }
    } catch (e) {
      console.warn('[Suggest] Error generating suggested questions:', e.message);
      newDoc.suggestedQuestions = [
        'What happens if I pay late?',
        'Under what conditions can the agreement be cancelled?',
        'What fees or deposits are non-refundable?'
      ];
    }

    dbStore.updateDocument(newDoc.id, {
      status: 'ready',
      suggestedQuestions: newDoc.suggestedQuestions
    });

    return res.status(201).json({
      id: newDoc.id,
      title: newDoc.title,
      status: 'ready',
      pageCount: newDoc.pageCount
    });
  } catch (err) {
    console.error('[Upload error]:', err);
    if (err.code === 'FILE_TOO_LARGE') {
      return sendError(res, 400, 'FILE_TOO_LARGE', err.message, err.hint);
    }
    if (err.code === 'NO_TEXT_LAYER') {
      return sendError(res, 400, 'NO_TEXT_LAYER', err.message, err.hint);
    }
    if (err.code === 'INVALID_FILE') {
      return sendError(res, 400, 'INVALID_FILE', err.message, err.hint);
    }
    return sendError(res, 500, 'INVALID_FILE', err.message || 'Failed to process PDF', 'Try again with a different PDF.');
  }
});

/**
 * GET /api/documents
 * List all saved documents
 */
router.get('/documents', (req, res) => {
  const docs = dbStore.findDocuments();
  res.json(docs);
});

/**
 * GET /api/documents/:id
 * Get single document details
 */
router.get('/documents/:id', (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'Check the document ID or upload again.');
  }

  res.json({
    id: doc._id || doc.id,
    title: doc.title,
    status: doc.status,
    pageCount: doc.pageCount,
    scanStatus: doc.scanStatus || 'idle',
    suggestedQuestions: doc.suggestedQuestions || []
  });
});

/**
 * GET /api/documents/:id/file
 * Serve raw PDF bytes for viewer
 */
router.get('/documents/:id/file', (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'The requested PDF file does not exist.');
  }

  const filePath = path.join(UPLOADS_DIR, doc.filename);
  if (!fs.existsSync(filePath)) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'File not found on server.', 'The PDF file has been removed.');
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
  fs.createReadStream(filePath).pipe(res);
});

/**
 * POST /api/documents/:id/ask
 * Ask question with citation verification
 */
router.post('/documents/:id/ask', async (req, res) => {
  const { question } = req.body;
  if (!question || !question.trim()) {
    return sendError(res, 400, 'EMPTY_QUESTION', 'Question cannot be blank.', 'Type a question about the document.');
  }

  try {
    const result = await answerQuestion(req.params.id, question);
    return res.json({
      id: result.id,
      // Non-breaking addition: the saved record already stores the question
      // text; returning it lets the client show it in history immediately.
      question: result.question,
      found: result.found,
      answer: result.answer,
      confidence: result.confidence,
      citations: result.citations
    });
  } catch (err) {
    if (err.code) {
      return sendError(res, 400, err.code, err.message, err.hint);
    }
    return sendError(res, 500, 'LLM_TIMEOUT', err.message || 'Failed to answer question.', 'Please retry your question.');
  }
});

/**
 * GET /api/documents/:id/questions
 * Get saved questions history for document
 */
router.get('/documents/:id/questions', (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'Check the document ID.');
  }

  const questions = dbStore.getQuestions(req.params.id);
  res.json(questions);
});

/**
 * POST /api/documents/:id/scan
 * Trigger background risk scan
 */
router.post('/documents/:id/scan', async (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'Check the document ID.');
  }

  // Trigger scan asynchronously
  runRiskScan(req.params.id).catch(err => {
    console.error('[Scan Background Error]:', err);
    activeScanProgress.set(req.params.id, { done: 0, total: doc.pageCount, status: 'failed' });
  });

  return res.json({ scanStatus: 'running' });
});

/**
 * GET /api/documents/:id/scan
 * Poll scan progress and retrieve risk flags
 */
router.get('/documents/:id/scan', (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'Check the document ID.');
  }

  const progress = activeScanProgress.get(req.params.id) || {
    done: doc.scanStatus === 'completed' ? doc.pageCount : 0,
    total: doc.pageCount,
    status: doc.scanStatus || 'idle'
  };

  const flags = dbStore.getFlags(req.params.id);

  return res.json({
    scanStatus: progress.status,
    progress: {
      done: progress.done,
      total: progress.total
    },
    flags: flags.map(f => ({
      id: f.id || f._id,
      category: f.category,
      severity: f.severity,
      page: f.page,
      quote: f.quote,
      plainMeaning: f.plainMeaning,
      action: f.action,
      verified: f.verified,
      dueDate: f.dueDate
    }))
  });
});

/**
 * DELETE /api/documents/:id
 * Delete document and associated records
 */
router.delete('/documents/:id', (req, res) => {
  const doc = dbStore.getDocument(req.params.id);
  if (!doc) {
    return sendError(res, 404, 'DOC_NOT_FOUND', 'Document not found.', 'It may already have been deleted.');
  }

  invalidateBM25Index(req.params.id);
  activeScanProgress.delete(req.params.id);

  // Clean up PDF file on disk
  try {
    const filePath = path.join(UPLOADS_DIR, doc.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('[Delete file error]:', err.message);
  }

  dbStore.deleteDocument(req.params.id);
  return res.json({ deleted: true });
});

export default router;
