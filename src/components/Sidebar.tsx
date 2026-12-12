import React from 'react';
import {
  BarChart3,
  Bot,
  BrainCircuit,
  Cpu,
  FileDown,
  LayoutDashboard,
  Lightbulb,
  ShieldCheck,
  Sigma,
  UploadCloud,
  X,
} from 'lucide-react';
import type { NavigationSection } from '../types/analytics';

interface SidebarProps {
  activeSection: NavigationSection;
  onSelect: (section: NavigationSection) => void;
  hasDataset: boolean;
  hasAnalysis: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: NavigationSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresDataset?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload Dataset', icon: UploadCloud },
  { id: 'profiling', label: 'Data Profiling', icon: BarChart3, requiresDataset: true },
  { id: 'quality', label: 'Data Quality', icon: ShieldCheck, requiresDataset: true },
  { id: 'ai-analysis', label: 'AI Analysis', icon: BrainCircuit, requiresDataset: true },
  { id: 'algorithms', label: 'Algorithm Recommendations', icon: Cpu, requiresDataset: true },
  { id: 'statistics', label: 'Statistical Analysis', icon: Sigma, requiresDataset: true },
  { id: 'insights', label: 'Business Insights', icon: Lightbulb, requiresDataset: true },
  { id: 'assistant', label: 'AI Assistant', icon: Bot, requiresDataset: true },
  { id: 'reports', label: 'Download Reports', icon: FileDown, requiresDataset: true },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  hasDataset,
  hasAnalysis,
  mobileOpen,
  onCloseMobile,
}) => {
  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      <div className="flex items-center justify-between h-16 px-5 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded"
        >
          DataMind AI
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const disabled = item.requiresDataset && !hasDataset;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : disabled
                    ? 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-indigo-600' : disabled ? 'text-slate-300' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'algorithms' && hasAnalysis && (
                <span className="text-xs font-mono tabular-nums text-indigo-600 shrink-0">Ready</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-3.5 border-t border-slate-200 text-xs text-slate-500 space-y-1">
        <p className="font-medium text-slate-700">Intelligent Analytics Advisor</p>
        <p>Dynamic profiling · Gemini AI</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
