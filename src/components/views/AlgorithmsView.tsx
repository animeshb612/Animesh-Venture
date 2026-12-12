import React, { useEffect, useMemo, useState } from 'react';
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
import { Info, Sparkles, Trophy } from 'lucide-react';
import type { AiAnalysisResult, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface AlgorithmsViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  isAnalyzing: boolean;
  onRunAiAnalysis: () => void;
  onNavigateUpload: () => void;
}

export const AlgorithmsView: React.FC<AlgorithmsViewProps> = ({
  profile,
  analysis,
  isAnalyzing,
  onRunAiAnalysis,
  onNavigateUpload,
}) => {
  const [selectedObjectiveTitle, setSelectedObjectiveTitle] = useState<string>('ALL');

  const objectiveTitles = useMemo(() => {
    if (!analysis) return [];
    const titles = new Set<string>();
    for (const rec of analysis.algorithmRecommendations) {
      titles.add(rec.objectiveTitle);
    }
    return Array.from(titles);
  }, [analysis]);

  useEffect(() => {
    setSelectedObjectiveTitle('ALL');
  }, [analysis]);

  const displayedAlgorithms = useMemo(() => {
    if (!analysis) return [];
    const list =
      selectedObjectiveTitle === 'ALL'
        ? analysis.algorithmRecommendations
        : analysis.algorithmRecommendations.filter(
            (a) => a.objectiveTitle === selectedObjectiveTitle
          );
    return [...list].sort((a, b) => {
      if (a.objectiveTitle !== b.objectiveTitle) return a.objectiveTitle.localeCompare(b.objectiveTitle);
      return a.rank - b.rank;
    });
  }, [analysis, selectedObjectiveTitle]);

  const chartData = useMemo(() => {
    return displayedAlgorithms.slice(0, 8).map((a) => ({
      name: a.algorithmName.length > 22 ? `${a.algorithmName.slice(0, 20)}..` : a.algorithmName,
      suitabilityScore: a.suitabilityScore,
      rank: a.rank,
      objective: a.objectiveTitle,
    }));
  }, [displayedAlgorithms]);

  if (!profile) {
    return (
      <EmptyState
        title="Dynamic ML Algorithm Recommendations"
        description="Upload a dataset to receive dynamically ranked machine learning algorithms tailored to your data distributions, sample size, and analytical objectives."
        onAction={onNavigateUpload}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            AI-Generated Algorithm Architecture · Dynamic Ranking
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Machine Learning Algorithm Recommendations
          </h1>
        </div>
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={onRunAiAnalysis}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isAnalyzing ? 'Analyzing...' : analysis ? 'Refresh Recommendations' : 'Generate Recommendations'}</span>
        </button>
      </div>

      {/* Transparency Notice (Business Logic Rule 6 & 7) */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-start gap-3 text-xs text-slate-600">
        <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-900">Methodology Transparency:</strong> Suitability scores (0–100) represent analytical compatibility with your dataset&apos;s size, feature types, skewness, and missingness—not empirical model accuracy. No model has been trained yet; use the suggested evaluation metrics to benchmark candidates on held-out validation splits.
        </p>
      </div>

      {isAnalyzing ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !analysis ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">No Algorithm Recommendations Generated Yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Generate Recommendations&rdquo; to evaluate your dataset with Gemini and rank the best algorithms for each objective.
          </p>
        </div>
      ) : (
        <>
          {/* Objective Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setSelectedObjectiveTitle('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedObjectiveTitle === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Objectives ({analysis.algorithmRecommendations.length})
            </button>
            {objectiveTitles.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => setSelectedObjectiveTitle(title)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap max-w-[240px] truncate ${
                  selectedObjectiveTitle === title
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {title}
              </button>
            ))}
          </div>

          {/* Suitability Score Comparison Chart */}
          {chartData.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 mb-1">
                Design Suitability Score Comparison
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Analytical fit score based on dataset characteristics (higher = stronger architectural fit)
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={150}
                      tick={{ fontSize: 11, fill: '#0f172a' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                    <Bar dataKey="suitabilityScore" name="Suitability Score" radius={[0, 4, 4, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.rank === 1 ? '#4F46E5' : '#64748B'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Detailed Algorithm Cards with All 10 Required Dimensions */}
          <div className="space-y-5">
            {displayedAlgorithms.map((alg, idx) => {
              const isTop = alg.rank === 1;
              return (
                <div
                  key={`${alg.objectiveId}_${alg.algorithmName}_${idx}`}
                  className={`bg-white rounded-lg p-6 space-y-4 ${
                    isTop ? 'border border-indigo-300' : 'border border-slate-200'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium text-indigo-700">{alg.objectiveTitle}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-700">
                          Rank #{alg.rank}
                        </span>
                        {isTop && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <Trophy className="w-3.5 h-3.5" />
                              Top Recommended Choice
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                        {alg.algorithmName}
                      </h3>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-[11px] text-slate-500">Suitability Score</p>
                      <p className="font-mono text-2xl font-bold text-indigo-700 tabular-nums">
                        {alg.suitabilityScore}
                        <span className="text-xs font-normal text-slate-400">/100</span>
                      </p>
                    </div>
                  </div>

                  {/* Why Top Choice / Why Appropriate */}
                  <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
                    {isTop && alg.whyTopChoice && (
                      <p className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-md text-slate-800">
                        <strong className="text-indigo-900">Why Top Choice for This Dataset: </strong>
                        {alg.whyTopChoice}
                      </p>
                    )}
                    <p>
                      <strong className="text-slate-900">Why Appropriate: </strong>
                      {alg.whyAppropriate}
                    </p>
                    <p>
                      <strong className="text-slate-900">Expected Business Application: </strong>
                      {alg.expectedBusinessApplication}
                    </p>
                  </div>

                  {/* 4-Column Technical Detail Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 mb-1.5">Required Preprocessing</p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {alg.requiredPreprocessing.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="font-semibold text-emerald-800 mb-1.5">Advantages</p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {alg.advantages.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="font-semibold text-amber-800 mb-1.5">Limitations</p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {alg.limitations.map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <p className="font-semibold text-slate-900 mb-1">Suggested Evaluation Metrics</p>
                        <p className="font-mono text-[11px] text-indigo-700">
                          {alg.suggestedEvaluationMetrics.join(' · ')}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 mb-1">Alternative Algorithms</p>
                        <p className="text-slate-600">
                          {alg.alternativeAlgorithms.join(', ')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
