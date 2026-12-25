import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful, concise, and technically accurate AI assistant. ' +
  'Use clear formatting and provide concrete examples when appropriate.';

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
const ALLOWED_THINKING_LEVELS = new Set(['minimal', 'low', 'medium', 'high']);

const MAX_MESSAGES = 60;
const MAX_MESSAGE_CHARS = 32000;
const MAX_SYSTEM_PROMPT_CHARS = 4000;

type ClientRole = 'user' | 'assistant';

interface ClientMessage {
  role: ClientRole;
  content: string;
}

interface ChatRequestBody {
  messages?: unknown;
  model?: unknown;
  systemPrompt?: unknown;
  thinkingLevel?: unknown;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

function formatApiError(err: unknown): {status: number; message: string} {
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as {status?: unknown}).status === 'number'
      ? (err as {status: number}).status
      : 500;

  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'An unexpected error occurred while contacting the model.';

  if (status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)) {
    return {
      status: status === 403 ? 403 : 400,
      message: 'API key was rejected. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Wait a moment and retry, or check your billing tier in Settings > Secrets.',
    };
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      message: 'The selected model is currently unavailable. Try switching models in Settings.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage.slice(0, 400),
  };
}

function sanitizeMessages(raw: unknown): ClientMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return null;
  }
  const cleaned: ClientMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as {role?: unknown}).role;
    const content = (item as {content?: unknown}).content;
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content !== 'string') return null;
    const trimmed = content.trim();
    if (!trimmed) continue;
    cleaned.push({
      role,
      content: trimmed.slice(0, MAX_MESSAGE_CHARS),
    });
  }
  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
    return null;
  }
  return cleaned;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '1mb'}));

  app.post('/api/chat', async (req, res) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const messages = sanitizeMessages(body.messages);
    if (!messages) {
      res.status(400).json({error: 'Invalid conversation history. Send a non-empty list of messages ending with a user turn.'});
      return;
    }

    const model =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : 'gemini-helium';

    const thinkingLevel =
      typeof body.thinkingLevel === 'string' && ALLOWED_THINKING_LEVELS.has(body.thinkingLevel)
        ? (body.thinkingLevel as 'minimal' | 'low' | 'medium' | 'high')
        : model === 'gemini-3.5-flash-lite'
          ? 'minimal'
          : 'medium';

    const systemPrompt =
      typeof body.systemPrompt === 'string' && body.systemPrompt.trim().length > 0
        ? body.systemPrompt.trim().slice(0, MAX_SYSTEM_PROMPT_CHARS)
        : DEFAULT_SYSTEM_PROMPT;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Open Settings > Secrets to set your API key.',
      });
      return;
    }

    // Set SSE headers before initiating the stream
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const input =
        messages.length === 1
          ? messages[0].content
          : messages.map((msg) => ({
              type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
              content: [{type: 'text' as const, text: msg.content}],
            }));

      const stream = await ai.interactions.create({
        model,
        input,
        system_instruction: systemPrompt,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        stream: true,
        store: false,
      });

      let fullText = '';
      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullText += event.delta.text;
          writeEvent({type: 'delta', text: event.delta.text});
        }
      }

      if (!clientClosed) {
        writeEvent({type: 'done', fullText});
        res.end();
      }
    } catch (err) {
      if (!clientClosed) {
        const formatted = formatApiError(err);
        writeEvent({type: 'error', status: formatted.status, message: formatted.message});
        res.end();
      }
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Threadline server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
