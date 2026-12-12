import React from 'react';
import { CheckCircle2, FileDown, FileJson, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import type {
  AiAnalysisResult,
  CleanedDatasetSummary,
  DatasetProfile,
  NavigationSection,
} from '../../types/analytics';
import { formatBytes, triggerTextDownload } from '../../utils/csvExport';
import { generateAdvisoryPdfReport } from '../../utils/pdfReport';
import { EmptyState } from '../EmptyState';

interface ReportsViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  cleanedDataset: CleanedDatasetSummary | null;
  onNavigate: (section: NavigationSection) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  profile,
  analysis,
  cleanedDataset,
  onNavigate,
}) => {
  if (!profile) {
    return (
      <EmptyState
        title="Download Reports & Cleaned Datasets"
        description="Upload a dataset to generate a comprehensive multi-page PDF advisory report and export preprocessed datasets."
        onAction={() => onNavigate('upload')}
      />
    );
  }

  const baseName = profile.fileName.replace(/\.[^.]+$/, '');

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <p className="text-xs font-medium text-indigo-600">
          Executive & Engineering Deliverables
        </p>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
          Download Reports & Cleaned Data
        </h1>
      </div>

      {/* PDF Report Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-indigo-700 font-medium">
            <FileDown className="w-4 h-4" />
            <span>Multi-Page PDF Advisory Report</span>
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            DataMind AI Analytics & Algorithm Report
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
            Includes dataset overview, variable profiling tables, data quality scores, statistical hypothesis tests, analytical objectives, ranked machine learning algorithm recommendations, recommended statistical techniques, and business insights.
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums pt-1">
            Dataset: {profile.fileName} ({formatBytes(profile.fileSizeBytes)}) · AI Analysis:{' '}
            {analysis ? 'Included' : 'Not yet run (profiling & stats included)'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => generateAdvisoryPdfReport(profile, analysis)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          <span>Download PDF Report</span>
        </button>
      </div>

      {/* Cleaned Dataset CSV Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
            <FileSpreadsheet className="w-4 h-4" />
            <span>Preprocessed CSV Export</span>
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Cleaned & Preprocessed Dataset
          </h2>
          {cleanedDataset ? (
            <div className="space-y-1">
              <p className="text-xs text-slate-600">
                Your approved preprocessing pipeline ({cleanedDataset.appliedSteps.length} transformations) has been applied to a non-destructive copy of the dataset.
              </p>
              <p className="text-xs text-emerald-700 font-mono tabular-nums flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {cleanedDataset.cleanedRows.toLocaleString()} rows × {cleanedDataset.cleanedColumns} cols ·{' '}
                  {cleanedDataset.remainingMissingCells} missing cells remaining
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              To preserve your original data, DataMind AI never modifies records automatically. Review and approve preprocessing actions in the Data Quality section to unlock your cleaned CSV export.
            </p>
          )}
        </div>

        {cleanedDataset ? (
          <button
            type="button"
            onClick={() => triggerTextDownload(`${baseName}_cleaned.csv`, cleanedDataset.csvContent)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Download Cleaned CSV</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('quality')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Review Preprocessing</span>
          </button>
        )}
      </div>

      {/* Structured JSON Export Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
            <FileJson className="w-4 h-4" />
            <span>Machine-Readable Artifact</span>
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Structured Profile & AI Recommendations (JSON)
          </h2>
          <p className="text-xs text-slate-500">
            Export complete schema statistics, correlation matrices, hypothesis test p-values, and AI recommendations for downstream ML pipelines.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            triggerTextDownload(
              `${baseName}_datamind_profile.json`,
              JSON.stringify({ profile, analysis }, null, 2),
              'application/json;charset=utf-8;'
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <FileJson className="w-4 h-4" />
          <span>Export JSON</span>
        </button>
      </div>
    </div>
  );
};
