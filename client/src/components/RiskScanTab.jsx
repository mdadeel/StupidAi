import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  Play, 
  Filter, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar, 
  Coins, 
  FileWarning, 
  ChevronRight,
  RefreshCw,
  Clock,
  Sparkles
} from 'lucide-react';
import { triggerScan, getScanStatus } from '../services/api';

export default function RiskScanTab({ documentId, initialFlags = [], scanStatus = 'idle', onCitationClick }) {
  const [flags, setFlags] = useState(initialFlags);
  const [status, setStatus] = useState(scanStatus);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSeverity, setSelectedSeverity] = useState('All');
  const [isScanning, setIsScanning] = useState(scanStatus === 'running');

  // Poll scan status while running
  useEffect(() => {
    let interval = null;

    if (isScanning) {
      interval = setInterval(async () => {
        try {
          const res = await getScanStatus(documentId);
          setStatus(res.scanStatus);
          if (res.progress) {
            setProgress(res.progress);
          }
          if (res.flags) {
            setFlags(res.flags);
          }

          if (res.scanStatus === 'completed' || res.scanStatus === 'failed') {
            setIsScanning(false);
            clearInterval(interval);
          }
        } catch (err) {
          console.error('[Polling Scan Error]:', err);
          setIsScanning(false);
          clearInterval(interval);
        }
      }, 2000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isScanning, documentId]);

  const handleStartScan = async () => {
    try {
      setIsScanning(true);
      setStatus('running');
      await triggerScan(documentId);
    } catch (err) {
      console.error('[Start Scan Error]:', err);
      setIsScanning(false);
      setStatus('failed');
    }
  };

  const categories = ['All', 'Deadline', 'Penalty', 'Fee', 'Exception', 'Notice Period', 'Unusual'];
  const severities = ['All', 'high', 'medium', 'low'];

  // Filter flags
  const filteredFlags = flags.filter((f) => {
    const matchCat = selectedCategory === 'All' || f.category?.toLowerCase() === selectedCategory.toLowerCase();
    const matchSev = selectedSeverity === 'All' || f.severity?.toLowerCase() === selectedSeverity.toLowerCase();
    return matchCat && matchSev;
  });

  const getSeverityBadge = (sev) => {
    switch (sev?.toLowerCase()) {
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200 uppercase tracking-wide">
            High Risk
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-wide">
            Medium
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200 uppercase tracking-wide">
            Low Notice
          </span>
        );
    }
  };

  const getCategoryIcon = (cat) => {
    switch (cat?.toLowerCase()) {
      case 'deadline':
        return <Calendar className="w-3.5 h-3.5 text-blue-600" />;
      case 'fee':
      case 'penalty':
        return <Coins className="w-3.5 h-3.5 text-red-600" />;
      case 'exception':
        return <FileWarning className="w-3.5 h-3.5 text-amber-600" />;
      default:
        return <AlertTriangle className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Risk Scan Header Toolbar */}
      <div className="p-4 bg-white border-b border-slate-200 space-y-3 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Document Clause & Risk Scan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Reads the entire document to detect hidden penalties, deadlines, fees, and exceptions.
            </p>
          </div>

          <button
            onClick={handleStartScan}
            disabled={isScanning}
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
          >
            {isScanning ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{flags.length > 0 ? 'Re-scan Document' : 'Run Risk Scan'}</span>
              </>
            )}
          </button>
        </div>

        {/* Progress bar during active scanning */}
        {isScanning && (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
            <div className="flex justify-between items-center text-xs font-semibold text-amber-900">
              <span className="flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-600" />
                Scanning pages across 3-page overlapping windows...
              </span>
              <span>{progress.done} / {progress.total} pages ({percent}%)</span>
            </div>
            <div className="w-full bg-amber-200/60 rounded-full h-2 overflow-hidden">
              <div 
                className="bg-amber-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Category & Severity Filter Chips */}
        <div className="space-y-2 pt-1">
          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Category:
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Severity Chips */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Severity:
            </span>
            {severities.map((sev) => (
              <button
                key={sev}
                onClick={() => setSelectedSeverity(sev)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors capitalize ${
                  selectedSeverity === sev
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {sev}
              </button>
            ))}
            <span className="ml-auto text-xs text-slate-400 font-medium">
              Showing {filteredFlags.length} of {flags.length} flags
            </span>
          </div>
        </div>
      </div>

      {/* Flag Cards Scrollable List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filteredFlags.length > 0 ? (
          filteredFlags.map((flag, idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-4 transition-all shadow-xs space-y-3 group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {getSeverityBadge(flag.severity)}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                    {getCategoryIcon(flag.category)}
                    {flag.category}
                  </span>
                  {flag.dueDate && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
                      <Clock className="w-3 h-3" /> Due {flag.dueDate}
                    </span>
                  )}
                </div>

                {/* Jump to Page Button */}
                <button
                  onClick={() => onCitationClick && onCitationClick(flag.page, flag.quote)}
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors group-hover:bg-amber-500 group-hover:text-slate-950"
                  title={`Jump to Page ${flag.page} in PDF viewer`}
                >
                  <span>Page {flag.page}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {/* Plain Meaning */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  What This Means For You:
                </span>
                <p className="text-xs font-medium text-slate-900 leading-normal">
                  {flag.plainMeaning || 'Review clause carefully before agreeing.'}
                </p>
              </div>

              {/* Action Required */}
              {flag.action && (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-2">
                  <span className="font-bold text-amber-700 shrink-0">Action:</span>
                  <span>{flag.action}</span>
                </div>
              )}

              {/* Verified Exact Quote */}
              <div className="pt-1 border-t border-slate-100 flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">Verbatim Quote Proof:</span>
                  <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5 border border-emerald-200">
                    <CheckCircle2 className="w-2.5 h-2.5" /> Machine-Verified
                  </span>
                </div>
                <p className="text-xs font-serif italic text-slate-700 border-l-2 border-amber-400 pl-2 leading-relaxed">
                  "{flag.quote}"
                </p>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-16 px-4 space-y-3">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800">No Clauses Found for Selected Filter</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              {flags.length === 0
                ? 'Click "Run Risk Scan" to systematically inspect this document for penalties, deadlines, and exceptions.'
                : 'Try selecting "All" categories or severities.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
