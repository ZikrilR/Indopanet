import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  AgentExecutionCallbacks,
  AgentFunctionCall,
  AgentWorkspaceSnapshotDeps,
  buildWorkspaceContextSummary,
  executeIndopanetToolCall,
} from '../services/agentTools';

interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: string[];
  isError?: boolean;
}

interface RawGeminiPart {
  text?: string;
  functionCall?: AgentFunctionCall;
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
  thoughtSignature?: string;
}

interface RawGeminiContent {
  role: string;
  parts: RawGeminiPart[];
}

export interface IndopanetAgentDrawerProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  onClose: () => void;
  snapshotDeps: AgentWorkspaceSnapshotDeps;
  executionCallbacks: AgentExecutionCallbacks;
}

function renderInlineFormatted(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b_${key++}`} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c_${key++}`}
          className="px-1 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700/80 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const FormattedAgentText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={`sp_${idx}`} className="h-1" />;
        const hMatch = line.match(/^#{1,4}\s+(.+)$/);
        if (hMatch) {
          return (
            <div key={`h_${idx}`} className="font-bold text-slate-900 dark:text-slate-100 pt-1">
              {renderInlineFormatted(hMatch[1])}
            </div>
          );
        }
        const bMatch = line.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);
        if (bMatch) {
          return (
            <div key={`li_${idx}`} className="flex items-start gap-1.5 pl-1">
              <span className="text-sky-600 dark:text-cyan-400 font-bold leading-5">•</span>
              <span className="flex-1">{renderInlineFormatted(bMatch[1])}</span>
            </div>
          );
        }
        return <p key={`p_${idx}`}>{renderInlineFormatted(line)}</p>;
      })}
    </div>
  );
};

export const IndopanetAgentDrawer: React.FC<IndopanetAgentDrawerProps> = ({
  isOpen,
  lang,
  onClose,
  snapshotDeps,
  executionCallbacks,
}) => {
  const isEn = lang === 'en';
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState('');
  const conversationContentsRef = useRef<RawGeminiContent[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  if (!isOpen) return null;

  const quickPrompts = isEn
    ? [
        'Build a gravity network in Bandung (1 reservoir + 3 junctions) and run simulation',
        'Analyze current network pressure & velocity issues',
        'Compare pros and cons of Indopanet vs epanet-js',
        'Run Network Review and show pressure labels on map',
      ]
    : [
        'Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan',
        'Analisis masalah tekanan & kecepatan di jaringan saya saat ini',
        'Bandingkan kelebihan & kekurangan Indopanet dibanding epanet-js',
        'Jalankan Network Review dan tampilkan label tekanan di peta',
      ];

  const handleSend = async (overrideText?: string) => {
    const prompt = (overrideText ?? input).trim();
    if (!prompt || isLoading) return;

    if (!overrideText) setInput('');
    const userMsg: AgentChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setStatusLabel(isEn ? 'Thinking with Gemini...' : 'Memproses dengan Gemini...');

    const historySnapshot = [...conversationContentsRef.current];
    const nextContents: RawGeminiContent[] = [
      ...historySnapshot,
      { role: 'user', parts: [{ text: prompt }] },
    ];

    const executedActions: string[] = [];

    try {
      let loops = 0;
      let finalReplyText = '';

      while (loops < 6) {
        loops += 1;
        const workspaceContext = buildWorkspaceContextSummary(snapshotDeps);
        const resp = await fetch('/api/agent/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: nextContents,
            lang,
            workspaceContext,
          }),
        });

        const data = (await resp.json()) as {
          text?: string;
          functionCalls?: AgentFunctionCall[];
          assistantContent?: RawGeminiContent | null;
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const assistantContent = data.assistantContent;
        const calls = Array.isArray(data.functionCalls) ? data.functionCalls : [];

        if (assistantContent) {
          nextContents.push(assistantContent);
        }

        if (calls.length === 0) {
          finalReplyText = (data.text || '').trim();
          break;
        }

        const functionResponseParts: RawGeminiPart[] = [];
        for (const fc of calls) {
          setStatusLabel(
            isEn ? `Running: ${fc.name || 'action'}...` : `Menjalankan: ${fc.name || 'aksi'}...`
          );
          const { result, actionLabel } = await executeIndopanetToolCall(fc, executionCallbacks);
          executedActions.push(actionLabel);
          functionResponseParts.push({
            functionResponse: {
              ...(fc.id ? { id: fc.id } : {}),
              name: fc.name || 'unknown_tool',
              response: { result },
            },
          });
        }

        nextContents.push({
          role: 'user',
          parts: functionResponseParts,
        });
        setStatusLabel(isEn ? 'Summarizing results...' : 'Menyusun ringkasan hasil...');
      }

      conversationContentsRef.current = nextContents.slice(-24);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            finalReplyText ||
            (isEn
              ? 'Requested Indopanet actions completed.'
              : 'Aksi Indopanet yang diminta telah selesai dijalankan.'),
          actions: executedActions,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: msg,
          actions: executedActions,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
      setStatusLabel('');
    }
  };

  const handleClear = () => {
    conversationContentsRef.current = [];
    setMessages([]);
  };

  return (
    <aside
      aria-label={isEn ? 'Indopanet AI Agent (Web Only)' : 'Indopanet AI Agent (Khusus Web)'}
      className="fixed right-3 bottom-9 top-36 sm:top-22 w-[calc(100vw-24px)] sm:w-[410px] z-[640] bg-white/96 dark:bg-slate-900/96 backdrop-blur-md border border-sky-200/90 dark:border-sky-800/80 rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-sky-100 dark:border-sky-900/60 bg-sky-50/85 dark:bg-slate-950/85 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              Indopanet AI Agent
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {isEn
              ? 'Gemini Free API · Web Edition · EPANET 2.2 Scope'
              : 'API Gratis Gemini · Khusus Versi Web · Fokus EPANET 2.2'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              title={isEn ? 'Clear chat' : 'Bersihkan percakapan'}
              aria-label={isEn ? 'Clear chat' : 'Bersihkan percakapan'}
              className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-sky-100/60 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close AI Agent' : 'Tutup AI Agent'}
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-md hover:bg-sky-100/60 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-sky-50/75 dark:bg-slate-800/70 border border-sky-100 dark:border-slate-700 text-slate-700 dark:text-slate-300 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                {isEn
                  ? 'EPANET Hydraulic & Indopanet Assistant'
                  : 'Asisten Hidrolika EPANET & Indopanet'}
              </p>
              <p>
                {isEn
                  ? 'Ask me to build networks on the map, edit pipe/node properties, run EPANET 2.2 simulations, audit topology, configure Indonesian UTM/symbology, export files, or compare Indopanet vs epanet-js.'
                  : 'Perintahkan saya membuat jaringan di peta, mengubah atribut pipa/node, menjalankan simulasi EPANET 2.2, audit topologi, atur UTM/simbologi, ekspor berkas, atau analisis perbandingan Indopanet vs epanet-js.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isEn ? 'Suggested commands' : 'Contoh perintah cepat'}
              </div>
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void handleSend(qp)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-lg px-3 py-2 leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-sky-600 text-white whitespace-pre-wrap'
                    : m.isError
                      ? 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 whitespace-pre-wrap'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700'
                }`}
              >
                {m.isError && (
                  <div className="flex items-center gap-1.5 font-semibold mb-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Request failed' : 'Permintaan gagal'}</span>
                  </div>
                )}
                {m.role === 'assistant' && !m.isError ? (
                  <FormattedAgentText text={m.text} />
                ) : (
                  m.text
                )}

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                    <div className="flex items-center gap-1 font-semibold text-sky-700 dark:text-cyan-300">
                      <Wrench className="w-3 h-3 shrink-0" />
                      <span>{isEn ? 'Executed tools' : 'Aksi dijalankan'}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px]">
                      {m.actions.map((act, idx) => (
                        <span key={`${act}-${idx}`} className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{act}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 bg-sky-50/80 dark:bg-slate-800/70 border border-sky-100 dark:border-slate-700 rounded-lg px-3 py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-cyan-400 shrink-0" />
            <span>{statusLabel || (isEn ? 'Processing...' : 'Memproses...')}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 border-t border-sky-100 dark:border-sky-900/60 bg-sky-50/60 dark:bg-slate-950/60 shrink-0"
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            aria-label={isEn ? 'Ask Indopanet AI Agent' : 'Perintah untuk Indopanet AI Agent'}
            placeholder={
              isEn
                ? 'Command EPANET / Indopanet or compare with epanet-js...'
                : 'Perintahkan fitur Indopanet/EPANET atau tanya epanet-js...'
            }
            className="flex-1 resize-none rounded-lg border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label={isEn ? 'Send to AI Agent' : 'Kirim ke AI Agent'}
            className="h-9 px-3 bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEn ? 'Send' : 'Kirim'}</span>
          </button>
        </div>
      </form>
    </aside>
  );
};
