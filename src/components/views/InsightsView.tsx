import React from 'react';
import { AlertCircle, CheckCircle2, Sparkles, TrendingUp } from 'lucide-react';
import type { AiAnalysisResult, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface InsightsViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  isAnalyzing: boolean;
  onRunAiAnalysis: () => void;
  onNavigateUpload: () => void;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  onRunAiAnalysis,
  onNavigateUpload,
}) => {
  if (!profile) {
    return (
      <EmptyState
        title="Business Insights & Decision Strategy"
        description="Upload a dataset and run AI analysis to translate technical patterns, correlations, and model pathways into practical business decisions."
        onAction={onNavigateUpload}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            AI-Generated Executive Interpretation · Grounded in Dataset Statistics
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Business Insights & Actionable Strategy
          </h1>
        </div>
        {!analysis && (
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onRunAiAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAnalyzing ? 'Analyzing...' : 'Generate Business Insights'}</span>
          </button>
        )}
      </div>

      {isAnalyzing ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !analysis ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          Run AI Analysis to synthesize patterns, operational risks, opportunities, and prioritized business recommendations.
        </div>
      ) : (
        <>
          {/* Executive Summary */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
              Executive Summary
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.businessInsights.executiveSummary}
            </p>
          </div>

          {/* Patterns, Relationships, Opportunities, Operational Problems */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <h2 className="font-display">Important Patterns & Trends</h2>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {analysis.businessInsights.patternsAndTrends.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Significant Variable Relationships
              </h2>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {analysis.businessInsights.significantRelationships.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <h2 className="font-display">Potential Business Opportunities</h2>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {analysis.businessInsights.businessOpportunities.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <h2 className="font-display">Possible Operational Problems</h2>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {analysis.businessInsights.operationalProblems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Actionable Recommendations Matrix */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Actionable Recommendations & Expected Outcomes
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Recommended Action</th>
                    <th className="py-3 px-4 font-medium">Linked Analytical Finding</th>
                    <th className="py-3 px-4 font-medium">Expected Business Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysis.businessInsights.actionableRecommendations.map((rec, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold whitespace-nowrap">
                        <span
                          className={
                            rec.priority === 'High'
                              ? 'text-red-700'
                              : rec.priority === 'Medium'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {rec.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{rec.action}</td>
                      <td className="py-3 px-4 text-slate-600">{rec.linkedFinding}</td>
                      <td className="py-3 px-4 text-slate-700">{rec.expectedOutcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Risks & Analytical Limitations */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Risks & Analytical Limitations
            </h2>
            <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4 leading-relaxed">
              {analysis.businessInsights.risksAndLimitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};
