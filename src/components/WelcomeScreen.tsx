import {ArrowUpRight} from 'lucide-react';
import {STARTER_PROMPTS} from '../data/constants';

interface WelcomeScreenProps {
  onSelectStarter: (prompt: string) => void;
}

export function WelcomeScreen({onSelectStarter}: WelcomeScreenProps) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-3xl">
        <h1
          className="text-center text-[clamp(1.875rem,3.4vw,2.75rem)] font-semibold tracking-tight text-slate-900 dark:text-slate-100"
          style={{textWrap: 'balance'}}
        >
          What should we work through today?
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
          Multi-turn streaming chat with isolated session memory and configurable system instructions.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {STARTER_PROMPTS.map((starter) => (
            <button
              key={starter.id}
              type="button"
              onClick={() => onSelectStarter(starter.message)}
              className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {starter.label}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900 dark:text-slate-500 dark:group-hover:text-slate-200"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {starter.message}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
