import React from 'react';
import { activateOnKey } from '../utils/a11y';
import { 
  FileText, 
  Trash2, 
  ChevronRight, 
  ShieldAlert, 
  Clock, 
  FolderOpen
} from 'lucide-react';
import { deleteDocument } from '../services/api';

export default function DocumentList({ documents = [], onSelectDocument, onDocumentDeleted }) {
  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this document and cached results?')) return;

    try {
      await deleteDocument(id);
      if (onDocumentDeleted) onDocumentDeleted(id);
    } catch (err) {
      console.error('[Delete error]:', err);
      alert('Failed to delete document: ' + err.message);
    }
  };

  if (!documents || documents.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <FolderOpen className="w-3.5 h-3.5" />
          Saved Documents ({documents.length})
        </h3>
        <span className="text-[11px] text-slate-400">Cached Instant Reopen</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {documents.map((doc) => {
          const formattedDate = doc.createdAt
            ? new Date(doc.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Recently added';

          return (
            <div
              key={doc.id}
              onClick={() => onSelectDocument(doc.id)}
              className="group bg-white hover:bg-slate-50 border border-slate-200 hover:border-amber-300 rounded-2xl p-4 cursor-pointer transition-all shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-amber-100 text-slate-600 group-hover:text-amber-800 flex items-center justify-center shrink-0 transition-colors border border-slate-200">
                  <FileText className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate group-hover:text-amber-950 transition-colors">
                    {doc.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                      {doc.pageCount} pages
                    </span>
                    <span>•</span>
                    <span>{formattedDate}</span>
                    {doc.flagCount > 0 && (
                      <>
                        <span>•</span>
                        <span className="text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 flex items-center gap-0.5">
                          <ShieldAlert className="w-2.5 h-2.5" /> {doc.flagCount} flags
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={(e) => handleDelete(e, doc.id)}
                  className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  title="Delete Document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="p-1.5 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
