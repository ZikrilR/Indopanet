import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Download,
  Eye,
  FileText,
  Play,
  Terminal,
  Undo2,
  X,
} from 'lucide-react';
import { HydraulicNetwork } from '../engine/types';
import { ScriptAttachedFile, ScriptExecutionResult } from '../engine/reviewAndTools';
import { downloadTextFile } from '../services/localFileService';

export interface ScriptExecutionModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  scriptTitle?: string | null;
  scriptOutput: ScriptExecutionResult | null;
  network: HydraulicNetwork;
  onClose: () => void;
  onRerun: () => void;
  onMinimizeToPanel: () => void;
  onFocusAsset?: (kind: 'node' | 'link', id: string) => void;
  onZoomToSelection?: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function rowsToCsv(rows: Array<Record<string, string | number>>): string {
  if (rows.length === 0) return '';
  const keys = Object.keys(rows[0]);
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    keys.map(esc).join(','),
    ...rows.map((r) => keys.map((k) => esc(r[k])).join(',')),
  ].join('\n');
}

export const ScriptExecutionModal: React.FC<ScriptExecutionModalProps> = ({
  isOpen,
  lang,
  scriptTitle,
  scriptOutput,
  network,
  onClose,
  onRerun,
  onMinimizeToPanel,
  onFocusAsset,
  onZoomToSelection,
  onUndo,
  canUndo = false,
}) => {
  const isEn = lang === 'en';
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [copiedCsv, setCopiedCsv] = useState(false);
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPreviewFileId(null);
    setCopiedLogs(false);
    setCopiedCsv(false);
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const tableKeys = useMemo(() => {
    if (!scriptOutput?.tableRows || scriptOutput.tableRows.length === 0) return [];
    return Object.keys(scriptOutput.tableRows[0]);
  }, [scriptOutput]);

  if (!isOpen || !scriptOutput) return null;

  const hasError = Boolean(scriptOutput.error);
  const attachedFiles: ScriptAttachedFile[] = scriptOutput.attachedFiles ?? [];
  const tableRows = scriptOutput.tableRows ?? [];
  const selectionCount = scriptOutput.newSelection?.length ?? 0;

  const handleCopyLogs = async () => {
    try {
      await navigator.clipboard.writeText(scriptOutput.logs.join('\n'));
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyCsv = async () => {
    if (tableRows.length === 0) return;
    try {
      await navigator.clipboard.writeText(rowsToCsv(tableRows));
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="ipn-modal-backdrop-enter fixed inset-0 z-[1250] bg-slate-950/60 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Script Execution Output' : 'Hasil Eksekusi Skrip'}
        data-testid="script-execution-modal"
        onClick={(e) => e.stopPropagation()}
        className="ipn-modal-enter w-full max-w-3xl max-h-[90dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden text-xs"
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-950/80 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sky-700 dark:text-cyan-300 shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {scriptTitle || (isEn ? 'Script Execution Output' : 'Hasil Eksekusi Skrip')}
                </h3>
                <span
                  data-testid="script-modal-status"
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                    hasError
                      ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {hasError ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  <span>
                    {hasError
                      ? isEn
                        ? 'Failed'
                        : 'Gagal'
                      : isEn
                        ? `Executed (${scriptOutput.durationMs} ms)`
                        : `Selesai (${scriptOutput.durationMs} ms)`}
                  </span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Restricted client-side JS runner · Zero server upload'
                  : 'Eksekutor JS lokal terbatas · Berjalan 100% di peramban'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="script-modal-rerun"
              onClick={onRerun}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded"
            >
              <Play className="w-3 h-3 fill-current" />
              <span className="hidden sm:inline">{isEn ? 'Re-run' : 'Jalankan Ulang'}</span>
            </button>
            <button
              type="button"
              data-testid="script-modal-close"
              onClick={onClose}
              aria-label={isEn ? 'Close modal' : 'Tutup modal'}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {scriptOutput.error && (
            <div
              data-testid="script-modal-error"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-mono text-[11px] whitespace-pre-wrap"
            >
              Error: {scriptOutput.error}
            </div>
          )}

          {/* Action / State Summary Strip */}
          {(selectionCount > 0 || scriptOutput.modifiedNetwork) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50/80 dark:bg-sky-950/30 border border-slate-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200">
                {selectionCount > 0 && (
                  <span className="font-medium text-sky-800 dark:text-cyan-300">
                    {isEn
                      ? `${selectionCount} asset(s) selected on map`
                      : `${selectionCount} aset dipilih di peta`}
                  </span>
                )}
                {scriptOutput.modifiedNetwork && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                    {isEn ? 'Network model updated' : 'Model jaringan diperbarui'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {selectionCount > 0 && onZoomToSelection && (
                  <button
                    type="button"
                    onClick={() => {
                      onZoomToSelection();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 text-sky-700 dark:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-sky-950/50"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>{isEn ? 'Focus on Map' : 'Fokus di Peta'}</span>
                  </button>
                )}
                {scriptOutput.modifiedNetwork && onUndo && canUndo && (
                  <button
                    type="button"
                    onClick={() => {
                      onUndo();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>{isEn ? 'Undo Change' : 'Urungkan'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Attached Files (ui.attachFile) */}
          {attachedFiles.length > 0 && (
            <div data-testid="script-attached-files" className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isEn ? `Attached Files (${attachedFiles.length})` : `Berkas Lampiran (${attachedFiles.length})`}
                </h4>
              </div>
              <div className="space-y-1.5">
                {attachedFiles.map((file) => {
                  const isPreviewing = previewFileId === file.id;
                  return (
                    <div
                      key={file.id}
                      className="border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden"
                    >
                      <div className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {file.filename}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {formatByteSize(file.sizeBytes)} · {file.mimeType.split(';')[0]}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewFileId(isPreviewing ? null : file.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isPreviewing ? (isEn ? 'Hide' : 'Tutup') : (isEn ? 'Preview' : 'Pratinjau')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`script-download-file-${file.filename}`}
                            onClick={() => downloadTextFile(file.filename, file.content, file.mimeType)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-sky-600 hover:bg-sky-700 text-white"
                          >
                            <Download className="w-3 h-3" />
                            <span>{isEn ? 'Download' : 'Unduh'}</span>
                          </button>
                        </div>
                      </div>
                      {isPreviewing && (
                        <pre className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-cyan-200 font-mono text-[11px] max-h-44 overflow-auto whitespace-pre">
                          {file.content.slice(0, 8000)}
                          {file.content.length > 8000 ? '\n… (truncated in preview)' : ''}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Console Logs */}
          {scriptOutput.logs.length > 0 && (
            <div data-testid="script-modal-logs" className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isEn ? 'Console Logs' : 'Log Konsol'} ({scriptOutput.logs.length})
                </h4>
                <button
                  type="button"
                  onClick={handleCopyLogs}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copiedLogs ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLogs ? (isEn ? 'Copied' : 'Disalin') : (isEn ? 'Copy Logs' : 'Salin Log')}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-slate-950 text-cyan-200 font-mono text-[11px] overflow-x-auto max-h-44 overflow-y-auto whitespace-pre-wrap border border-sky-900/60">
                {scriptOutput.logs.join('\n')}
              </pre>
            </div>
          )}

          {/* Result Table */}
          {tableRows.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isEn ? 'Output Table' : 'Tabel Output'} ({tableRows.length})
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyCsv}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copiedCsv ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCsv ? (isEn ? 'Copied CSV' : 'CSV Disalin') : (isEn ? 'Copy CSV' : 'Salin CSV')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile('script_table.csv', rowsToCsv(tableRows), 'text/csv;charset=utf-8')
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60"
                  >
                    <Download className="w-3 h-3" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
              <div
                data-testid="script-modal-table"
                className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-auto max-h-64"
              >
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 sticky top-0 z-10">
                    <tr>
                      {tableKeys.map((k) => (
                        <th key={k} className="py-1.5 px-2.5 whitespace-nowrap border-b border-slate-200 dark:border-slate-700">
                          {k}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {tableRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-sky-950/25">
                        {tableKeys.map((k) => {
                          const val = String(row[k] ?? '');
                          const isNode = Boolean(network.nodes[val]);
                          const isLink = Boolean(network.links[val]);
                          const clickable = Boolean(onFocusAsset && (isNode || isLink));
                          return (
                            <td key={k} className="py-1.5 px-2.5 whitespace-nowrap text-slate-800 dark:text-slate-200">
                              {clickable ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFocusAsset?.(isNode ? 'node' : 'link', val);
                                    onClose();
                                  }}
                                  className="text-sky-700 dark:text-cyan-300 hover:underline font-semibold"
                                >
                                  {val}
                                </button>
                              ) : (
                                val
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!scriptOutput.error &&
            scriptOutput.logs.length === 0 &&
            tableRows.length === 0 &&
            attachedFiles.length === 0 && (
              <div className="p-4 text-center text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                {isEn
                  ? 'Script completed without console logs, table rows, or attached files.'
                  : 'Skrip selesai dijalankan tanpa output log, tabel, maupun berkas lampiran.'}
              </div>
            )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
            API: network.trace · selection.set · ui.attachFile · commit · table · log
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMinimizeToPanel}
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isEn ? 'View in Bottom Panel' : 'Lihat di Panel Bawah'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 text-[11px] font-semibold rounded bg-sky-600 hover:bg-sky-700 text-white"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
