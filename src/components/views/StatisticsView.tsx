import React from 'react';
import { Sparkles } from 'lucide-react';
import type { AiAnalysisResult, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface StatisticsViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  isAnalyzing: boolean;
  onRunAiAnalysis: () => void;
  onNavigateUpload: () => void;
}

function getCorrelationCellStyle(r: number): string {
  const abs = Math.abs(r);
  if (abs >= 0.75) return r > 0 ? 'bg-indigo-600 text-white' : 'bg-rose-600 text-white';
  if (abs >= 0.45) return r > 0 ? 'bg-indigo-200 text-indigo-950' : 'bg-rose-200 text-rose-950';
  if (abs >= 0.2) return r > 0 ? 'bg-indigo-50 text-indigo-900' : 'bg-rose-50 text-rose-900';
  return 'bg-slate-50 text-slate-600';
}

export const StatisticsView: React.FC<StatisticsViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  onRunAiAnalysis,
  onNavigateUpload,
}) => {
  if (!profile) {
    return (
      <EmptyState
        title="Statistical & Hypothesis Analysis"
        description="Upload a dataset to compute exact Pearson correlations, t-tests, ANOVA, Chi-square tests, and receive tailored statistical technique recommendations."
        onAction={onNavigateUpload}
      />
    );
  }

  const { numericColumns, correlationMatrix, topCorrelations, calculatedTests } = profile.statistics;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <p className="text-xs font-medium text-indigo-600">
          Calculated Statistics & AI Methodological Guidance
        </p>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
          Statistical Analysis & Hypothesis Testing
        </h1>
      </div>

      {/* Section 1: Statistically Calculated Results */}
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Statistically Calculated Results
          </h2>
          <p className="text-xs text-slate-500">
            Computed directly from your uploaded records using exact parametric and contingency formulas.
          </p>
        </div>

        {/* Correlation Matrix */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Pearson Correlation Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Pairwise linear correlation coefficients (r) across numerical features
            </p>
          </div>

          {numericColumns.length < 2 ? (
            <p className="text-xs text-slate-500">
              At least two non-constant numerical variables are required to compute a correlation matrix.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-slate-500 font-medium">Variable</th>
                    {numericColumns.map((col) => (
                      <th
                        key={col}
                        className="p-2 text-center text-slate-700 font-medium max-w-[100px] truncate"
                        title={col}
                      >
                        {col.length > 12 ? `${col.slice(0, 10)}..` : col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {numericColumns.map((rowCol, i) => (
                    <tr key={rowCol} className="border-t border-slate-100">
                      <td className="p-2 font-medium text-slate-800 whitespace-nowrap pr-4">
                        {rowCol}
                      </td>
                      {numericColumns.map((colCol, j) => {
                        const r = correlationMatrix[i]?.[j] ?? 0;
                        return (
                          <td
                            key={colCol}
                            title={`${rowCol} vs ${colCol}: r = ${r.toFixed(3)}`}
                            className={`p-2 text-center border border-white min-w-[54px] ${getCorrelationCellStyle(
                              r
                            )}`}
                          >
                            {r.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {topCorrelations.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-800 mb-2">Strongest Pairwise Relationships</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {topCorrelations.slice(0, 6).map((pair) => (
                  <div
                    key={`${pair.colA}_${pair.colB}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 rounded-md"
                  >
                    <span className="text-slate-700 truncate">
                      {pair.colA} × {pair.colB}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        Math.abs(pair.pearsonR) >= 0.65
                          ? 'text-indigo-700'
                          : Math.abs(pair.pearsonR) >= 0.35
                            ? 'text-slate-800'
                            : 'text-slate-500'
                      }`}
                    >
                      r = {pair.pearsonR.toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Hypothesis & Comparative Tests */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Automated Hypothesis & Group Comparative Tests
            </h3>
            <p className="text-xs text-slate-500">
              Welch&apos;s t-tests, One-Way ANOVA, Chi-Square independence tests, and OLS regressions evaluated directly on dataset columns
            </p>
          </div>

          {calculatedTests.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No valid variable pairs with sufficient sample size were found for automated t-test, ANOVA, Chi-square, or regression tests.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {calculatedTests.map((test) => (
                <div key={test.id} className="p-5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-indigo-600 font-medium">
                        {test.variables.join(' · ')}
                      </p>
                      <h4 className="font-display text-sm font-semibold text-slate-900">
                        {test.testName}
                      </h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                      <span className="text-slate-700">
                        {test.statisticLabel} = <strong>{test.statisticValue}</strong>
                      </span>
                      {test.pValue !== null && (
                        <span
                          className={`font-semibold ${
                            test.isSignificantAt05 ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          p = {test.pValue < 0.0001 ? '< 0.0001' : test.pValue.toFixed(4)}
                        </span>
                      )}
                      {test.effectSizeLabel && test.effectSizeValue !== undefined && (
                        <span className="text-slate-600">
                          {test.effectSizeLabel}: {test.effectSizeValue}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{test.interpretation}</p>
                  {test.groupSummaries && test.groupSummaries.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-1 text-[11px] font-mono tabular-nums text-slate-600">
                      {test.groupSummaries.map((g) => (
                        <span key={g.group} className="bg-slate-50 px-2.5 py-1 rounded">
                          {g.group}: n={g.count}, μ={g.mean}, σ={g.stdDev}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section 2: AI-Recommended Statistical Methods */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              AI-Recommended Statistical & Analytical Techniques
            </h2>
            <p className="text-xs text-slate-500">
              Dynamically selected by Gemini based on your dataset&apos;s variables, distributions, and analytical objectives.
            </p>
          </div>
          {!analysis && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRunAiAnalysis}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAnalyzing ? 'Analyzing...' : 'Generate Recommendations'}</span>
            </button>
          )}
        </div>

        {isAnalyzing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-36 bg-white border border-slate-200 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : analysis ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.statisticalRecommendations.map((rec, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-indigo-600">{rec.category}</span>
                  <span className="font-mono text-slate-500 truncate max-w-[200px]">
                    {rec.applicableColumns.join(', ')}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {rec.technique}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Why relevant:</strong> {rec.whyRelevantForDataset}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-800">When to use:</strong> {rec.whenToUse}
                </p>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <strong className="text-slate-700">Expected insight:</strong> {rec.expectedInsight}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
            Run AI Analysis to receive tailored recommendations for regression, hypothesis tests, confidence intervals, time-series, or cohort methods.
          </div>
        )}
      </div>
    </div>
  );
};
