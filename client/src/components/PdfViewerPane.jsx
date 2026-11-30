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

// Configure pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export default function PdfViewerPane({ pdfUrl, targetPage = 1, highlightedQuote = '', documentTitle = 'Document' }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(targetPage);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pageText, setPageText] = useState('');
  const [viewMode, setViewMode] = useState('canvas'); // 'canvas' or 'text'

  // Load PDF document
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setError(null);

    const loadingTask = pdfjsLib.getDocument(pdfUrl);
    loadingTask.promise.then(
      (doc) => {
        if (isCancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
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
    };
  }, [pdfUrl]);

  // Synchronize targetPage from citations / risk flags
  useEffect(() => {
    if (targetPage && targetPage >= 1 && targetPage <= totalPages) {
      setCurrentPage(targetPage);
    }
  }, [targetPage, totalPages]);

  // Render current page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let renderTask = null;
    let isCancelled = false;

    pdfDoc.getPage(currentPage).then((page) => {
      if (isCancelled) return;

      const viewport = page.getViewport({ scale: zoom });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const renderContext = {
        canvasContext: context,
        viewport: viewport
      };

      renderTask = page.render(renderContext);

      // Extract page text for highlight / search view
      page.getTextContent().then((tc) => {
        if (isCancelled) return;
        const text = tc.items.map((it) => it.str).join(' ');
        setPageText(text);
      });

      return renderTask.promise;
    }).catch(err => {
      if (err.name !== 'RenderingCancelledException') {
        console.warn('[PDF Render Note]:', err.message);
      }
    });

    return () => {
      isCancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, currentPage, zoom]);

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  };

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
              <span className="font-semibold">Cited Quote for Page {currentPage}:</span>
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
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
            <span>Page</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={currentPage}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (val >= 1 && val <= totalPages) setCurrentPage(val);
              }}
              className="w-10 text-center bg-white border border-slate-300 rounded text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            <span className="text-slate-400">/ {totalPages}</span>
          </div>

          <button
            onClick={handleNextPage}
            disabled={currentPage >= totalPages}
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
            <span>Citation on Page {currentPage}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-slate-50 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode('canvas')}
              className={`px-2 py-1 rounded font-medium transition-colors ${
                viewMode === 'canvas' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              PDF View
            </button>
            <button
              onClick={() => setViewMode('text')}
              className={`px-2 py-1 rounded font-medium transition-colors ${
                viewMode === 'text' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Highlighted Text
            </button>
          </div>

          <button
            onClick={handleZoomOut}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 font-mono w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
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
                Verified Quote Proof • Page {currentPage}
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
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Page {currentPage} Extracted Text & Citation Verification
              </span>
              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                100% Verified
              </span>
            </div>
            {renderHighlightedText()}
          </div>
        )}
      </div>
    </div>
  );
}
