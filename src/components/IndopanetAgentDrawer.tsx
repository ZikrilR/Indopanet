import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';
import {
  AgentExecutionCallbacks,
  AgentWorkspaceSnapshotDeps,
} from '../services/agentTools';
import {
  type AgentMood,
  type AgentStatus,
  RawGeminiContent,
  runIndopanetAgentLoop,
} from '../services/agentClient';
import {
  getActiveFreeAiModelLabel,
} from '../ai/freeAiRouter';
import { getTranslations } from '../i18n/translations';
import { IndopanetMascot } from './IndopanetMascot';
import { pickRandomQuickPrompts } from '../data/agentQuickPrompts';

interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: string[];
  modelUsed?: string;
  isError?: boolean;
  feedback?: 'up' | 'down';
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
  const aiText = getTranslations(lang).aiAgent;
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>('idle');
  const [mascotMood, setMascotMood] = useState<AgentMood>('idle');
  const [moodNote, setMoodNote] = useState<string | null>(null);
  const [statusLabel, setStatusLabel] = useState('');
  const [lastError, setLastError] = useState<string | null>(null);
  const [activeModelLabel, setActiveModelLabel] = useState(() => getActiveFreeAiModelLabel());
  const [serverModelLabel, setServerModelLabel] = useState<string | null>(null);
  const [quickPrompts, setQuickPrompts] = useState<string[]>(() =>
    pickRandomQuickPrompts(lang, 4)
  );
  const conversationContentsRef = useRef<RawGeminiContent[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const msgSeqRef = useRef(0);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const nextMsgId = (prefix: string) => {
    msgSeqRef.current += 1;
    return `${prefix}_${Date.now()}_${msgSeqRef.current}`;
  };

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveModelLabel(getActiveFreeAiModelLabel());
    setQuickPrompts((prev) => pickRandomQuickPrompts(lang, 4, prev));
    let cancelled = false;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; model?: string } | null) => {
        if (cancelled) return;
        if (data?.configured && typeof data.model === 'string' && data.model.trim()) {
          setServerModelLabel(data.model.trim());
        } else {
          setServerModelLabel(null);
        }
      })
      .catch(() => {
        if (!cancelled) setServerModelLabel(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setAgentStatus('idle');
    setMascotMood('idle');
    setMoodNote(null);
    setStatusLabel('');
  };

  const handleSend = async (
    overrideText?: string,
    opts?: { preserveSadMoodBriefly?: boolean }
  ) => {
    const prompt = (overrideText ?? input).trim();
    if (!prompt || isLoading) return;

    if (!overrideText) setInput('');
    const userMsg: AgentChatMessage = {
      id: nextMsgId('u'),
      role: 'user',
      text: prompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setAgentStatus('loading');
    setLastError(null);
    if (opts?.preserveSadMoodBriefly) {
      setMascotMood('sad');
      setMoodNote(getTranslations(lang).mascot.sadDefault);
    } else {
      setMascotMood('thinking');
      setMoodNote(null);
    }
    setStatusLabel(aiText.statusProcessing);

    const ctrl = new AbortController();
    abortControllerRef.current = ctrl;

    try {
      const outcome = await runIndopanetAgentLoop({
        prompt,
        history: conversationContentsRef.current,
        lang,
        snapshotDeps,
        executionCallbacks,
        signal: ctrl.signal,
        onStatusChange: (label) => setStatusLabel(label),
        onAgentStatusChange: (status) => setAgentStatus(status),
        onMascotMoodChange: (mood) => {
          if (!opts?.preserveSadMoodBriefly || mood === 'sad' || mood === 'error') {
            setMascotMood(mood);
          }
        },
      });

      if (ctrl.signal.aborted) return;

      conversationContentsRef.current = outcome.nextHistory;
      setActiveModelLabel(
        outcome.providerUsed && outcome.providerUsed !== 'local'
          ? `${outcome.modelUsed} (${outcome.providerUsed})`
          : outcome.modelUsed
      );
      setAgentStatus(outcome.agentStatus);
      setMascotMood(outcome.mascotMood);
      if (outcome.isAlternativeRetry || outcome.mascotMood === 'sad') {
        setMoodNote(getTranslations(lang).mascot.sadDefault);
      } else {
        setMoodNote(null);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId('a'),
          role: 'assistant',
          text: outcome.replyText,
          actions: outcome.executedActions,
          modelUsed:
            outcome.temperatureUsed !== null
              ? `${outcome.modelUsed} · T=${outcome.temperatureUsed}`
              : outcome.modelUsed,
        },
      ]);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setAgentStatus('idle');
        setMascotMood('idle');
        setMoodNote(null);
        setLastError(null);
        setMessages((prev) => [
          ...prev,
          {
            id: nextMsgId('abort'),
            role: 'assistant',
            text: aiText.requestCanceled,
          },
        ]);
      } else {
        setAgentStatus('error');
        setMascotMood('sad');
        const msg = err instanceof Error ? err.message : String(err);
        setLastError(msg);
        setMoodNote(null);
        setMessages((prev) => [
          ...prev,
          {
            id: nextMsgId('err'),
            role: 'assistant',
            text: msg,
            isError: true,
          },
        ]);
      }
    } finally {
      if (abortControllerRef.current === ctrl) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
      setStatusLabel('');
    }
  };

  const handleFeedback = (msgId: string, rating: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((msg) => (msg.id === msgId ? { ...msg, feedback: rating } : msg))
    );
    if (rating === 'up') {
      setMascotMood('success');
      setMoodNote(aiText.feedbackSavedThanks);
      return;
    }
    // User is dissatisfied: animate sad mascot mood & immediately search for an alternative solution
    setMascotMood('sad');
    setMoodNote(getTranslations(lang).mascot.sadDefault);
    void handleSend(aiText.feedbackRetryingPrompt, { preserveSadMoodBriefly: true });
  };

  const handleClear = () => {
    conversationContentsRef.current = [];
    setMessages([]);
    setAgentStatus('idle');
    setMascotMood('idle');
    setMoodNote(null);
    setLastError(null);
  };

  const effectiveModelLabel =
    activeModelLabel === 'indopanet-local-core' && serverModelLabel
      ? serverModelLabel
      : activeModelLabel;
  const providerSummary =
    effectiveModelLabel === 'indopanet-local-core'
      ? aiText.localCoreBadge
      : `${aiText.activeProviderPrefix}: ${effectiveModelLabel}`;

  return (
    <aside
      data-testid="indopanet-agent-drawer"
      data-agent-status={agentStatus}
      aria-label={aiText.ariaLabel}
      className="ipn-drawer-right-enter fixed right-2 sm:right-3 bottom-8 top-[88px] xl:top-[52px] w-[calc(100vw-1rem)] sm:w-[410px] max-h-[calc(100dvh-7.5rem)] xl:max-h-[calc(100dvh-5.25rem)] z-[640] bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] indopanet-blueprint-grid flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <IndopanetLogo className="w-5 h-6 shrink-0" />
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {aiText.title}
            </h2>
          </div>
          <p
            data-testid="ai-active-provider-label"
            className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate"
          >
            {providerSummary} · {aiText.strictScopeLabel}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              title={aiText.clearChat}
              aria-label={aiText.clearChat}
              className="ipn-icon-btn p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={aiText.closeAgent}
            className="ipn-icon-btn p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 pb-6 space-y-3 text-xs">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-lg bg-[#F4F7FA] dark:bg-[#111929] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
              <p className="font-display font-semibold text-slate-900 dark:text-white mb-1">
                {aiText.welcomeTitle}
              </p>
              <p>{aiText.welcomeDesc}</p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {aiText.suggestedCommands}
              </div>
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void handleSend(qp)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111929] hover:border-[#0B6E8C] dark:hover:border-cyan-500/70 hover:bg-slate-50 dark:hover:bg-[#152035] text-slate-700 dark:text-slate-200 transition-colors"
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
                    ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 font-medium whitespace-pre-wrap'
                    : m.isError
                      ? 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 whitespace-pre-wrap'
                      : 'bg-[#F4F7FA] dark:bg-[#111929] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {m.isError && (
                  <div className="flex items-center gap-1.5 font-semibold mb-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{aiText.errorRequestFailed}</span>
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
                      <span>{aiText.executedTools}</span>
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

                {(m.modelUsed || (m.role === 'assistant' && !m.isError)) && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="text-[9.5px] font-mono text-slate-400 dark:text-slate-500 truncate">
                      {m.modelUsed || ''}
                    </span>
                    {m.role === 'assistant' && !m.isError && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid="ai-feedback-up"
                          onClick={() => handleFeedback(m.id, 'up')}
                          title={aiText.feedbackHelpful}
                          aria-label={aiText.feedbackHelpful}
                          className={`p-1 rounded transition-colors ${
                            m.feedback === 'up'
                              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50'
                              : 'text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          data-testid="ai-feedback-down"
                          disabled={isLoading}
                          onClick={() => handleFeedback(m.id, 'down')}
                          title={aiText.feedbackRetry}
                          aria-label={aiText.feedbackRetry}
                          className={`px-1.5 py-0.5 rounded inline-flex items-center gap-1 text-[10px] font-medium transition-colors disabled:opacity-40 ${
                            m.feedback === 'down'
                              ? 'text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/50'
                              : 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-cyan-400 shrink-0" />
              <span className="truncate">{statusLabel || aiText.statusProcessing}</span>
            </div>
            <button
              type="button"
              onClick={handleStop}
              aria-label={aiText.stopAria}
              className="ipn-icon-btn p-1 text-slate-500 hover:text-rose-600 rounded shrink-0"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Interactive Water-Drop Mascot with 50 Rotating Tips & Mood Animations */}
      <IndopanetMascot
        status={agentStatus}
        mood={mascotMood}
        lang={lang}
        statusLabel={statusLabel}
        lastError={lastError}
        moodNote={moodNote}
        onMascotClick={() => composerRef.current?.focus()}
      />

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 border-t border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] shrink-0"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={composerRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            aria-label={aiText.inputAria}
            placeholder={aiText.inputPlaceholder}
            className="flex-1 min-w-0 resize-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D131F] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B6E8C]/35 dark:focus:ring-cyan-500/35"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label={aiText.sendAria}
            className="ipn-btn min-h-[44px] min-w-[44px] sm:min-h-[40px] px-3 bg-[#0B6E8C] hover:bg-[#155E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 disabled:opacity-45 text-white dark:text-slate-950 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{aiText.sendLabel}</span>
          </button>
        </div>
      </form>
    </aside>
  );
};
