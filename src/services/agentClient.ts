import type {
  AgentExecutionCallbacks,
  AgentFunctionCall,
  AgentWorkspaceSnapshotDeps,
} from './agentTools';
import { buildWorkspaceContextSummary, executeIndopanetToolCall } from './agentTools';
import {
  type AgentMood,
  type AgentStatus,
  type FreeAiSlotConfig,
  getActiveFreeAiModelLabel,
  routeFreeAiChat,
  type RouterContentMessage,
} from '../ai/freeAiRouter';

export type { AgentMood, AgentStatus, FreeAiSlotConfig };

export interface RawGeminiPart {
  text?: string;
  functionCall?: AgentFunctionCall;
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
  thoughtSignature?: string;
}

export interface RawGeminiContent {
  role: string;
  parts: RawGeminiPart[];
}

export interface AgentTurnResponse {
  text: string;
  functionCalls: AgentFunctionCall[];
  assistantContent: RawGeminiContent | null;
  model?: string;
  provider?: string;
  temperature?: number | null;
  attemptedModels?: string[];
  error?: string;
  code?: string;
}

export interface RunAgentLoopParams {
  prompt: string;
  history: RawGeminiContent[];
  lang: 'id' | 'en';
  snapshotDeps: AgentWorkspaceSnapshotDeps;
  executionCallbacks: AgentExecutionCallbacks;
  onStatusChange?: (label: string) => void;
  onAgentStatusChange?: (status: AgentStatus) => void;
  onMascotMoodChange?: (mood: AgentMood) => void;
  slotConfig?: FreeAiSlotConfig;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  maxTurns?: number;
}

export interface RunAgentLoopResult {
  replyText: string;
  executedActions: string[];
  nextHistory: RawGeminiContent[];
  modelUsed: string;
  providerUsed: string;
  temperatureUsed: number | null;
  attemptedModels: string[];
  agentStatus: AgentStatus;
  mascotMood: AgentMood;
  isAlternativeRetry?: boolean;
}

export async function runIndopanetAgentLoop(
  params: RunAgentLoopParams
): Promise<RunAgentLoopResult> {
  const isEn = params.lang === 'en';
  const maxTurns = params.maxTurns ?? 6;
  const fetchFn = params.fetchImpl;

  params.onAgentStatusChange?.('loading');
  params.onMascotMoodChange?.('thinking');

  const nextContents: RawGeminiContent[] = [
    ...params.history,
    { role: 'user', parts: [{ text: params.prompt }] },
  ];

  const executedActions: string[] = [];
  const allAttemptedModels: string[] = [];
  let finalReplyText = '';
  let modelUsed = getActiveFreeAiModelLabel(params.slotConfig);
  let providerUsed = 'local';
  let temperatureUsed: number | null = null;
  let lastMood: AgentMood = 'success';
  let isAlternativeRetry = false;
  let loops = 0;

  // Synchronous shadow state prevents React batched-state lag between chained tool calls
  let workingNetwork = params.executionCallbacks.getNetwork();
  let workingSimResult = params.executionCallbacks.getSimResult();
  let workingViewport = params.executionCallbacks.getViewportCenter();

  const syncedCallbacks: AgentExecutionCallbacks = {
    ...params.executionCallbacks,
    getNetwork: () => workingNetwork,
    setNetworkState: (updater) => {
      workingNetwork = updater(workingNetwork);
      params.executionCallbacks.setNetworkState(updater);
    },
    getSimResult: () => workingSimResult,
    setSimResultState: (res) => {
      workingSimResult = res;
      params.executionCallbacks.setSimResultState(res);
    },
    getViewportCenter: () => workingViewport,
    flyTo: (lat, lng, zoom) => {
      workingViewport = { lat, lng, zoom };
      params.executionCallbacks.flyTo(lat, lng, zoom);
    },
  };

  try {
    while (loops < maxTurns) {
      loops += 1;
      const liveSnapshotDeps: AgentWorkspaceSnapshotDeps = {
        ...params.snapshotDeps,
        network: workingNetwork,
        simResult: workingSimResult,
        viewportCenter: workingViewport,
      };
      const workspaceContext = buildWorkspaceContextSummary(liveSnapshotDeps);
      const data = await routeFreeAiChat({
        contents: nextContents as RouterContentMessage[],
        lang: params.lang,
        workspaceContext,
        signal: params.signal,
        fetchImpl: fetchFn,
        slotConfig: params.slotConfig,
      });

      if (data.model) modelUsed = data.model;
      if (data.provider) providerUsed = data.provider;
      if (typeof data.temperature !== 'undefined') temperatureUsed = data.temperature;
      if (data.mascotMood) lastMood = data.mascotMood;
      if (data.isAlternativeRetry) isAlternativeRetry = true;
      for (const m of data.attemptedModels) {
        if (!allAttemptedModels.includes(m)) {
          allAttemptedModels.push(m);
        }
      }

      if (data.assistantContent) {
        nextContents.push(data.assistantContent as RawGeminiContent);
      }

      const calls = Array.isArray(data.functionCalls) ? data.functionCalls : [];
      if (calls.length === 0) {
        finalReplyText = (data.text || '').trim();
        break;
      }

      const functionResponseParts: RawGeminiPart[] = [];
      for (const fc of calls) {
        params.onStatusChange?.(
          isEn ? `Running: ${fc.name || 'action'}...` : `Menjalankan: ${fc.name || 'aksi'}...`
        );
        const { result, actionLabel } = await executeIndopanetToolCall(
          fc as AgentFunctionCall,
          syncedCallbacks
        );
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
      params.onStatusChange?.(
        isEn ? 'Summarizing results...' : 'Menyusun ringkasan hasil...'
      );
    }

    params.onAgentStatusChange?.('success');
    params.onMascotMoodChange?.(lastMood);

    return {
      replyText:
        finalReplyText ||
        (isEn
          ? 'Requested Indopanet actions completed.'
          : 'Aksi Indopanet yang diminta telah selesai dijalankan.'),
      executedActions,
      nextHistory: nextContents.slice(-24),
      modelUsed,
      providerUsed,
      temperatureUsed,
      attemptedModels: allAttemptedModels,
      agentStatus: 'success',
      mascotMood: lastMood,
      isAlternativeRetry,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      params.onAgentStatusChange?.('idle');
      params.onMascotMoodChange?.('idle');
    } else {
      params.onAgentStatusChange?.('error');
      params.onMascotMoodChange?.('sad');
    }
    throw err;
  }
}
