import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Search, Sparkles } from 'lucide-react';
import type { AiAnalysisResult, DatasetProfile, NavigationSection } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface DashboardViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  isAnalyzing: boolean;
  aiError: string | null;
  onNavigate: (section: NavigationSection) => void;
  onRunAiAnalysis: () => void;
}

const TYPE_COLORS: Record<string, string> = {
  numerical: '#2563EB',
  categorical: '#4F46E5',
  date: '#0D9488',
  boolean: '#D97706',
  text: '#64748B',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  aiError,
  onNavigate,
  onRunAiAnalysis,
}) => {
  const [previewSearch, setPreviewSearch] = useState('');

  const typeChartData = useMemo(() => {
    if (!profile) return [];
    return Object.entries(profile.typeBreakdown)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({
        type: type.charAt(0).toUpperCase() + type.slice(1),
        rawType: type,
        count,
      }));
  }, [profile]);

  const issueColumnsChart = useMemo(() => {
    if (!profile) return [];
    return profile.columns
      .map((c) => ({
        name: c.name.length > 16 ? `${c.name.slice(0, 14)}..` : c.name,
        missingPct: c.missingPct,
        outlierPct: c.outlierPct ?? 0,
      }))
      .filter((c) => c.missingPct > 0 || c.outlierPct > 0)
      .slice(0, 8);
  }, [profile]);

  const filteredPreview = useMemo(() => {
    if (!profile) return [];
    const q = previewSearch.trim().toLowerCase();
    if (!q) return profile.previewRows.slice(0, 15);
    return profile.previewRows
      .filter((row) =>
        Object.values(row).some((val) => val !== null && String(val).toLowerCase().includes(q))
      )
      .slice(0, 15);
  }, [profile, previewSearch]);

  if (!profile) {
    return (
      <EmptyState
        title="No Dataset Loaded"
        description="Upload a CSV, XLS, or XLSX dataset—or load one of the built-in domain benchmarks—to generate automated profiling, statistical diagnostics, and dynamic AI algorithm recommendations."
        onAction={() => onNavigate('upload')}
      />
    );
  }

  const qualityStatusLabel =
    profile.quality.overallScore >= 85
      ? 'Healthy'
      : profile.quality.overallScore >= 65
        ? 'Needs Attention'
        : 'Critical Gaps';

  const qualityStatusColor =
    profile.quality.overallScore >= 85
      ? 'text-emerald-700'
      : profile.quality.overallScore >= 65
        ? 'text-amber-700'
        : 'text-red-700';

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            Executive Overview · {analysis ? analysis.datasetDomain : 'Statistical Profile Active'}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            {profile.fileName}
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>
            Engine: <strong className="text-slate-700">Calculated Stats</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            AI Advisor:{' '}
            <strong className={analysis ? 'text-indigo-700' : 'text-slate-700'}>
              {isAnalyzing ? 'Running...' : analysis ? 'Ready' : 'Pending'}
            </strong>
          </span>
        </div>
      </div>

      {aiError && (
        <div className="flex items-center justify-between gap-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onClick={onRunAiAnalysis}
            className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded-md whitespace-nowrap"
          >
            Retry AI Analysis
          </button>
        </div>
      )}

      {/* Required 7 Core KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Total Records</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {profile.totalRows.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Calculated</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Total Variables</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {profile.totalColumns}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {profile.typeBreakdown.numerical} num · {profile.typeBreakdown.categorical} cat
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Missing Values</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {profile.quality.totalMissingCells.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-1">
            {profile.quality.totalMissingPct}% of cells
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Duplicate Records</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {profile.quality.duplicateRowCount.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-1">
            {profile.quality.duplicateRowPct}% of rows
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Data Quality Score</p>
          <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums mt-1">
            {profile.quality.overallScore}
            <span className="text-xs font-normal text-slate-400">/100</span>
          </p>
          <p className={`text-[11px] font-medium mt-1 ${qualityStatusColor}`}>
            {qualityStatusLabel}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">AI Objectives</p>
          <p className="font-mono text-xl font-semibold text-indigo-700 tabular-nums mt-1">
            {isAnalyzing ? '...' : analysis ? analysis.analyticalObjectives.length : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">AI-Identified</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">ML Algorithms</p>
          <p className="font-mono text-xl font-semibold text-indigo-700 tabular-nums mt-1">
            {isAnalyzing ? '...' : analysis ? analysis.algorithmRecommendations.length : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">AI-Recommended</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column Schema Composition */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Variable Type Distribution
              </h2>
              <p className="text-xs text-slate-500">Inferred column schema breakdown</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profiling')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
            >
              Details
            </button>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="type" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#e2e8f0' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {typeChartData.map((entry) => (
                    <Cell key={entry.rawType} fill={TYPE_COLORS[entry.rawType] ?? '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Data Quality Dimensions */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Quality Dimension Health
                </h2>
                <p className="text-xs text-slate-500">Calculated across {profile.profiledRowsCount.toLocaleString()} rows</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('quality')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
              >
                Inspect
              </button>
            </div>

            <div className="space-y-3.5 mt-2">
              {[
                { label: 'Completeness', value: profile.quality.dimensions.completeness },
                { label: 'Uniqueness', value: profile.quality.dimensions.uniqueness },
                { label: 'Format Consistency', value: profile.quality.dimensions.consistency },
                { label: 'Outlier Health', value: profile.quality.dimensions.outlierHealth },
              ].map((dim) => (
                <div key={dim.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600">{dim.label}</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {dim.value}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        dim.value >= 85
                          ? 'bg-emerald-600'
                          : dim.value >= 65
                            ? 'bg-amber-500'
                            : 'bg-red-600'
                      }`}
                      style={{ width: `${dim.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 pt-4 border-t border-slate-100 mt-4 tabular-nums">
            {profile.quality.issues.length} diagnostic issues flagged · Original dataset preserved
          </p>
        </div>

        {/* Missing & Outlier Exposure Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Missing & Outlier Rates (%)
              </h2>
              <p className="text-xs text-slate-500">Columns requiring preprocessing</p>
            </div>
          </div>
          {issueColumnsChart.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              No missing values or statistical outliers detected across columns.
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={issueColumnsChart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#e2e8f0' }} />
                  <Bar dataKey="missingPct" name="Missing %" fill="#D97706" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="outlierPct" name="Outlier %" fill="#4F46E5" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* AI Strategic Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-indigo-600">AI-Generated Advisory Snapshot</p>
            <h2 className="font-display text-base font-semibold text-slate-900 mt-0.5">
              {isAnalyzing
                ? 'Generating dynamic analytical objectives and algorithm rankings...'
                : analysis
                  ? `${analysis.datasetDomain} — ${analysis.analyticalObjectives.length} Analytical Pathways Identified`
                  : 'Run AI Analysis for Dynamic Objectives & Algorithm Rankings'}
            </h2>
          </div>
          {analysis ? (
            <button
              type="button"
              onClick={() => onNavigate('algorithms')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
            >
              <span>View Algorithm Rankings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRunAiAnalysis}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAnalyzing ? 'Analyzing Dataset...' : 'Run Gemini AI Advisor'}</span>
            </button>
          )}
        </div>

        {isAnalyzing ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : analysis ? (
          <div className="pt-4 space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.businessInsights.executiveSummary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {analysis.analyticalObjectives.slice(0, 3).map((obj) => {
                const topAlg = analysis.algorithmRecommendations.find(
                  (a) => a.objectiveId === obj.id && a.rank === 1
                ) ?? analysis.algorithmRecommendations.find((a) => a.objectiveTitle === obj.title);
                return (
                  <div key={obj.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                    <p className="text-[11px] font-medium text-indigo-700">
                      {obj.paradigm.replace('_', ' ')} ·{' '}
                      {obj.targetVariable ? `Target: ${obj.targetVariable}` : 'Unsupervised'}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 mt-1">{obj.title}</p>
                    {topAlg && (
                      <p className="text-xs text-slate-600 mt-2">
                        Top Pick: <strong className="text-slate-900">{topAlg.algorithmName}</strong>{' '}
                        <span className="font-mono tabular-nums text-indigo-700">
                          ({topAlg.suitabilityScore}/100 suitability)
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-4">
            Click &ldquo;Run Gemini AI Advisor&rdquo; to inspect column semantics, detect supervised vs. unsupervised objectives, rank algorithms, and generate business strategy insights.
          </p>
        )}
      </div>

      {/* Dataset Preview Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Dataset Sample Preview
            </h2>
            <p className="text-xs text-slate-500">
              Showing up to 15 records from original uploaded dataset
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={previewSearch}
              onChange={(e) => setPreviewSearch(e.target.value)}
              placeholder="Filter preview rows..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                {profile.columns.map((col) => (
                  <th
                    key={col.name}
                    className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                      col.inferredType === 'numerical' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPreview.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80">
                  {profile.columns.map((col) => {
                    const val = row[col.name];
                    return (
                      <td
                        key={col.name}
                        className={`py-2 px-3 whitespace-nowrap ${
                          col.inferredType === 'numerical'
                            ? 'text-right font-mono tabular-nums text-slate-800'
                            : 'text-slate-700'
                        }`}
                      >
                        {val === null || val === undefined || val === '' ? (
                          <span className="text-amber-700 font-mono text-[11px]">null</span>
                        ) : (
                          String(val)
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
