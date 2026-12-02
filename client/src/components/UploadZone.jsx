import React, { useState, useRef } from 'react';
import { activateOnKey } from '../utils/a11y';
import { 
  UploadCloud, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { uploadDocument } from '../services/api';

export default function UploadZone({ onDocumentReady, onSelectSeedDoc }) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError({
        code: 'INVALID_FILE',
        message: 'Only PDF documents are supported.',
        hint: 'Please choose a .pdf document.'
      });
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError({
        code: 'FILE_TOO_LARGE',
        message: 'File size exceeds 20 MB limit.',
        hint: 'Upload a compressed or shorter PDF under 20 MB.'
      });
      return;
    }

    setUploading(true);
    setError(null);
    setProgressText('Uploading and reading PDF byte stream...');

    try {
      setTimeout(() => setProgressText('Extracting pages and detecting headings...'), 600);
      setTimeout(() => setProgressText('Building BM25 keyword index and checking text layer...'), 1200);

      const result = await uploadDocument(file);
      setProgressText(`Success! Extracted ${result.pageCount} pages.`);
      setTimeout(() => {
        if (onDocumentReady) {
          onDocumentReady(result.id);
        }
      }, 400);
    } catch (err) {
      console.error('[Upload failed]:', err);
      setError({
        code: err.code || 'INVALID_FILE',
        message: err.message || 'Failed to process document.',
        hint: err.hint || 'Ensure the PDF contains selectable text layer.'
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Drag & Drop Card */}
      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-disabled={uploading}
        aria-label="Upload a PDF"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
        onKeyDown={activateOnKey(() => !uploading && fileInputRef.current?.click())}
        className={`relative border-2 border-dashed rounded-3xl p-8 sm:p-10 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-amber-500 bg-amber-50/60 scale-[1.01]'
            : 'border-slate-300 hover:border-amber-400 bg-white hover:bg-slate-50/50'
        } ${uploading ? 'pointer-events-none opacity-90' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />

        <div className="max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100/80 border border-amber-300 text-amber-700 mx-auto flex items-center justify-center shadow-xs">
            {uploading ? (
              <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <UploadCloud className="w-8 h-8" />
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-900">
              {uploading ? 'Processing Your Document...' : 'Drag & Drop Your Student Agreement PDF'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Hostel contracts, scholarship terms, or university regulations (up to 20 MB).
            </p>
          </div>

          {uploading && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-semibold text-amber-800 animate-pulse">
                {progressText}
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div className="bg-amber-500 h-full w-2/3 animate-pulse" />
              </div>
            </div>
          )}

          {!uploading && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <span className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors shadow-xs">
                <FileText className="w-3.5 h-3.5" />
                Browse Files
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Error Card */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-left space-y-1">
          <div className="flex items-center gap-2 text-red-800 font-bold text-xs">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>[{error.code}] {error.message}</span>
          </div>
          {error.hint && (
            <p className="text-xs text-red-600 pl-6">
              Suggestion: {error.hint}
            </p>
          )}
        </div>
      )}

      {/* Instant Demo Seeded Document Button */}
      <div className="bg-linear-to-r from-amber-500/10 via-amber-400/5 to-transparent border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 font-bold text-xs">
            DEMO
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <span>Official 42-Page Residence Handbook (With Planted Needles)</span>
              <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold border border-amber-300">
                Ready to Demo
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Pre-ingested test document with planted penalties (p. 31), fees (p. 35), and exceptions (p. 38).
            </p>
          </div>
        </div>

        <button
          onClick={onSelectSeedDoc}
          className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 shadow-xs"
        >
          <span>Open Demo Handbook</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
