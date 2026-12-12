import React, { useRef, useState } from 'react';
import { AlertCircle, Bot, Send, User } from 'lucide-react';
import type { AiAnalysisResult, ChatMessage, DatasetProfile } from '../../types/analytics';
import { EmptyState } from '../EmptyState';

interface AssistantViewProps {
  profile: DatasetProfile | null;
  analysis: AiAnalysisResult | null;
  messages: ChatMessage[];
  isSending: boolean;
  chatError: string | null;
  onSendMessage: (question: string) => void;
  onNavigateUpload: () => void;
}

const SUGGESTED_QUESTIONS = [
  'What are the most important findings in my dataset?',
  'Which machine learning algorithm should I use and why?',
  'What preprocessing steps are required before modeling?',
  'Which variables show the strongest statistical relationships?',
  'What business decisions can I take from this analysis?',
];

export const AssistantView: React.FC<AssistantViewProps> = ({
  profile,
  messages,
  isSending,
  chatError,
  onSendMessage,
  onNavigateUpload,
}) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  if (!profile) {
    return (
      <EmptyState
        title="AI Data Analyst Assistant"
        description="Upload a dataset to ask context-grounded questions about data quality, statistical tests, algorithm selection, and business decisions."
        onAction={onNavigateUpload}
      />
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    onSendMessage(trimmed);
    setInput('');
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col h-[calc(100vh-8.5rem)]">
      <div className="mb-4 shrink-0">
        <p className="text-xs font-medium text-indigo-600">
          Dataset-Grounded Gemini Assistant · {profile.fileName}
        </p>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
          AI Data Analyst Assistant
        </h1>
      </div>

      {/* Chat Container */}
      <div className="flex-1 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="py-6 space-y-5">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-slate-900">
                  Ask anything about &ldquo;{profile.fileName}&rdquo;
                </p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Responses are strictly grounded in your dataset&apos;s computed schema, quality diagnostics, statistical tests, and AI recommendations—no external facts or fabricated numbers.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(q)}
                    className="text-left px-3.5 py-2 text-xs text-slate-700 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-800 border border-slate-200 rounded-md transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-md bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-lg px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-md bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                Analyzing dataset profile and formulating response...
              </div>
            </div>
          )}

          {chatError && (
            <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{chatError}</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 border-t border-slate-200 bg-slate-50 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about columns, quality issues, algorithms, or business strategy..."
            className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask Analyst</span>
          </button>
        </form>
      </div>
    </div>
  );
};
