import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import UploadZone from './components/UploadZone';
import DocumentList from './components/DocumentList';
import LandingFeatures from './components/LandingFeatures';
import PdfViewerPane from './components/PdfViewerPane';
import AskTab from './components/AskTab';
import RiskScanTab from './components/RiskScanTab';
import TimelineTab from './components/TimelineTab';
import { 
  getDocuments, 
  getDocument, 
  getDocumentPdfUrl, 
  getQuestions, 
  getScanStatus 
} from './services/api';
import { 
  MessageSquare, 
  ShieldAlert, 
  Calendar, 
  FileText, 
  Sparkles,
  CheckCircle2,
  Clock,
  BookOpen
} from 'lucide-react';

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [activeDocumentId, setActiveDocumentId] = useState(null);
  const [activeDocument, setActiveDocument] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  // Tabs for Document Workspace: 'ask' | 'risk' | 'timeline'
  const [activeTab, setActiveTab] = useState('ask');

  // Mobile layout switch: 'details' or 'pdf'
  const [mobileView, setMobileView] = useState('details');

  // Interactive PDF viewer target page & quote to highlight
  const [targetPage, setTargetPage] = useState(1);
  const [highlightedQuote, setHighlightedQuote] = useState('');
  const [jumpNonce, setJumpNonce] = useState(0);

  // Cached data for active document
  const [questionsHistory, setQuestionsHistory] = useState([]);
  const [riskFlags, setRiskFlags] = useState([]);
  const [scanStatus, setScanStatus] = useState('idle');

  // Fetch documents on initial load
  const loadDocuments = async () => {
    try {
      const list = await getDocuments();
      setDocuments(list);
    } catch (err) {
      console.warn('[Load docs warn]:', err);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  // When active document is selected, load its details, history, and scan
  const handleSelectDocument = async (docId) => {
    setActiveDocumentId(docId);
    setLoadingDoc(true);
    setTargetPage(1);
    setHighlightedQuote('');

    try {
      const doc = await getDocument(docId);
      setActiveDocument(doc);

      // Load saved questions
      const qList = await getQuestions(docId);
      setQuestionsHistory(qList);

      // Load saved scan results
      const scanRes = await getScanStatus(docId);
      setRiskFlags(scanRes.flags || []);
      setScanStatus(scanRes.scanStatus || doc.scanStatus || 'idle');
    } catch (err) {
      console.error('[Open document error]:', err);
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleCitationClick = (pageNumber, quote) => {
    setTargetPage(Number(pageNumber));
    setHighlightedQuote(quote || '');
    setJumpNonce((n) => n + 1);
    // On mobile, auto-switch to PDF view
    if (window.innerWidth < 768) {
      setMobileView('pdf');
    }
  };

  const handleQuestionAnswered = (newQ) => {
    setQuestionsHistory((prev) => [newQ, ...prev]);
    if (newQ.citations && newQ.citations.length > 0) {
      handleCitationClick(newQ.citations[0].page, newQ.citations[0].quote);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900">
      <Navbar 
        activeDocument={activeDocument} 
        onBackToHome={() => {
          setActiveDocumentId(null);
          setActiveDocument(null);
          loadDocuments();
        }} 
      />

      {/* Main Container */}
      <main className={`flex-1 flex flex-col max-w-7xl w-full mx-auto p-4 sm:p-6 ${activeDocumentId ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        {!activeDocumentId ? (
          /* ================= SCREEN 1: HOME & UPLOAD ================= */
          <div className="max-w-4xl mx-auto w-full space-y-8 py-4">
            {/* Hero / Value Proposition Banner */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>The Document Assistant That Never Says Anything It Cannot Prove</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight">
                Turn 40+ Page Regulations into <span className="text-amber-600">Verified Proof</span>
              </h1>
              <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                Every answer shows a page number and the exact quote, machine-checked against the PDF. 
                Clicking a citation jumps straight to the highlighted page. When the document does not say, 
                Fine Print says <span className="font-semibold text-slate-900">"not found"</span> instead of guessing.
              </p>
            </div>

            {/* Upload Zone */}
            <UploadZone 
              onDocumentReady={(newId) => {
                loadDocuments();
                handleSelectDocument(newId);
              }}
              onSelectSeedDoc={() => handleSelectDocument('seed-rulebook-doc-1')}
            />

            {/* Saved Documents Section */}
            <DocumentList 
              documents={documents}
              onSelectDocument={handleSelectDocument}
              onDocumentDeleted={() => loadDocuments()}
            />

            {/* Features & How It Works */}
            <LandingFeatures />
          </div>
        ) : (
          /* ================= SCREEN 2 & 3: DOCUMENT WORKSPACE ================= */
          <div className="flex-1 flex flex-col h-[calc(100vh-6rem)] overflow-hidden">
            {/* Mobile View Toggle (hidden on desktop) */}
            <div className="md:hidden flex items-center bg-slate-200/80 p-1 rounded-xl mb-3 shrink-0">
              <button
                onClick={() => setMobileView('details')}
                aria-pressed={mobileView === 'details'}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mobileView === 'details' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                }`}
              >
                Assistant & Audits
              </button>
              <button
                onClick={() => setMobileView('pdf')}
                aria-pressed={mobileView === 'pdf'}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mobileView === 'pdf' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                }`}
              >
                PDF Viewer
              </button>
            </div>

            {/* Split Screen Workspace */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 h-full min-h-0">
              {/* LEFT COLUMN: Tabs (Ask, Risk Scan, Timeline) */}
              <div className={`md:col-span-6 lg:col-span-5 flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs h-full ${
                mobileView === 'details' ? 'flex' : 'hidden md:flex'
              }`}>
                {/* Left Navigation Tabs */}
                <div role="tablist" className="flex items-center border-b border-slate-200 bg-slate-50 px-2 pt-2 gap-1 shrink-0">
                  <button
                    role="tab"
                    aria-selected={activeTab === 'ask'}
                    onClick={() => setActiveTab('ask')}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl text-xs font-bold border-t-2 transition-all ${
                      activeTab === 'ask'
                        ? 'bg-white border-amber-500 text-slate-900 shadow-xs'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                    <span>Ask with Citations</span>
                  </button>

                  <button
                    role="tab"
                    aria-selected={activeTab === 'risk'}
                    onClick={() => setActiveTab('risk')}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl text-xs font-bold border-t-2 transition-all ${
                      activeTab === 'risk'
                        ? 'bg-white border-red-500 text-slate-900 shadow-xs'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                    <span>Risk Scan ({riskFlags.length})</span>
                  </button>

                  <button
                    role="tab"
                    aria-selected={activeTab === 'timeline'}
                    onClick={() => setActiveTab('timeline')}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl text-xs font-bold border-t-2 transition-all ${
                      activeTab === 'timeline'
                        ? 'bg-white border-purple-500 text-slate-900 shadow-xs'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-purple-600" />
                    <span>Timeline & Export</span>
                  </button>
                </div>

                {/* Tab Content Area */}
                <div className="flex-1 overflow-hidden">
                  {activeTab === 'ask' && (
                    <AskTab 
                      documentId={activeDocumentId}
                      suggestedQuestions={activeDocument?.suggestedQuestions || []}
                      questionsHistory={questionsHistory}
                      onCitationClick={handleCitationClick}
                      onQuestionAnswered={handleQuestionAnswered}
                    />
                  )}

                  {activeTab === 'risk' && (
                    <RiskScanTab 
                      documentId={activeDocumentId}
                      initialFlags={riskFlags}
                      scanStatus={scanStatus}
                      onCitationClick={handleCitationClick}
                    />
                  )}

                  {activeTab === 'timeline' && (
                    <TimelineTab 
                      flags={riskFlags}
                      documentTitle={activeDocument?.title || 'Document'}
                      onCitationClick={handleCitationClick}
                    />
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Interactive PDF Viewer Pane */}
              <div className={`md:col-span-6 lg:col-span-7 h-full min-h-0 ${
                mobileView === 'pdf' ? 'block' : 'hidden md:block'
              }`}>
                <PdfViewerPane 
                  pdfUrl={getDocumentPdfUrl(activeDocumentId)}
                  targetPage={targetPage}
                  highlightedQuote={highlightedQuote}
                  documentTitle={activeDocument?.title}
                  jumpNonce={jumpNonce}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
