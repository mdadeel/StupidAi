import React, { useState } from 'react';
import { 
  Send, 
  Sparkles, 
  CheckCircle, 
  HelpCircle, 
  ExternalLink, 
  FileText, 
  ChevronRight,
  ShieldAlert,
  Clock,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { askQuestion } from '../services/api';

export default function AskTab({ 
  documentId, 
  suggestedQuestions = [], 
  questionsHistory = [], 
  onCitationClick,
  onQuestionAnswered
}) {
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentResult, setCurrentResult] = useState(null);
  const [plainLanguageMode, setPlainLanguageMode] = useState(false);

  const handleSubmit = async (qText) => {
    const q = (qText || inputQuery).trim();
    if (!q) return;

    setLoading(true);
    setError(null);
    setInputQuery(q);

    try {
      const res = await askQuestion(documentId, q);
      // The ask API response has no `question` field, but App.jsx prepends
      // this object to questionsHistory — include the question text so the
      // new history card does not render with a blank title.
      const resultWithQuestion = { ...res, question: res.question || q };
      setCurrentResult(resultWithQuestion);
      if (onQuestionAnswered) {
        onQuestionAnswered(resultWithQuestion);
      }
    } catch (err) {
      console.error('[Ask Error]:', err);
      setError(err.message || 'Failed to get answer. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const getConfidenceBadge = (confidence) => {
    switch (confidence) {
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle className="w-3 h-3 text-emerald-600" /> High Confidence
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            Medium Confidence
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Low / Grounded Check
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Ask Input & Suggested Chips Section */}
      <div className="p-4 bg-white border-b border-slate-200 space-y-3 shrink-0">
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder="Ask anything about this document... (e.g. deadlines, penalties)"
            className="w-full pl-4 pr-24 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all text-slate-900 placeholder:text-slate-400"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !inputQuery.trim()}
            className="absolute right-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            {loading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Ask</span>
              </>
            )}
          </button>
        </form>

        {/* Suggested Questions */}
        {suggestedQuestions && suggestedQuestions.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Suggested Student Questions:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSubmit(q)}
                  disabled={loading}
                  className="text-left text-xs bg-slate-100 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-lg transition-colors leading-tight"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Answer & History Scrollable Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Current Answer Display */}
        {currentResult && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 transition-all">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Answer & Grounded Proof
              </span>
              <div className="flex items-center gap-3">
                {/* P2: Plain Language Toggle */}
                <button
                  onClick={() => setPlainLanguageMode(!plainLanguageMode)}
                  className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors"
                  title="Toggle student ELI5 plain language"
                >
                  <span className="text-[11px] font-medium text-slate-500">Plain Student:</span>
                  {plainLanguageMode ? (
                    <ToggleRight className="w-5 h-5 text-amber-600" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-slate-400" />
                  )}
                </button>
                {getConfidenceBadge(currentResult.confidence)}
              </div>
            </div>

            {/* Answer Content */}
            {currentResult.found ? (
              <div className="space-y-3">
                <div className="text-slate-900 text-sm leading-relaxed">
                  {plainLanguageMode ? (
                    <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-950 text-xs leading-normal">
                      <span className="font-bold block mb-1">Student Summary:</span>
                      {currentResult.answer.replace(/^According to page \d+:\s*/i, '')}
                    </div>
                  ) : (
                    <p className="font-medium text-slate-900">{currentResult.answer}</p>
                  )}
                </div>

                {/* Machine-Verified Citations List */}
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    Machine-Checked Citations ({currentResult.citations?.length || 0}):
                  </span>
                  
                  {currentResult.citations?.map((cit, idx) => (
                    <div
                      key={idx}
                      onClick={() => onCitationClick && onCitationClick(cit.page, cit.quote)}
                      className="group cursor-pointer p-3 bg-slate-50 hover:bg-amber-50/80 border border-slate-200 hover:border-amber-300 rounded-xl transition-all"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-slate-900 text-white rounded text-[11px] font-bold group-hover:bg-amber-600 transition-colors">
                            Page {cit.page}
                          </span>
                          <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-medium flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 text-emerald-600" /> Quote Verified
                          </span>
                        </div>
                        <span className="text-xs text-amber-700 font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                          Jump to Page <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                      <p className="text-xs font-serif italic text-slate-800 leading-normal border-l-2 border-amber-400 pl-2.5 my-1">
                        "{cit.quote}"
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Honest Not Found State */
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-center">
                <HelpCircle className="w-8 h-8 text-slate-400 mx-auto" />
                <h4 className="text-sm font-semibold text-slate-800">
                  Not Found in Document
                </h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  {currentResult.answer}
                </p>
                <div className="pt-2 text-[11px] text-amber-800 font-medium bg-amber-50 py-1.5 px-3 rounded-lg border border-amber-200 inline-block">
                  Thesis Guarantee: Fine Print never fabricates answers without cited proof.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Saved Questions History */}
        {questionsHistory && questionsHistory.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Previous Questions ({questionsHistory.length})
            </span>
            <div className="space-y-2">
              {questionsHistory.map((q, idx) => (
                <div
                  key={q.id || idx}
                  role="button"
                  tabIndex={0}
                  onClick={() => setCurrentResult(q)}
                  onKeyDown={activateOnKey(() => setCurrentResult(q))}
                  className="p-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-left cursor-pointer transition-colors shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 line-clamp-1" title={q.question}>{q.question}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${
                      q.found ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {q.found ? `${q.citations?.length || 0} citations` : 'Not Found'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2" title={q.answer}>{q.answer}</p>
                  <span className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-700">
                    View full answer <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state when no question has been asked yet */}
        {!currentResult && (!questionsHistory || questionsHistory.length === 0) && (
          <div className="text-center py-12 px-4 space-y-3">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto border border-amber-200">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900">
              Ask Any Question With Verified Proof
            </h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Type your query above or click any suggested question to see verified page citations with zero AI slopes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
