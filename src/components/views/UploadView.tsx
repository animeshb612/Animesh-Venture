import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Trash2, UploadCloud } from 'lucide-react';
import type { DatasetProfile, SampleDatasetInfo } from '../../types/analytics';
import { formatBytes } from '../../utils/csvExport';

interface UploadViewProps {
  profile: DatasetProfile | null;
  samples: SampleDatasetInfo[];
  isUploading: boolean;
  uploadError: string | null;
  onUploadFile: (file: File) => void;
  onLoadSample: (sampleId: string) => void;
  onRemoveDataset: () => void;
  onGoToDashboard: () => void;
}

export const UploadView: React.FC<UploadViewProps> = ({
  profile,
  samples,
  isUploading,
  uploadError,
  onUploadFile,
  onLoadSample,
  onRemoveDataset,
  onGoToDashboard,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onUploadFile(files[0]);
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Upload & Inspect Dataset
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload a CSV, XLS, or XLSX file (up to 50 MB) or load a domain benchmark dataset to run automatic profiling and dynamic AI modeling advisory.
        </p>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Dataset Upload Error</p>
            <p className="text-red-700 mt-0.5">{uploadError}</p>
          </div>
        </div>
      )}

      {profile && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{profile.fileName}</p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {formatBytes(profile.fileSizeBytes)} · {profile.totalRows.toLocaleString()} rows ·{' '}
                {profile.totalColumns} columns · Quality {profile.quality.overallScore}/100
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onGoToDashboard}
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={onRemoveDataset}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Dataset</span>
            </button>
          </div>
        </div>
      )}

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragActive(true);
        }}
        onDragLeave={() => setIsDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`bg-white border-2 border-dashed rounded-lg p-10 text-center transition-colors ${
          isDragActive
            ? 'border-indigo-500 bg-indigo-50/40'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xls,.xlsx"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-12 h-12 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
          <UploadCloud className="w-6 h-6" />
        </div>
        <h2 className="font-display text-base font-semibold text-slate-900">
          {isUploading ? 'Parsing and Profiling Dataset...' : 'Drag and drop your CSV or Excel file here'}
        </h2>
        <p className="text-xs text-slate-500 mt-1.5 mb-5">
          Supports .csv, .xls, and .xlsx files up to 50 MB. Original data is preserved non-destructively.
        </p>
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
        >
          {isUploading ? 'Processing File...' : 'Browse Files'}
        </button>
      </div>

      {/* Sample Datasets Section */}
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Sample Benchmark Datasets
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Test DataMind AI across distinct domains—including supervised classification, regression/time-series, healthcare risk, and target-free unsupervised segmentation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {samples.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-indigo-600 font-medium mb-1">
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>{s.domain}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-500 font-mono tabular-nums">
                    {s.rowsCount} rows · {s.columnsCount} cols
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">{s.name}</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{s.description}</p>
                <p className="text-xs text-slate-500 mt-2.5">
                  <span className="font-medium text-slate-700">Focus:</span> {s.analyticalFocus}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => onLoadSample(s.id)}
                  className="px-4 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                >
                  Load & Profile Dataset
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
