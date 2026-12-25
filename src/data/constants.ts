import type {ChatSettings, ModelId, StarterPrompt, ThinkingLevel} from '../types/chat';

export const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful, concise, and technically accurate AI assistant. ' +
  'Use clear formatting and provide concrete examples when appropriate.';

export const DEFAULT_SETTINGS: ChatSettings = {
  model: 'gemini-helium',
  thinkingLevel: 'medium',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

export const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'rag-concept',
    label: 'Explain an AI concept',
    message: 'Explain Retrieval-Augmented Generation (RAG) in 3 simple bullet points.',
  },
  {
    id: 'python-asyncio',
    label: 'Debug Python code',
    message: 'What is the difference between asyncio.gather and asyncio.create_task in Python?',
  },
  {
    id: 'system-design',
    label: 'System design',
    message: 'Outline a minimal architecture for a production chat API with rate limiting.',
  },
];

export interface ModelOption {
  id: ModelId;
  label: string;
  summary: string;
}

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    summary: 'Balanced speed and technical accuracy for everyday coding and Q&A.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    summary: 'Lowest-latency responses for quick lookups and lightweight drafts.',
  },
];

export interface ThinkingOption {
  id: ThinkingLevel;
  label: string;
}

export const THINKING_OPTIONS: ThinkingOption[] = [
  {id: 'minimal', label: 'Minimal'},
  {id: 'low', label: 'Low'},
  {id: 'medium', label: 'Medium'},
  {id: 'high', label: 'High'},
];

export const CHAINLIT_APP_PY = `import os
from typing import Dict, List

import chainlit as cl
from openai import AsyncOpenAI, OpenAIError

# Default configuration (override via environment variables)
BASE_URL = os.getenv("OPENAI_BASE_URL", "http://localhost:11434/v1")
API_KEY = os.getenv("OPENAI_API_KEY", "ollama")
MODEL_NAME = os.getenv("DEFAULT_MODEL", "llama3.2")
TEMPERATURE = float(os.getenv("TEMPERATURE", "0.7"))

SYSTEM_PROMPT = (
    "You are a helpful, concise, and technically accurate AI assistant. "
    "Use clear formatting and provide concrete examples when appropriate."
)

# Async OpenAI-compatible client
client = AsyncOpenAI(api_key=API_KEY, base_url=BASE_URL)


@cl.set_starters
async def set_starters() -> List[cl.Starter]:
    """Provide clickable starter prompts on the welcome screen."""
    return [
        cl.Starter(
            label="Explain an AI concept",
            message="Explain Retrieval-Augmented Generation (RAG) in 3 simple bullet points.",
        ),
        cl.Starter(
            label="Debug Python code",
            message="What is the difference between asyncio.gather and asyncio.create_task in Python?",
        ),
        cl.Starter(
            label="System design",
            message="Outline a minimal architecture for a production chat API with rate limiting.",
        ),
    ]


@cl.on_chat_start
async def on_chat_start() -> None:
    """Initialize an isolated conversation history for each user session."""
    cl.user_session.set(
        "message_history",
        [{"role": "system", "content": SYSTEM_PROMPT}],
    )


@cl.on_message
async def on_message(message: cl.Message) -> None:
    """Handle incoming messages and stream the LLM response token by token."""
    message_history: List[Dict[str, str]] = cl.user_session.get(
        "message_history",
        [{"role": "system", "content": SYSTEM_PROMPT}],
    )

    # Append user prompt to session history
    message_history.append({"role": "user", "content": message.content})

    # Prepare an empty message placeholder for streaming
    response_msg = cl.Message(content="")
    await response_msg.send()

    try:
        stream = await client.chat.completions.create(
            model=MODEL_NAME,
            messages=message_history,
            temperature=TEMPERATURE,
            stream=True,
        )

        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                await response_msg.stream_token(chunk.choices[0].delta.content)

        # Finalize the streamed message and save it to memory
        await response_msg.update()
        message_history.append(
            {"role": "assistant", "content": response_msg.content}
        )
        cl.user_session.set("message_history", message_history)

    except OpenAIError as exc:
        response_msg.content = f"**API Error:** {exc}"
        await response_msg.update()
    except Exception as exc:
        response_msg.content = f"**Unexpected Error:** {exc}"
        await response_msg.update()
`;
