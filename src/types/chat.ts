export type MessageRole = 'user' | 'assistant';

export type ModelId = 'gemini-helium' | 'gemini-3.5-flash-lite';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export type ThemeMode = 'light' | 'dark';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  error?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface ChatSettings {
  model: ModelId;
  thinkingLevel: ThinkingLevel;
  systemPrompt: string;
}

export interface StarterPrompt {
  id: string;
  label: string;
  message: string;
}
