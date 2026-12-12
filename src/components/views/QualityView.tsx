import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Download, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import type {
  CleanedDatasetSummary,
  DatasetProfile,
  PreprocessingActionType,
  PreprocessingStepInput,
} from '../../types/analytics';
import { triggerTextDownload } from '../../utils/csvExport';
import { EmptyState } from '../EmptyState';

interface QualityViewProps {
  profile: DatasetProfile | null;
  cleanedDataset: CleanedDatasetSummary | null;
  isPreprocessing: boolean;
  preprocessError: string | null;
  onApplyPreprocessing: (steps: PreprocessingStepInput[]) => void;
  onNavigateUpload: () => void;
}

export const QualityView: React.FC<QualityViewProps> = ({
  profile,
  cleanedDataset,
  isPreprocessing,
  preprocessError,
  onApplyPreprocessing,
  onNavigateUpload,
}) => {
  const [selectedIssueIds, setSelectedIssueIds] = useState<Record<string, boolean>>({});
  const [scalingColumn, setScalingColumn] = useState<string>('');
  const [scalingMethod, setScalingMethod] = useState<'standardize_zscore' | 'normalize_minmax'>(
    'standardize_zscore'
  );
  const [extraScalingSteps, setExtraScalingSteps] = useState<PreprocessingStepInput[]>([]);

  useEffect(() => {
    if (!profile) {
      setSelectedIssueIds({});
      setExtraScalingSteps([]);
      return;
    }
    const defaults: Record<string, boolean> = {};
    for (const iss of profile.quality.issues) {
      // Pre-select safe cleanup defaults (imputation, duplicates, formatting), leave drop_column opt-in
      defaults[iss.id] = iss.recommendedAction !== 'drop_column';
    }
    setSelectedIssueIds(defaults);
    const firstNum = profile.columns.find((c) => c.inferredType === 'numerical' && !c.isPotentialId);
    setScalingColumn(firstNum?.name ?? '');
    setExtraScalingSteps([]);
  }, [profile]);

  if (!profile) {
    return (
      <EmptyState
        title="Data Quality Assessment"
        description="Upload a dataset to audit missing values, duplicates, outliers, inconsistent formats, and test non-destructive preprocessing pipelines."
        onAction={onNavigateUpload}
      />
    );
  }

  const toggleIssue = (id: string) => {
    setSelectedIssueIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const addScalingStep = () => {
    if (!scalingColumn) return;
    const stepId = `scale_${scalingMethod}_${scalingColumn}`;
    if (extraScalingSteps.some((s) => s.issueId === stepId)) return;
    setExtraScalingSteps((prev) => [
      ...prev,
      { issueId: stepId, column: scalingColumn, action: scalingMethod },
    ]);
  };

  const removeScalingStep = (stepId: string) => {
    setExtraScalingSteps((prev) => prev.filter((s) => s.issueId !== stepId));
  };

  const handleApply = () => {
    const issueSteps: PreprocessingStepInput[] = profile.quality.issues
      .filter((iss) => selectedIssueIds[iss.id])
      .map((iss) => ({
        issueId: iss.id,
        column: iss.column,
        action: iss.recommendedAction as PreprocessingActionType,
      }));
    onApplyPreprocessing([...issueSteps, ...extraScalingSteps]);
  };

  const numericCols = profile.columns.filter(
    (c) => c.inferredType === 'numerical' && !c.isPotentialId && !c.isConstant
  );

  const selectedCount =
    Object.values(selectedIssueIds).filter(Boolean).length + extraScalingSteps.length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            Non-Destructive Diagnostics · Original Dataset Preserved
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Data Quality Report & Preprocessing
          </h1>
        </div>
        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
          Overall Quality Score: {profile.quality.overallScore} / 100
        </div>
      </div>

      {/* Dimension Breakdown */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            title: 'Completeness',
            score: profile.quality.dimensions.completeness,
            detail: `${profile.quality.totalMissingCells.toLocaleString()} missing cells (${profile.quality.totalMissingPct}%)`,
          },
          {
            title: 'Uniqueness',
            score: profile.quality.dimensions.uniqueness,
            detail: `${profile.quality.duplicateRowCount.toLocaleString()} duplicate rows (${profile.quality.duplicateRowPct}%)`,
          },
          {
            title: 'Format Consistency',
            score: profile.quality.dimensions.consistency,
            detail: `${profile.columns.filter((c) => c.inconsistentFormats.length > 0).length} columns with mixed formats`,
          },
          {
            title: 'Outlier Health',
            score: profile.quality.dimensions.outlierHealth,
            detail: `${profile.quality.columnsWithOutliers} numerical columns with IQR outliers`,
          },
        ].map((dim) => (
          <div key={dim.title} className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">{dim.title}</p>
            <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {dim.score}
              <span className="text-xs font-normal text-slate-400">/100</span>
            </p>
            <p className="text-xs text-slate-500 mt-1.5">{dim.detail}</p>
          </div>
        ))}
      </div>

      {/* Preprocessing Approval Workbench */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recommended Preprocessing Actions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review and approve transformations explicitly. No automatic changes are made without your confirmation.
            </p>
          </div>
          <button
            type="button"
            disabled={isPreprocessing || selectedCount === 0}
            onClick={handleApply}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {isPreprocessing
                ? 'Applying...'
                : `Apply ${selectedCount} Approved Step${selectedCount === 1 ? '' : 's'}`}
            </span>
          </button>
        </div>

        {preprocessError && (
          <div className="p-4 bg-red-50 border-b border-red-200 text-xs text-red-700">
            {preprocessError}
          </div>
        )}

        {profile.quality.issues.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No missing values, duplicates, format inconsistencies, or outliers detected. You may still apply optional feature scaling below.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {profile.quality.issues.map((iss) => {
              const checked = !!selectedIssueIds[iss.id];
              const sevColor =
                iss.severity === 'high'
                  ? 'text-red-700'
                  : iss.severity === 'medium'
                    ? 'text-amber-700'
                    : 'text-slate-600';
              return (
                <label
                  key={iss.id}
                  className="flex items-start gap-3.5 p-4 hover:bg-slate-50/70 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleIssue(iss.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold uppercase tracking-wide ${sevColor}`}>
                        {iss.severity}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700">{iss.column}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-500 tabular-nums">
                        {iss.affectedCount.toLocaleString()} affected ({iss.affectedPct}%)
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">{iss.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{iss.description}</p>
                    <p className="text-xs text-indigo-700 mt-1.5">
                      <span className="font-medium">Action:</span> {iss.recommendedActionLabel} —{' '}
                      <span className="text-slate-600">{iss.preprocessingRationale}</span>
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        {/* Optional Standardisation / Normalisation Controls */}
        {numericCols.length > 0 && (
          <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
              <span>Optional Numerical Scaling (Standardisation / Normalisation)</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={scalingColumn}
                onChange={(e) => setScalingColumn(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                {numericCols.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={scalingMethod}
                onChange={(e) =>
                  setScalingMethod(e.target.value as 'standardize_zscore' | 'normalize_minmax')
                }
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="standardize_zscore">Z-Score Standardisation (mean=0, sd=1)</option>
                <option value="normalize_minmax">Min-Max Normalisation ([0, 1])</option>
              </select>
              <button
                type="button"
                onClick={addScalingStep}
                className="px-3.5 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-md transition-colors whitespace-nowrap"
              >
                Add Scaling Step
              </button>
            </div>

            {extraScalingSteps.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {extraScalingSteps.map((st) => (
                  <div
                    key={st.issueId}
                    className="inline-flex items-center gap-2 px-2.5 py-1 bg-white border border-slate-200 rounded text-xs text-slate-700"
                  >
                    <span>
                      {st.column}:{' '}
                      {st.action === 'standardize_zscore' ? 'Z-score' : 'Min-Max [0,1]'}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeScalingStep(st.issueId)}
                      className="text-slate-400 hover:text-red-600 font-medium"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cleaned Dataset Output Card */}
      {cleanedDataset && (
        <div className="bg-white border border-emerald-200 rounded-lg overflow-hidden">
          <div className="p-5 bg-emerald-50/50 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Cleaned Dataset Generated ({cleanedDataset.appliedSteps.length} steps applied)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                  Rows: {cleanedDataset.originalRows.toLocaleString()} →{' '}
                  {cleanedDataset.cleanedRows.toLocaleString()} · Columns:{' '}
                  {cleanedDataset.originalColumns} → {cleanedDataset.cleanedColumns} · Missing cells:{' '}
                  {cleanedDataset.remainingMissingCells} · Duplicates:{' '}
                  {cleanedDataset.remainingDuplicates}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const baseName = profile.fileName.replace(/\.[^.]+$/, '');
                triggerTextDownload(`${baseName}_cleaned.csv`, cleanedDataset.csvContent);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Cleaned CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  {cleanedDataset.columnNames.map((col) => (
                    <th key={col} className="py-2 px-3 font-medium whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cleanedDataset.previewRows.slice(0, 10).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {cleanedDataset.columnNames.map((col) => (
                      <td key={col} className="py-1.5 px-3 whitespace-nowrap font-mono tabular-nums text-slate-700">
                        {row[col] === null ? (
                          <span className="text-amber-700">null</span>
                        ) : (
                          String(row[col])
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Constant / Identifier Column Notice */}
      {profile.quality.constantOrIdColumns.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-start gap-3 text-xs text-slate-700">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">Constant or Identifier Columns Identified</p>
            <p className="mt-0.5 text-slate-600">
              Columns <span className="font-mono">{profile.quality.constantOrIdColumns.join(', ')}</span>{' '}
              exhibit zero variance or near-100% unique identifiers. Exclude them before training supervised or clustering models to avoid target leakage or spurious splits.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
