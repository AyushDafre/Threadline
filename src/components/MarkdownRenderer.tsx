import {Check, Copy} from 'lucide-react';
import {isValidElement, useState, type ReactNode} from 'react';
import ReactMarkdown, {type Components} from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({language, code}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2 dark:border-slate-800">
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="thread-scroll overflow-x-auto p-4">
        <pre className="m-0 font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (isValidElement<{children?: ReactNode}>(node) && node.props.children) {
    return extractText(node.props.children);
  }
  return '';
}

const markdownComponents: Components = {
  p({children}) {
    return <p className="mb-3.5 last:mb-0 leading-7 text-slate-800 dark:text-slate-200">{children}</p>;
  },
  h1({children}) {
    return (
      <h1 className="mt-6 mb-3 text-xl font-semibold tracking-tight text-slate-900 first:mt-0 dark:text-slate-100">
        {children}
      </h1>
    );
  },
  h2({children}) {
    return (
      <h2 className="mt-5 mb-2.5 text-lg font-semibold tracking-tight text-slate-900 first:mt-0 dark:text-slate-100">
        {children}
      </h2>
    );
  },
  h3({children}) {
    return (
      <h3 className="mt-4 mb-2 text-base font-semibold text-slate-900 first:mt-0 dark:text-slate-100">
        {children}
      </h3>
    );
  },
  ul({children}) {
    return <ul className="mb-4 ml-5 list-disc space-y-1.5 text-slate-800 last:mb-0 dark:text-slate-200">{children}</ul>;
  },
  ol({children}) {
    return <ol className="mb-4 ml-5 list-decimal space-y-1.5 text-slate-800 last:mb-0 dark:text-slate-200">{children}</ol>;
  },
  li({children}) {
    return <li className="leading-7 pl-1">{children}</li>;
  },
  strong({children}) {
    return <strong className="font-semibold text-slate-900 dark:text-slate-50">{children}</strong>;
  },
  a({href, children}) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-blue-600 underline decoration-blue-600/30 underline-offset-2 transition-colors hover:text-blue-700 hover:decoration-blue-700 dark:text-blue-400 dark:decoration-blue-400/40 dark:hover:text-blue-300"
      >
        {children}
      </a>
    );
  },
  blockquote({children}) {
    return (
      <blockquote className="my-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
        {children}
      </blockquote>
    );
  },
  hr() {
    return <hr className="my-6 border-slate-200 dark:border-slate-800" />;
  },
  table({children}) {
    return (
      <div className="my-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full border-collapse text-left text-sm">{children}</table>
      </div>
    );
  },
  thead({children}) {
    return <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">{children}</thead>;
  },
  th({children}) {
    return <th className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">{children}</th>;
  },
  td({children}) {
    return <td className="border-t border-slate-200 px-3.5 py-2.5 text-slate-700 dark:border-slate-800 dark:text-slate-300">{children}</td>;
  },
  pre({children}) {
    const childArray = Array.isArray(children) ? children : [children];
    const codeElement = childArray[0];
    let language = '';
    let code = '';

    if (isValidElement<{className?: string; children?: ReactNode}>(codeElement)) {
      const match = /language-([\w-]+)/.exec(codeElement.props.className || '');
      language = match ? match[1] : '';
      code = extractText(codeElement.props.children).replace(/\n$/, '');
    } else {
      code = extractText(children).replace(/\n$/, '');
    }

    return <CodeBlock language={language} code={code} />;
  },
  code({className, children}) {
    const isBlock = Boolean(className?.includes('language-'));
    if (isBlock) {
      return <code className={className}>{children}</code>;
    }
    return (
      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.875em] text-slate-900 dark:bg-slate-800 dark:text-slate-100">
        {children}
      </code>
    );
  },
};

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

export function MarkdownRenderer({content, isStreaming}: MarkdownRendererProps) {
  if (!content && isStreaming) {
    return (
      <div className="flex items-center gap-2 py-1 text-sm text-slate-500 dark:text-slate-400">
        <span>Thinking</span>
        <span className="streaming-caret" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="text-[15px] leading-7 break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
      {isStreaming && (
        <span className="streaming-caret text-slate-900 dark:text-slate-100" aria-hidden="true" />
      )}
    </div>
  );
}
