import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Search } from 'lucide-react';
import type { ColumnDataType, ColumnProfile, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface ProfilingViewProps {
  profile: DatasetProfile | null;
  onNavigateUpload: () => void;
}

const TYPE_FILTERS: { id: 'all' | ColumnDataType; label: string }[] = [
  { id: 'all', label: 'All Columns' },
  { id: 'numerical', label: 'Numerical' },
  { id: 'categorical', label: 'Categorical' },
  { id: 'date', label: 'Date' },
  { id: 'boolean', label: 'Boolean' },
  { id: 'text', label: 'Text' },
];

export const ProfilingView: React.FC<ProfilingViewProps> = ({ profile, onNavigateUpload }) => {
  const [typeFilter, setTypeFilter] = useState<'all' | ColumnDataType>('all');
  const [search, setSearch] = useState('');
  const [selectedColName, setSelectedColName] = useState<string | null>(null);

  const filteredColumns = useMemo(() => {
    if (!profile) return [];
    const q = search.trim().toLowerCase();
    return profile.columns.filter((c) => {
      const matchesType = typeFilter === 'all' || c.inferredType === typeFilter;
      const matchesSearch = !q || c.name.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [profile, typeFilter, search]);

  const activeColumn: ColumnProfile | null = useMemo(() => {
    if (!profile || profile.columns.length === 0) return null;
    if (selectedColName) {
      const found = profile.columns.find((c) => c.name === selectedColName);
      if (found) return found;
    }
    return filteredColumns[0] ?? profile.columns[0];
  }, [profile, selectedColName, filteredColumns]);

  if (!profile) {
    return (
      <EmptyState
        title="Automatic Data Profiling"
        description="Upload a CSV or Excel dataset to inspect variable types, descriptive statistics, distributions, cardinality, missingness, and outlier diagnostics."
        onAction={onNavigateUpload}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-600">
            Statistically Calculated Results · {profile.profiledRowsCount.toLocaleString()} Rows Profiled
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Variable Profiling & Distributions
          </h1>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {profile.typeBreakdown.numerical} num · {profile.typeBreakdown.categorical} cat ·{' '}
          {profile.typeBreakdown.date} date · {profile.typeBreakdown.boolean} bool ·{' '}
          {profile.typeBreakdown.text} text
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTypeFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                typeFilter === f.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search variable name..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>
      </div>

      {/* Split Layout: Column Directory Table + Selected Column Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-3.5 font-medium">Variable</th>
                  <th className="py-3 px-3 font-medium">Type</th>
                  <th className="py-3 px-3 font-medium text-right">Missing</th>
                  <th className="py-3 px-3 font-medium text-right">Unique</th>
                  <th className="py-3 px-3 font-medium text-right">Outliers</th>
                  <th className="py-3 px-3 font-medium">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredColumns.map((col) => {
                  const isSelected = activeColumn?.name === col.name;
                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColName(col.name)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 capitalize whitespace-nowrap">
                        {col.inferredType}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className={col.missingPct > 0 ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                          {col.missingCount} ({col.missingPct}%)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {col.inferredType === 'numerical' ? (
                          <span className={(col.outlierCount ?? 0) > 0 ? 'text-indigo-700 font-medium' : 'text-slate-500'}>
                            {col.outlierCount ?? 0}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] whitespace-nowrap">
                        {col.isConstant ? (
                          <span className="text-red-700 font-medium">Constant</span>
                        ) : col.isPotentialId ? (
                          <span className="text-slate-500">Identifier</span>
                        ) : col.inconsistentFormats.length > 0 ? (
                          <span className="text-amber-700">Format variance</span>
                        ) : (
                          <span className="text-emerald-700">Nominal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Deep-Dive Inspector */}
        {activeColumn && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="capitalize font-medium text-indigo-600">
                  {activeColumn.inferredType} variable
                </span>
                <span className="font-mono tabular-nums">
                  Cardinality: {activeColumn.cardinalityLevel.replace('_', ' ')}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-1">
                {activeColumn.name}
              </h2>
              <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                {activeColumn.nonNullCount.toLocaleString()} valid · {activeColumn.missingCount.toLocaleString()} missing ({activeColumn.missingPct}%) · {activeColumn.uniqueCount.toLocaleString()} unique
              </p>
            </div>

            {activeColumn.irrelevantReason && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{activeColumn.irrelevantReason}</span>
              </div>
            )}

            {activeColumn.inconsistentFormats.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 space-y-1">
                <p className="font-semibold">Format Inconsistencies Detected</p>
                {activeColumn.inconsistentFormats.map((inc, idx) => (
                  <p key={idx} className="text-amber-800">
                    {inc.issue} ({inc.affectedCount} rows · e.g. {inc.examples.join(', ')})
                  </p>
                ))}
              </div>
            )}

            {/* Type-Specific Descriptive Statistics */}
            {activeColumn.inferredType === 'numerical' && (
              <>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  {[
                    { label: 'Mean', val: activeColumn.mean?.toLocaleString() },
                    { label: 'Median', val: activeColumn.median?.toLocaleString() },
                    { label: 'Std Dev', val: activeColumn.stdDev?.toLocaleString() },
                    { label: 'Min', val: activeColumn.min?.toLocaleString() },
                    { label: 'Q1 (25%)', val: activeColumn.q1?.toLocaleString() },
                    { label: 'Q3 (75%)', val: activeColumn.q3?.toLocaleString() },
                    { label: 'Max', val: activeColumn.max?.toLocaleString() },
                    { label: 'IQR', val: activeColumn.iqr?.toLocaleString() },
                    { label: 'Skewness', val: activeColumn.skewness?.toString() },
                  ].map((stat) => (
                    <div key={stat.label} className="p-2.5 bg-slate-50 rounded-md">
                      <p className="text-[11px] text-slate-500">{stat.label}</p>
                      <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                        {stat.val ?? '—'}
                      </p>
                    </div>
                  ))}
                </div>

                {activeColumn.histogram && activeColumn.histogram.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-800 mb-2">
                      Value Distribution Histogram
                    </p>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={activeColumn.histogram} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                          <XAxis dataKey="bin" tick={{ fontSize: 9, fill: '#64748b' }} interval={1} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
                          <Bar dataKey="count" name="Frequency" fill="#2563EB" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {(activeColumn.outlierCount ?? 0) > 0 && (
                  <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    <p className="font-medium text-slate-800">
                      IQR Outlier Summary ({activeColumn.outlierCount} rows · {activeColumn.outlierPct}%)
                    </p>
                    <p className="font-mono tabular-nums text-[11px]">
                      Expected Fence: [{activeColumn.outlierLowerBound}, {activeColumn.outlierUpperBound}]
                    </p>
                    {activeColumn.sampleOutliers && activeColumn.sampleOutliers.length > 0 && (
                      <p className="font-mono tabular-nums text-[11px] text-indigo-700">
                        Sample outliers: {activeColumn.sampleOutliers.join(', ')}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {(activeColumn.inferredType === 'categorical' || activeColumn.inferredType === 'boolean') &&
              activeColumn.topValues && (
                <div>
                  <p className="text-xs font-semibold text-slate-800 mb-2">
                    Top Category Frequencies
                  </p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activeColumn.topValues.slice(0, 8)}
                        layout="vertical"
                        margin={{ top: 4, right: 12, left: 4, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis
                          type="category"
                          dataKey="value"
                          width={95}
                          tick={{ fontSize: 10, fill: '#334155' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
                        <Bar dataKey="count" name="Count" fill="#4F46E5" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

            {activeColumn.inferredType === 'date' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Earliest Date</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">{activeColumn.minDate}</p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Latest Date</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">{activeColumn.maxDate}</p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Span (Days)</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {activeColumn.dateSpanDays?.toLocaleString()}
                    </p>
                  </div>
                </div>

                {activeColumn.timeSeriesDistribution && activeColumn.timeSeriesDistribution.length > 1 && (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={activeColumn.timeSeriesDistribution} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
                        <Area type="monotone" dataKey="count" stroke="#0D9488" fill="#CCFBF1" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}

            {activeColumn.inferredType === 'text' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Min Length</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {activeColumn.minLength ?? 0} chars
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Avg Length</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {activeColumn.avgLength ?? 0} chars
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-md">
                    <p className="text-[11px] text-slate-500">Max Length</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {activeColumn.maxLength ?? 0} chars
                    </p>
                  </div>
                </div>
                <div>
                  <p className="font-medium text-slate-700 mb-1.5">Sample Entries</p>
                  <ul className="space-y-1 text-slate-600 font-mono text-[11px]">
                    {activeColumn.sampleValues.map((sv, i) => (
                      <li key={i} className="truncate bg-slate-50 px-2.5 py-1.5 rounded">
                        {sv}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
