import {DEFAULT_SETTINGS} from '../data/constants';
import type {ChatSession, ChatSettings, ThemeMode} from '../types/chat';

const SESSIONS_KEY = 'threadline_sessions_v1';
const SETTINGS_KEY = 'threadline_settings_v1';
const THEME_KEY = 'threadline_theme_v1';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadSessions(): ChatSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is ChatSession =>
        s &&
        typeof s === 'object' &&
        typeof s.id === 'string' &&
        typeof s.title === 'string' &&
        Array.isArray(s.messages),
    );
  } catch {
    return [];
  }
}

export function saveSessions(sessions: ChatSession[]): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): ChatSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return {...DEFAULT_SETTINGS};
    const parsed = JSON.parse(raw) as Partial<ChatSettings>;
    const model =
      parsed.model === 'gemini-helium' || parsed.model === 'gemini-3.5-flash-lite'
        ? parsed.model
        : DEFAULT_SETTINGS.model;
    const thinkingLevel =
      parsed.thinkingLevel === 'minimal' ||
      parsed.thinkingLevel === 'low' ||
      parsed.thinkingLevel === 'medium' ||
      parsed.thinkingLevel === 'high'
        ? parsed.thinkingLevel
        : DEFAULT_SETTINGS.thinkingLevel;
    const systemPrompt =
      typeof parsed.systemPrompt === 'string' && parsed.systemPrompt.trim()
        ? parsed.systemPrompt
        : DEFAULT_SETTINGS.systemPrompt;
    return {model, thinkingLevel, systemPrompt};
  } catch {
    return {...DEFAULT_SETTINGS};
  }
}

export function saveSettings(settings: ChatSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors gracefully
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors gracefully
  }
}

export function deriveSessionTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New conversation';
  return cleaned.length > 48 ? `${cleaned.slice(0, 48).trimEnd()}...` : cleaned;
}

export function formatShortTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

export function formatRelativeDate(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const date = new Date(timestamp);
  return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
}

export function exportSessionAsMarkdown(session: ChatSession): string {
  const lines: string[] = [`# ${session.title}`, ''];
  for (const msg of session.messages) {
    const speaker = msg.role === 'user' ? 'User' : 'Assistant';
    lines.push(`## ${speaker}`);
    lines.push('');
    lines.push(msg.content);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}
