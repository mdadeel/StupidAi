import React from 'react';
import {
  ShieldCheck,
  SearchCheck,
  MousePointerClick,
  CalendarClock,
  BookOpenCheck,
  Zap
} from 'lucide-react';

const FEATURES = [
  {
    icon: SearchCheck,
    title: 'Machine-Verified Citations',
    description:
      'Every answer includes a page number and verbatim quote checked against the PDF text layer. If it is not in the document, Fine Print says "Not Found".',
    accent: 'text-amber-700 bg-amber-50 border-amber-200'
  },
  {
    icon: ShieldCheck,
    title: 'Whole-Document Risk Scan',
    description:
      'Automatically audits 40+ page handbooks for hidden penalties, late fees, deadlines, exceptions, and notice periods.',
    accent: 'text-red-700 bg-red-50 border-red-200'
  },
  {
    icon: MousePointerClick,
    title: 'Click-to-Page Jump',
    description:
      'Click any citation or risk flag to jump straight to that exact page in the PDF viewer with the proof illuminated.',
    accent: 'text-blue-700 bg-blue-50 border-blue-200'
  },
  {
    icon: CalendarClock,
    title: 'Timeline & Calendar Export',
    description:
      'Extracts key dates into a chronological timeline with 1-click .ics calendar export and Markdown checklist copy.',
    accent: 'text-purple-700 bg-purple-50 border-purple-200'
  },
  {
    icon: BookOpenCheck,
    title: 'Plain-Language Toggle',
    description:
      'Switch between exact legal phrasing and clear, student-friendly summaries without losing the underlying quote.',
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200'
  },
  {
    icon: Zap,
    title: 'Cached Instant Reopen',
    description:
      'Documents are cached by hash so reopening a saved handbook loads all past Q&As and risk flags instantly.',
    accent: 'text-slate-700 bg-slate-100 border-slate-200'
  }
];

const STEPS = [
  {
    step: '01',
    title: 'Drop Your PDF',
    detail: 'Upload a hostel agreement, scholarship term sheet, or university handbook—or open the 42-page demo.'
  },
  {
    step: '02',
    title: 'Ask or Run Risk Scan',
    detail: 'Ask specific questions or scan the entire document for hidden fines, deadlines, and exceptions.'
  },
  {
    step: '03',
    title: 'Verify & Export',
    detail: 'Click any citation to inspect the exact page, then export deadlines to your calendar in one click.'
  }
];

export default function LandingFeatures() {
  return (
    <section aria-label="Features and workflow" className="space-y-10 pt-4 pb-8">
      {/* 3-Step Workflow Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
        <div className="text-center mb-6">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            How Fine Print Works
          </span>
          <h2 className="text-lg font-extrabold text-slate-900 mt-1">
            From Dense PDF to Verified Answers in Seconds
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map((item) => (
            <div key={item.step} className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-xs font-black text-amber-700 bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg shrink-0">
                {item.step}
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Features Grid */}
      <div>
        <div className="text-center mb-6">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Built for Zero Hallucinations
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 mt-1">
            Everything You Need to Read the Fine Print
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col gap-3"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${feat.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{feat.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
