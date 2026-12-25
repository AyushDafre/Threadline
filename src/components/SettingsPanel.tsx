import {RotateCcw, Trash2, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {DEFAULT_SYSTEM_PROMPT, MODEL_OPTIONS, THINKING_OPTIONS} from '../data/constants';
import type {ChatSettings} from '../types/chat';

interface SettingsPanelProps {
  open: boolean;
  settings: ChatSettings;
  sessionCount: number;
  onChange: (next: ChatSettings) => void;
  onClearAllSessions: () => void;
  onClose: () => void;
}

export function SettingsPanel({
  open,
  settings,
  sessionCount,
  onChange,
  onClearAllSessions,
  onClose,
}: SettingsPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Workspace settings">
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        aria-label="Close settings"
      />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-950">
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="thread-scroll flex-1 space-y-7 overflow-y-auto p-5">
          {/* Model Selection */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Model</h3>
            <div className="mt-2.5 space-y-2">
              {MODEL_OPTIONS.map((option) => {
                const active = settings.model === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChange({...settings, model: option.id})}
                    className={`flex w-full flex-col rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      active
                        ? 'border-slate-900 bg-slate-50 dark:border-slate-200 dark:bg-slate-900'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {option.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {option.id}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {option.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Reasoning Depth */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reasoning depth
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Balance response latency against depth of analysis for technical questions.
            </p>
            <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {THINKING_OPTIONS.map((option) => {
                const active = settings.thinkingLevel === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onChange({...settings, thinkingLevel: option.id})}
                    className={`rounded-md px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* System Prompt */}
          <section>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="system-prompt-input" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                System prompt
              </label>
              <button
                type="button"
                onClick={() => onChange({...settings, systemPrompt: DEFAULT_SYSTEM_PROMPT})}
                disabled={settings.systemPrompt === DEFAULT_SYSTEM_PROMPT}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset default</span>
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Applied to every turn alongside the isolated session message history.
            </p>
            <textarea
              id="system-prompt-input"
              rows={5}
              value={settings.systemPrompt}
              onChange={(e) => onChange({...settings, systemPrompt: e.target.value})}
              className="mt-2.5 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-400"
            />
          </section>

          {/* Session storage management */}
          <section className="border-t border-slate-200 pt-6 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Local history
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {sessionCount === 0
                ? 'No saved conversations in this browser yet.'
                : `${sessionCount} saved ${sessionCount === 1 ? 'conversation' : 'conversations'} stored locally in this browser.`}
            </p>

            {sessionCount > 0 && (
              <div className="mt-3">
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 whitespace-nowrap shrink-0 dark:border-red-900/60 dark:bg-slate-950 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear all conversations</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllSessions();
                        setConfirmClear(false);
                      }}
                      className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 whitespace-nowrap shrink-0"
                    >
                      Confirm clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
