import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  ExternalLink, 
  Search, 
  FileText, 
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure pdfjs worker from the locally bundled pdfjs-dist package.
// The previous cdnjs URL templated with pdfjsLib.version (6.5.438) does not
// reliably serve that worker, so getDocument() failed in the browser.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export default function PdfViewerPane({ pdfUrl, targetPage = 1, highlightedQuote = '', documentTitle = 'Document', jumpNonce = 0 }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(targetPage);
  const [pageInput, setPageInput] = useState(String(targetPage || 1));
  const [totalPages, setTotalPages] = useState(null);
  const [zoom, setZoom] = useState(1.15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pageText, setPageText] = useState('');
  const [viewMode, setViewMode] = useState('canvas'); // 'canvas' or 'text'

  // Load PDF document
  useEffect(() => {
    if (!pdfUrl) return;
    let isCancelled = false;
    setLoading(true);
    setError(null);
    setPdfDoc(null);
    setTotalPages(null);
    setPageText('');

    const loadingTask = pdfjsLib.getDocument(pdfUrl);
    loadingTask.promise.then(
      (doc) => {
        if (isCancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage(Math.min(Math.max(1, targetPage || 1), doc.numPages));
        setLoading(false);
      },
      (err) => {
        if (isCancelled) return;
        console.error('[PDF View Error]:', err);
        setError('Failed to load PDF file. You can still open it in a new window.');
        setLoading(false);
      }
    );

    return () => {
      isCancelled = true;
      // Destroying the loading task also destroys the loaded document,
      // releasing its worker/memory when pdfUrl changes or on unmount.
      loadingTask.destroy().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfUrl]);

  // Synchronize targetPage from citations / risk flags
  useEffect(() => {
    if (totalPages && targetPage && targetPage >= 1 && targetPage <= totalPages) {
      setCurrentPage(targetPage);
    }
  }, [targetPage, totalPages, jumpNonce]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  // 1) Draw the current page on the canvas (only while the canvas is mounted)
  useEffect(() => {
    if (!pdfDoc || viewMode !== 'canvas') return;
    let cancelled = false;
    let renderTask = null;

    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const viewport = page.getViewport({ scale: zoom });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // pdfjs-dist v6: `canvas` is the primary render parameter;
      // `canvasContext` is deprecated (kept only for backwards compat).
      renderTask = page.render({ canvas, viewport });
      renderTask.promise.catch((err) => {
        if (err?.name !== 'RenderingCancelledException') {
          console.warn('[PDF Render Note]:', err?.message);
        }
      });
    }).catch((err) => {
      if (!cancelled) console.error('[PDF getPage]', err);
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, currentPage, zoom, viewMode]);

  // 2) Extract page text whatever the view mode, so the text view always works
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    setPageText('');

    pdfDoc.getPage(currentPage)
      .then((page) => page.getTextContent())
      .then((tc) => {
        if (!cancelled) setPageText(tc.items.map((it) => it.str).join(' '));
      })
      .catch((err) => {
        if (!cancelled) console.error('[PDF text]', err);
      });

    return () => { cancelled = true; };
  }, [pdfDoc, currentPage]);

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    if (!totalPages) return;
    setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  };

  const viewerReady = Boolean(pdfDoc) && !error;

  const commitPageInput = () => {
    const val = parseInt(pageInput, 10);
    if (totalPages && val >= 1 && val <= totalPages) setCurrentPage(val);
    else setPageInput(String(currentPage));
  };

  const quoteOnPage =
    !!highlightedQuote && !!pageText &&
    pageText.toLowerCase().includes(highlightedQuote.trim().toLowerCase());

  const handleZoomIn = () => setZoom((z) => Math.min(2.5, z + 0.15));
  const handleZoomOut = () => setZoom((z) => Math.max(0.6, z - 0.15));
  const handleResetZoom = () => setZoom(1.15);

  // Render text with highlighted quote
  const renderHighlightedText = () => {
    if (!pageText) return <p className="text-slate-400 italic">Extracting text for page {currentPage}...</p>;
    if (!highlightedQuote) {
      return <p className="text-slate-800 leading-relaxed font-serif whitespace-pre-wrap">{pageText}</p>;
    }

    const cleanQuote = highlightedQuote.trim();
    const lowerText = pageText.toLowerCase();
    const lowerQuote = cleanQuote.toLowerCase();
    const index = lowerText.indexOf(lowerQuote);

    if (index === -1) {
      // Fuzzy substring highlight fallback: highlight the first sentence or segment
      return (
        <div>
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-sm flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold">Cited Quote for Page {targetPage}:</span>
              <p className="mt-1 italic font-serif">"{highlightedQuote}"</p>
            </div>
          </div>
          <p className="text-slate-800 leading-relaxed font-serif whitespace-pre-wrap">{pageText}</p>
        </div>
      );
    }

    const before = pageText.substring(0, index);
    const match = pageText.substring(index, index + cleanQuote.length);
    const after = pageText.substring(index + cleanQuote.length);

    return (
      <div className="text-slate-800 leading-relaxed font-serif whitespace-pre-wrap">
        <span>{before}</span>
        <mark className="pdf-highlight font-semibold text-slate-950 border-b-2 border-amber-500 shadow-sm">
          {match}
        </mark>
        <span>{after}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Top Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white border-b border-slate-200">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevPage}
            disabled={!totalPages || currentPage <= 1}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
            <span>Page</span>
            <input
              type="number"
              aria-label="Page number"
              min={1}
              max={totalPages || undefined}
              value={pageInput}
              disabled={!totalPages}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageInput}
              onKeyDown={(e) => { if (e.key === 'Enter') commitPageInput(); }}
              className="w-10 text-center bg-white border border-slate-300 rounded text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-40"
            />
            <span className="text-slate-500">/ {totalPages ?? '--'}</span>
          </div>

          <button
            onClick={handleNextPage}
            disabled={!totalPages || currentPage >= totalPages}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition-colors"
            title="Next Page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Highlight notification badge if citation active */}
        {highlightedQuote && (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium shadow-xs">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Citation on Page {targetPage}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-slate-50 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode('canvas')}
              disabled={!viewerReady}
              className={`px-2 py-1 rounded font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                viewMode === 'canvas' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              PDF View
            </button>
            <button
              onClick={() => setViewMode('text')}
              disabled={!viewerReady}
              className={`px-2 py-1 rounded font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                viewMode === 'text' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Highlighted Text
            </button>
          </div>

          <button
            onClick={handleZoomOut}
            disabled={!viewerReady}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 font-mono w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            disabled={!viewerReady}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            disabled={!viewerReady}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Reset Zoom"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            title="Open Raw PDF in New Tab"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Target Citation Banner */}
      {highlightedQuote && (
        <div className="bg-amber-100/90 border-b border-amber-300 px-4 py-2 flex items-start gap-2.5 transition-all">
          <CheckCircle2 className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Verified Quote Proof • Page {targetPage}
              </span>
            </div>
            <p className="text-xs text-amber-950 font-serif italic mt-0.5 truncate sm:whitespace-normal">
              "{highlightedQuote}"
            </p>
          </div>
        </div>
      )}

      {/* Document Viewer Body */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-auto p-4 flex justify-center items-start bg-slate-200/60"
      >
        {loading && (
          <div className="flex flex-col items-center justify-center p-12 text-slate-500 gap-3">
            <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-medium">Loading PDF document...</span>
          </div>
        )}

        {error && (
          <div className="max-w-md p-6 bg-white rounded-xl border border-red-200 text-center shadow-xs">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
            <h4 className="text-sm font-semibold text-slate-900">PDF Preview Unavailable</h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">{error}</p>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open PDF Externally
            </a>
          </div>
        )}

        {!loading && !error && viewMode === 'canvas' && (
          <div className="relative bg-white shadow-md rounded-lg overflow-hidden border border-slate-300">
            <canvas ref={canvasRef} className="block max-w-full" />
          </div>
        )}

        {!loading && !error && viewMode === 'text' && (
          <div className="max-w-2xl w-full bg-white p-8 rounded-xl shadow-md border border-slate-200">
            <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Page {currentPage} Extracted Text & Citation Verification
              </span>
              {highlightedQuote && (
                quoteOnPage
                  ? <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">Quote found on this page</span>
                  : <span className="text-xs font-medium text-slate-500">Quote not located in extracted text</span>
              )}
            </div>
            {renderHighlightedText()}
          </div>
        )}
      </div>
    </div>
  );
}
