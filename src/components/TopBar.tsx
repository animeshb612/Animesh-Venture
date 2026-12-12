import React from 'react';
import { FileDown, Menu, Sparkles, UploadCloud } from 'lucide-react';
import type { DatasetProfile, NavigationSection } from '../types/analytics';
import { formatBytes } from '../utils/csvExport';

interface TopBarProps {
  activeSection: NavigationSection;
  profile: DatasetProfile | null;
  hasAnalysis: boolean;
  isAnalyzing: boolean;
  onOpenMobileMenu: () => void;
  onNavigateUpload: () => void;
  onRunAiAnalysis: () => void;
  onExportPdf: () => void;
}

const SECTION_LABELS: Record<NavigationSection, string> = {
  dashboard: 'Dashboard',
  upload: 'Upload Dataset',
  profiling: 'Data Profiling',
  quality: 'Data Quality',
  'ai-analysis': 'AI Analysis',
  algorithms: 'Algorithm Recommendations',
  statistics: 'Statistical Analysis',
  insights: 'Business Insights',
  assistant: 'AI Assistant',
  reports: 'Download Reports',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  profile,
  hasAnalysis,
  isAnalyzing,
  onOpenMobileMenu,
  onNavigateUpload,
  onRunAiAnalysis,
  onExportPdf,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex items-center gap-2 text-sm">
          <span className="text-slate-400 hidden sm:inline">Workspace</span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
          <span className="font-display font-semibold text-slate-900 whitespace-nowrap">
            {SECTION_LABELS[activeSection]}
          </span>
          {profile && (
            <>
              <span className="text-slate-300 hidden md:inline" aria-hidden="true">·</span>
              <span className="text-xs text-slate-500 truncate max-w-[260px] hidden md:inline font-mono tabular-nums">
                {profile.fileName} ({profile.totalRows.toLocaleString()} × {profile.totalColumns} · {formatBytes(profile.fileSizeBytes)})
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {!profile ? (
          <button
            type="button"
            onClick={onNavigateUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Upload Dataset</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onRunAiAnalysis}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAnalyzing ? 'Analyzing...' : hasAnalysis ? 'Refresh AI Analysis' : 'Run AI Analysis'}</span>
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
};
