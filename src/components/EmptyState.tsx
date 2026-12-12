import React from 'react';
import { Database, UploadCloud } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  onAction: () => void;
  actionLabel?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  onAction,
  actionLabel = 'Upload or Select Dataset',
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-xl mx-auto mt-10">
      <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-4">
        <Database className="w-5 h-5" />
      </div>
      <h2 className="font-display text-lg font-semibold text-slate-900 mb-2">{title}</h2>
      <p className="text-sm text-slate-600 mb-6 leading-relaxed">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap"
      >
        <UploadCloud className="w-4 h-4" />
        <span>{actionLabel}</span>
      </button>
    </div>
  );
};
