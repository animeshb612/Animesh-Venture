import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import type { AiAnalysisResult, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface AiAnalysisViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  isAnalyzing: boolean;
  aiError: string | null;
  onRunAiAnalysis: () => void;
  onNavigateUpload: () => void;
  onGoToAlgorithms: () => void;
}

export const AiAnalysisView: React.FC<AiAnalysisViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  aiError,
  onRunAiAnalysis,
  onNavigateUpload,
  onGoToAlgorithms,
}) => {
  if (!profile) {
    return (
      <EmptyState
        title="AI Analytical Objective Discovery"
        description="Upload a dataset to have Gemini analyze column semantics, assess data sufficiency, identify potential target variables or unsupervised structures, and formulate analytical objectives."
        onAction={onNavigateUpload}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            AI-Generated Structural & Objective Advisory
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            AI Analytical Objectives & Variable Roles
          </h1>
        </div>
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={onRunAiAnalysis}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isAnalyzing ? 'Analyzing Dataset...' : analysis ? 'Re-run AI Analysis' : 'Run AI Analysis'}</span>
        </button>
      </div>

      {aiError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {isAnalyzing ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !analysis ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">
            Ready to analyze &ldquo;{profile.fileName}&rdquo;
          </p>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Gemini will inspect your {profile.totalColumns} column profiles, missingness, distributions, and computed correlations to determine business problems, target variables, and analytical paradigms.
          </p>
        </div>
      ) : (
        <>
          {/* Data Sufficiency Notice */}
          <div
            className={`border rounded-lg p-4 flex items-start gap-3 text-xs ${
              analysis.dataSufficiency.status === 'sufficient'
                ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                : analysis.dataSufficiency.status === 'limited'
                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                  : 'bg-red-50/70 border-red-200 text-red-900'
            }`}
          >
            {analysis.dataSufficiency.status === 'sufficient' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1.5">
              <p className="font-semibold">
                Data Sufficiency Assessment:{' '}
                <span className="capitalize">{analysis.dataSufficiency.status}</span> · Domain:{' '}
                {analysis.datasetDomain}
              </p>
              <p className="leading-relaxed">{analysis.dataSufficiency.summary}</p>
              {analysis.dataSufficiency.caveats.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 pt-1">
                  {analysis.dataSufficiency.caveats.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Business Problems & Target Assessment */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Identified Business Problems
              </h2>
              <ul className="space-y-2 text-xs text-slate-700">
                {analysis.businessProblems.map((prob, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 py-1.5 border-b border-slate-100 last:border-b-0">
                    <span className="font-mono text-indigo-600 font-semibold shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{prob}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Target Variable Assessment
                </h2>
                <span className="text-xs font-medium text-indigo-700">
                  {analysis.hasClearTarget ? 'Supervised Target Detected' : 'Unsupervised / Exploratory'}
                </span>
              </div>

              {!analysis.hasClearTarget || analysis.potentialTargets.length === 0 ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex items-start gap-2.5 text-xs text-slate-700">
                  <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">No Explicit Target Variable Assumed</p>
                    <p className="mt-1 leading-relaxed">
                      This dataset does not present an unambiguous labeled outcome column. DataMind AI recommends unsupervised segmentation, clustering, dimensionality reduction, or exploratory statistical methods instead.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {analysis.potentialTargets.map((t, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-md text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">{t.column}</span>
                        <span className="text-indigo-700 font-medium">{t.taskType}</span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">{t.rationale}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Analytical Objectives */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recommended Analytical Objectives ({analysis.analyticalObjectives.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supervised, unsupervised, time-series, and statistical workflows tailored to this dataset
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToAlgorithms}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
              >
                Explore Ranked Algorithms →
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {analysis.analyticalObjectives.map((obj) => (
                <div key={obj.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-indigo-700 capitalize">
                      {obj.paradigm.replace('_', ' ')}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600 font-mono">
                      Target: {obj.targetVariable ?? 'None (Unsupervised)'}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900">{obj.title}</h3>
                  <p className="text-xs text-slate-700 leading-relaxed">{obj.businessGoal}</p>
                  <p className="text-xs text-slate-500">
                    <strong className="text-slate-700">Input Variables:</strong>{' '}
                    <span className="font-mono">{obj.inputVariables.join(', ')}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    <strong className="text-slate-700">Feasibility Note:</strong> {obj.feasibilityNote}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Relevant Input Variables Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Relevant Input Variables & Feature Roles
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-medium">Column</th>
                    <th className="py-2.5 px-4 font-medium">Assigned Role</th>
                    <th className="py-2.5 px-4 font-medium">Analytical Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysis.relevantInputVariables.map((v, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {v.column}
                      </td>
                      <td className="py-2.5 px-4 text-indigo-700 font-medium whitespace-nowrap">
                        {v.role}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{v.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
