import {Download, Menu} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Composer} from './components/Composer';
import {MessageItem} from './components/MessageItem';
import {PythonSourceModal} from './components/PythonSourceModal';
import {SettingsPanel} from './components/SettingsPanel';
import {Sidebar} from './components/Sidebar';
import {WelcomeScreen} from './components/WelcomeScreen';
import type {ChatMessage, ChatSession, ChatSettings, ThemeMode} from './types/chat';
import {
  createId,
  deriveSessionTitle,
  exportSessionAsMarkdown,
  loadSessions,
  loadSettings,
  loadTheme,
  saveSessions,
  saveSettings,
  saveTheme,
} from './utils/storage';

interface StreamEventPayload {
  type: 'delta' | 'done' | 'error';
  text?: string;
  fullText?: string;
  message?: string;
  status?: number;
}

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const initial = loadSessions();
    if (initial.length === 0) return null;
    const latest = [...initial].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    return latest?.id ?? null;
  });
  const [settings, setSettings] = useState<ChatSettings>(() => loadSettings());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [draft, setDraft] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId],
  );

  // Persist sessions, settings, and theme
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveTheme(theme);
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Abort active stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Auto-scroll to bottom while streaming unless user scrolled up
  useEffect(() => {
    if (!stickToBottomRef.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [activeSession?.messages, isStreaming]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }, []);

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  const streamResponse = useCallback(
    async (sessionId: string, historyForApi: Array<{role: 'user' | 'assistant'; content: string}>, assistantMsgId: string) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);
      stickToBottomRef.current = true;

      const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
        setSessions((prev) =>
          prev.map((session) => {
            if (session.id !== sessionId) return session;
            return {
              ...session,
              updatedAt: Date.now(),
              messages: session.messages.map((msg) => (msg.id === assistantMsgId ? updater(msg) : msg)),
            };
          }),
        );
      };

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            messages: historyForApi,
            model: settings.model,
            thinkingLevel: settings.thinkingLevel,
            systemPrompt: settings.systemPrompt,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errMsg = `Request failed with status ${response.status}.`;
          try {
            const json = (await response.json()) as {error?: string};
            if (json.error) errMsg = json.error;
          } catch {
            // Keep fallback message
          }
          updateAssistant((msg) => ({...msg, content: errMsg, error: true}));
          return;
        }

        if (!response.body) {
          updateAssistant((msg) => ({
            ...msg,
            content: 'Streaming response body was empty. Please try again.',
            error: true,
          }));
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let sawError = false;

        while (true) {
          const {value, done} = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, {stream: true});

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            const line = block
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;

            let event: StreamEventPayload;
            try {
              event = JSON.parse(rawJson) as StreamEventPayload;
            } catch {
              continue;
            }

            if (event.type === 'delta' && typeof event.text === 'string') {
              accumulated += event.text;
              updateAssistant((msg) => ({...msg, content: accumulated, error: false}));
            } else if (event.type === 'error') {
              sawError = true;
              const errMessage = event.message || 'An unexpected error occurred while generating the reply.';
              updateAssistant((msg) => ({...msg, content: errMessage, error: true}));
            } else if (event.type === 'done' && !accumulated && typeof event.fullText === 'string' && event.fullText) {
              accumulated = event.fullText;
              updateAssistant((msg) => ({...msg, content: accumulated, error: false}));
            }
          }
        }

        if (!sawError && !accumulated.trim()) {
          updateAssistant((msg) => ({
            ...msg,
            content: 'No output was returned by the model. Try sending your prompt again.',
            error: true,
          }));
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // Keep whatever text streamed before user stopped
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Network error while contacting the server.';
        updateAssistant((msg) => ({...msg, content: message, error: true}));
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [settings.model, settings.systemPrompt, settings.thinkingLevel],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isStreaming) return;

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: text,
        createdAt: now,
      };
      const assistantMessage: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: now,
      };

      setDraft('');
      stickToBottomRef.current = true;

      let targetSessionId: string;
      let historyForApi: Array<{role: 'user' | 'assistant'; content: string}>;

      if (!activeSession) {
        targetSessionId = createId();
        const newSession: ChatSession = {
          id: targetSessionId,
          title: deriveSessionTitle(text),
          messages: [userMessage, assistantMessage],
          createdAt: now,
          updatedAt: now,
        };
        setSessions((prev) => [newSession, ...prev]);
        setActiveSessionId(targetSessionId);
        historyForApi = [{role: 'user', content: text}];
      } else {
        targetSessionId = activeSession.id;
        const priorValid = activeSession.messages
          .filter((m) => !m.error && m.content.trim().length > 0)
          .map((m) => ({role: m.role, content: m.content}));
        historyForApi = [...priorValid, {role: 'user', content: text}];

        setSessions((prev) =>
          prev.map((session) => {
            if (session.id !== targetSessionId) return session;
            const title =
              session.messages.length === 0 ? deriveSessionTitle(text) : session.title;
            return {
              ...session,
              title,
              updatedAt: now,
              messages: [...session.messages, userMessage, assistantMessage],
            };
          }),
        );
      }

      await streamResponse(targetSessionId, historyForApi, assistantMessage.id);
    },
    [activeSession, isStreaming, streamResponse],
  );

  const handleRetryLastTurn = useCallback(async () => {
    if (!activeSession || isStreaming) return;
    const lastIndex = activeSession.messages.length - 1;
    if (lastIndex < 0) return;

    const lastMessage = activeSession.messages[lastIndex];
    let keptMessages = activeSession.messages;

    if (lastMessage.role === 'assistant') {
      keptMessages = activeSession.messages.slice(0, -1);
    }

    const lastUserMessage = keptMessages[keptMessages.length - 1];
    if (!lastUserMessage || lastUserMessage.role !== 'user') return;

    const assistantMessage: ChatMessage = {
      id: createId(),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    const historyForApi = keptMessages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({role: m.role, content: m.content}));

    setSessions((prev) =>
      prev.map((session) => {
        if (session.id !== activeSession.id) return session;
        return {
          ...session,
          updatedAt: Date.now(),
          messages: [...keptMessages, assistantMessage],
        };
      }),
    );

    await streamResponse(activeSession.id, historyForApi, assistantMessage.id);
  }, [activeSession, isStreaming, streamResponse]);

  const handleNewChat = useCallback(() => {
    stopStreaming();
    setActiveSessionId(null);
    setDraft('');
  }, [stopStreaming]);

  const handleSelectSession = useCallback(
    (id: string) => {
      if (id === activeSessionId) return;
      stopStreaming();
      setActiveSessionId(id);
      stickToBottomRef.current = true;
    },
    [activeSessionId, stopStreaming],
  );

  const handleDeleteSession = useCallback(
    (id: string) => {
      if (id === activeSessionId) {
        stopStreaming();
      }
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (id === activeSessionId) {
          const latest = [...next].sort((a, b) => b.updatedAt - a.updatedAt)[0];
          setActiveSessionId(latest?.id ?? null);
        }
        return next;
      });
    },
    [activeSessionId, stopStreaming],
  );

  const handleClearAllSessions = useCallback(() => {
    stopStreaming();
    setSessions([]);
    setActiveSessionId(null);
  }, [stopStreaming]);

  const handleExportMarkdown = useCallback(() => {
    if (!activeSession || activeSession.messages.length === 0) return;
    const md = exportSessionAsMarkdown(activeSession);
    const blob = new Blob([md], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const slug =
      activeSession.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'conversation';
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [activeSession]);

  const lastAssistantId = useMemo(() => {
    if (!activeSession) return null;
    for (let i = activeSession.messages.length - 1; i >= 0; i--) {
      if (activeSession.messages[i].role === 'assistant') {
        return activeSession.messages[i].id;
      }
    }
    return null;
  }, [activeSession]);

  const hasMessages = Boolean(activeSession && activeSession.messages.length > 0);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        theme={theme}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSource={() => setSourceOpen(true)}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {/* Main workspace */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 sm:px-6 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {activeSession ? activeSession.title : 'New conversation'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMessages && (
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable conversation viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="thread-scroll flex-1 overflow-y-auto"
        >
          {!hasMessages ? (
            <WelcomeScreen onSelectStarter={sendMessage} />
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-7 px-4 py-8 sm:px-6">
              {activeSession?.messages.map((message, index) => {
                const isLast = index === activeSession.messages.length - 1;
                const isMsgStreaming = isStreaming && isLast && message.role === 'assistant';
                return (
                  <MessageItem
                    key={message.id}
                    message={message}
                    isStreaming={isMsgStreaming}
                    isLastAssistant={message.id === lastAssistantId}
                    onRetry={message.id === lastAssistantId ? handleRetryLastTurn : undefined}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Message composer */}
        <Composer
          value={draft}
          onChange={setDraft}
          onSubmit={() => sendMessage(draft)}
          onStop={stopStreaming}
          isStreaming={isStreaming}
          settings={settings}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </main>

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        sessionCount={sessions.length}
        onChange={setSettings}
        onClearAllSessions={handleClearAllSessions}
        onClose={() => setSettingsOpen(false)}
      />

      <PythonSourceModal open={sourceOpen} onClose={() => setSourceOpen(false)} />
    </div>
  );
}
