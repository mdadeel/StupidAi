import React from 'react';
import { FileCheck, ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react';

export default function Navbar({ activeDocument, onBackToHome }) {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand or Back button */}
        <div className="flex items-center gap-3">
          {activeDocument ? (
            <button
              onClick={onBackToHome}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Documents</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-xs">
                <FileCheck className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <span className="text-base font-black tracking-tight text-slate-900 block leading-tight">
                  Fine Print
                </span>
                <span className="text-[10px] font-medium text-slate-500 hidden sm:block">
                  Verified Page Citations • Zero AI Hallucination
                </span>
              </div>
            </div>
          )}

          {activeDocument && (
            <div className="hidden md:flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="text-xs font-bold text-slate-900 truncate max-w-sm">
                {activeDocument.title}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                {activeDocument.pageCount} pages
              </span>
            </div>
          )}
        </div>

        {/* Right: Thesis Badge & Competition Metric */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-full text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>100% Quote Verified Against PDF</span>
          </div>
        </div>
      </div>
    </header>
  );
}
