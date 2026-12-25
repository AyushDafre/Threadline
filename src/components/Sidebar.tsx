import {Code2, Moon, Plus, Search, SlidersHorizontal, Sun, Trash2, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {ChatSession, ThemeMode} from '../types/chat';
import {formatRelativeDate} from '../utils/storage';

interface SidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  theme: ThemeMode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onOpenSettings: () => void;
  onOpenSource: () => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  sessions,
  activeSessionId,
  theme,
  mobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onOpenSettings,
  onOpenSource,
  onToggleTheme,
}: SidebarProps) {
  const [query, setQuery] = useState('');

  const filteredSessions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!trimmed) return sorted;
    return sorted.filter(
      (s) =>
        s.title.toLowerCase().includes(trimmed) ||
        s.messages.some((m) => m.content.toLowerCase().includes(trimmed)),
    );
  }, [sessions, query]);

  const content = (
    <div className="flex h-full w-[268px] flex-col border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
      {/* Brand row */}
      <div className="flex h-14 items-center justify-between px-4">
        <span className="text-[17px] font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100">
          Threadline
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Primary New Chat action */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white dark:focus-visible:ring-offset-slate-900"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New chat</span>
        </button>
      </div>

      {/* Search filter */}
      {sessions.length > 0 && (
        <div className="px-3 pb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats"
              aria-label="Search chats"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400"
            />
          </div>
        </div>
      )}

      {/* Sessions list */}
      <div className="thread-scroll flex-1 overflow-y-auto px-2 pb-4">
        <div className="px-2 pb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          Conversations
        </div>

        {filteredSessions.length === 0 ? (
          <div className="px-2 py-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {sessions.length === 0
              ? 'Your isolated chat sessions will appear here after your first message.'
              : 'No conversations match your search.'}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filteredSessions.map((session) => {
              const active = session.id === activeSessionId;
              const messageCount = session.messages.length;
              return (
                <li key={session.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSession(session.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full flex-col rounded-lg px-2.5 py-2 pr-9 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      active
                        ? 'bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                        : 'text-slate-700 hover:bg-slate-200/50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="truncate text-[13px] font-medium leading-snug">
                      {session.title}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      <span>{formatRelativeDate(session.updatedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {messageCount} {messageCount === 1 ? 'msg' : 'msgs'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 opacity-0 transition-opacity hover:bg-slate-300/60 hover:text-slate-900 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group-hover:opacity-100 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    aria-label={`Delete conversation ${session.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom utility actions */}
      <div className="border-t border-slate-200 p-2 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSource();
            onCloseMobile();
          }}
          className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Code2 className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <span>Python source</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          )}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden h-full shrink-0 lg:block">{content}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            aria-label="Close sidebar overlay"
          />
          <aside className="relative z-50 h-full shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
