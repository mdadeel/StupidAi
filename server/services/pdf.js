import fs from 'fs';
import crypto from 'crypto';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

/**
 * Detects if a line looks like a section or chapter heading
 */
export function detectHeading(line) {
  if (!line) return '';
  const trimmed = line.trim();
  if (trimmed.length === 0 || trimmed.length > 90) return '';

  // Numbered headings (e.g., "1. General Rules", "Section 4.2", "Article III")
  const numberedPattern = /^((\d+(\.\d+)*)|section\s+\d+|article\s+[ivxlcdm\d]+|clause\s+\d+)\.?\s+/i;
  if (numberedPattern.test(trimmed)) {
    return trimmed;
  }

  // ALL CAPS headings (e.g., "TERMINATION AND PENALTIES")
  const alphaChars = trimmed.replace(/[^a-zA-Z]/g, '');
  if (alphaChars.length >= 4 && alphaChars === alphaChars.toUpperCase()) {
    return trimmed;
  }

  return '';
}

/**
 * Ingestion and page extraction pipeline
 */
export async function extractPdfPages(filePath) {
  const stats = fs.statSync(filePath);
  if (stats.size > 20 * 1024 * 1024) {
    const err = new Error('File exceeds 20 MB size limit.');
    err.code = 'FILE_TOO_LARGE';
    err.hint = 'Please upload a PDF document under 20 MB.';
    throw err;
  }

  const dataBuffer = fs.readFileSync(filePath);

  // Validate PDF magic bytes (%PDF-)
  const magic = dataBuffer.subarray(0, 5).toString('ascii');
  if (!magic.startsWith('%PDF')) {
    const err = new Error('The uploaded file is not a valid PDF.');
    err.code = 'INVALID_FILE';
    err.hint = 'Ensure the file is an authentic, non-corrupted PDF file.';
    throw err;
  }

  // Calculate file hash (SHA-256)
  const fileHash = crypto.createHash('sha256').update(dataBuffer).digest('hex');

  // Load PDF with PDF.js
  const uint8Data = new Uint8Array(dataBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data: uint8Data,
    useSystemFonts: true,
    disableFontFace: true
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  const pages = [];
  let totalTextLength = 0;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    
    const lines = [];
    let currentLine = '';
    let lastY = null;

    for (const item of content.items) {
      if (!item.str) continue;
      const y = item.transform ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 5) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = item.str;
      } else {
        currentLine += (currentLine ? ' ' : '') + item.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    // Identify headings from lines
    let primaryHeading = '';
    for (const line of lines.slice(0, 8)) {
      const heading = detectHeading(line);
      if (heading) {
        primaryHeading = heading;
        break;
      }
    }

    // Join lines into page text, normalize spaces
    const rawText = lines.join('\n');
    const cleanText = rawText.replace(/[ \t]+/g, ' ').trim();
    totalTextLength += cleanText.length;

    const words = cleanText.split(/\s+/).filter(Boolean);

    pages.push({
      pageNumber: pageNum,
      heading: primaryHeading,
      text: cleanText,
      wordCount: words.length
    });
  }

  // Check if document has selectable text
  if (totalTextLength < 30) {
    const err = new Error('No selectable text found in PDF. This appears to be a scanned document.');
    err.code = 'NO_TEXT_LAYER';
    err.hint = 'Upload a digitally created PDF with selectable text, not an image-only scan.';
    throw err;
  }

  return {
    fileHash,
    pageCount: numPages,
    pages
  };
}
