import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { HydraulicNetwork } from '../engine/types';
import {
  ControlActionType,
  ControlTriggerType,
  RuleAttribute,
  RuleCompareOp,
  RuleControlDraft,
  RuleLogicOp,
  RuleSubjectType,
  SimpleControlDraft,
  buildRuleControlText,
  buildSimpleControlText,
  getControlTemplates,
  getRuleTemplates,
} from '../engine/ruleControlBuilder';

export const VisualSimpleControlBuilder: React.FC<{
  network: HydraulicNetwork;
  lang: 'id' | 'en';
  onAddControl: (epanetText: string) => void;
}> = ({ network, lang, onAddControl }) => {
  const isEn = lang === 'en';
  const linkIds = useMemo(() => Object.keys(network.links), [network.links]);
  const nodeIds = useMemo(() => Object.keys(network.nodes), [network.nodes]);
  const templates = useMemo(() => getControlTemplates(network), [network]);

  const [draft, setDraft] = useState<SimpleControlDraft>(() => ({
    linkId: templates[0]?.draft.linkId ?? linkIds[0] ?? '',
    action: 'OPEN',
    settingValue: '1.0',
    trigger: 'nodeBelow',
    nodeId: templates[0]?.draft.nodeId ?? nodeIds[0] ?? '',
    threshold: templates[0]?.draft.threshold ?? '2.0',
  }));

  const previewText = useMemo(() => buildSimpleControlText(draft), [draft]);

  return (
    <div
      data-testid="visual-control-builder"
      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2.5 text-[11px]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mr-1">
          {isEn ? 'Presets:' : 'Template:'}
        </span>
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setDraft(tpl.draft)}
            className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 text-slate-700 dark:text-slate-200 text-[10.5px] cursor-pointer"
          >
            {isEn ? tpl.labelEn : tpl.labelId}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] text-slate-500">{isEn ? 'Link (Pipe/Pump/Valve)' : 'Aset Link'}</span>
          <select
            data-testid="ctrl-link-select"
            value={draft.linkId}
            onChange={(e) => setDraft({ ...draft, linkId: e.target.value })}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          >
            {linkIds.map((id) => (
              <option key={id} value={id}>
                {id} ({network.links[id]?.type})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] text-slate-500">{isEn ? 'Action' : 'Aksi'}</span>
          <select
            value={draft.action}
            onChange={(e) => setDraft({ ...draft, action: e.target.value as ControlActionType })}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="OPEN">OPEN</option>
            <option value="CLOSED">CLOSED</option>
            <option value="SETTING">{isEn ? 'Setting' : 'Nilai Setting'}</option>
          </select>
        </label>

        {draft.action === 'SETTING' && (
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-slate-500">{isEn ? 'Value' : 'Nilai'}</span>
            <input
              type="text"
              value={draft.settingValue}
              onChange={(e) => setDraft({ ...draft, settingValue: e.target.value })}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </label>
        )}

        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] text-slate-500">{isEn ? 'Trigger' : 'Pemicu'}</span>
          <select
            value={draft.trigger}
            onChange={(e) => {
              const trig = e.target.value as ControlTriggerType;
              setDraft({
                ...draft,
                trigger: trig,
                threshold: trig === 'atClocktime' ? '22:00' : trig === 'atTime' ? '6' : '2.0',
              });
            }}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="nodeBelow">{isEn ? 'If Node Below' : 'Jika Node <'}</option>
            <option value="nodeAbove">{isEn ? 'If Node Above' : 'Jika Node >'}</option>
            <option value="atTime">{isEn ? 'At Sim Hour' : 'Pada Jam Sim'}</option>
            <option value="atClocktime">{isEn ? 'At Clocktime' : 'Pada Jam Harian'}</option>
          </select>
        </label>

        {(draft.trigger === 'nodeBelow' || draft.trigger === 'nodeAbove') && (
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] text-slate-500">{isEn ? 'Node / Tank' : 'Node / Tangki'}</span>
            <select
              value={draft.nodeId}
              onChange={(e) => setDraft({ ...draft, nodeId: e.target.value })}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              {nodeIds.map((id) => (
                <option key={id} value={id}>
                  {id} ({network.nodes[id]?.type})
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex flex-col gap-0.5">
          <span className="text-[10px] text-slate-500">
            {draft.trigger === 'atClocktime'
              ? isEn ? 'Clock (HH:MM)' : 'Jam (JJ:MM)'
              : isEn ? 'Threshold' : 'Batas Nilai'}
          </span>
          <input
            type="text"
            value={draft.threshold}
            onChange={(e) => setDraft({ ...draft, threshold: e.target.value })}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
        <code
          data-testid="ctrl-preview-syntax"
          className="text-[10.5px] font-mono text-sky-700 dark:text-cyan-300 truncate max-w-full"
        >
          {previewText || '—'}
        </code>
        <button
          type="button"
          data-testid="ctrl-builder-add-btn"
          disabled={!previewText}
          onClick={() => previewText && onAddControl(previewText)}
          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold rounded inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isEn ? 'Add Control' : 'Tambah Kontrol'}</span>
        </button>
      </div>
    </div>
  );
};

export const VisualRuleBuilder: React.FC<{
  network: HydraulicNetwork;
  lang: 'id' | 'en';
  onAddRule: (epanetBlock: string) => void;
}> = ({ network, lang, onAddRule }) => {
  const isEn = lang === 'en';
  const linkIds = useMemo(() => Object.keys(network.links), [network.links]);
  const nodeIds = useMemo(() => Object.keys(network.nodes), [network.nodes]);
  const templates = useMemo(() => getRuleTemplates(network), [network]);

  const [draft, setDraft] = useState<RuleControlDraft>(() => templates[0].draft);
  const previewText = useMemo(() => buildRuleControlText(draft), [draft]);

  const addPremise = () => {
    setDraft((prev) => ({
      ...prev,
      premises: [
        ...prev.premises,
        {
          id: `p_${Date.now()}`,
          connector: 'AND',
          subjectType: 'NODE',
          subjectId: nodeIds[0] ?? '',
          attribute: 'PRESSURE',
          operator: '<',
          value: '15',
        },
      ],
    }));
  };

  return (
    <div
      data-testid="visual-rule-builder"
      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2.5 text-[11px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Presets:' : 'Template:'}
          </span>
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setDraft(tpl.draft)}
              className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 text-slate-700 dark:text-slate-200 text-[10.5px] cursor-pointer"
            >
              {isEn ? tpl.labelEn : tpl.labelId}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label={isEn ? 'Rule name' : 'Nama Rule'}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="PompaMalam"
            className="w-36 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          />
          <label className="flex items-center gap-1 text-[10px] text-slate-500">
            <span>PRIORITY</span>
            <input
              type="number"
              min={0}
              max={99}
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: Math.max(0, Number(e.target.value) || 0) })}
              className="w-12 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>
      </div>

      {/* Premises */}
      <div className="space-y-1.5">
        {draft.premises.map((p, idx) => (
          <div key={p.id} className="flex flex-wrap items-center gap-1.5">
            {idx === 0 ? (
              <span className="w-12 text-center font-mono font-semibold text-sky-700 dark:text-cyan-300">
                IF
              </span>
            ) : (
              <select
                value={p.connector}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    premises: draft.premises.map((x) =>
                      x.id === p.id ? { ...x, connector: e.target.value as RuleLogicOp } : x
                    ),
                  })
                }
                className="w-14 px-1 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[10.5px]"
              >
                <option value="AND">AND</option>
                <option value="OR">OR</option>
              </select>
            )}

            <select
              value={p.subjectType}
              onChange={(e) => {
                const st = e.target.value as RuleSubjectType;
                setDraft({
                  ...draft,
                  premises: draft.premises.map((x) =>
                    x.id === p.id
                      ? {
                          ...x,
                          subjectType: st,
                          subjectId: st === 'SYSTEM' ? '' : st === 'LINK' ? linkIds[0] ?? '' : nodeIds[0] ?? '',
                          attribute:
                            st === 'SYSTEM' ? 'CLOCKTIME' : st === 'TANK' ? 'LEVEL' : st === 'LINK' ? 'FLOW' : 'PRESSURE',
                        }
                      : x
                  ),
                });
              }}
              className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              <option value="NODE">NODE</option>
              <option value="TANK">TANK</option>
              <option value="LINK">LINK</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>

            {p.subjectType !== 'SYSTEM' && (
              <select
                value={p.subjectId}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    premises: draft.premises.map((x) =>
                      x.id === p.id ? { ...x, subjectId: e.target.value } : x
                    ),
                  })
                }
                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              >
                {(p.subjectType === 'LINK' ? linkIds : nodeIds).map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            )}

            <select
              value={p.attribute}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  premises: draft.premises.map((x) =>
                    x.id === p.id ? { ...x, attribute: e.target.value as RuleAttribute } : x
                  ),
                })
              }
              className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              {p.subjectType === 'SYSTEM' ? (
                <>
                  <option value="CLOCKTIME">CLOCKTIME</option>
                  <option value="TIME">TIME</option>
                </>
              ) : p.subjectType === 'LINK' ? (
                <>
                  <option value="FLOW">FLOW</option>
                  <option value="VELOCITY">VELOCITY</option>
                  <option value="STATUS">STATUS</option>
                </>
              ) : (
                <>
                  <option value="LEVEL">LEVEL</option>
                  <option value="PRESSURE">PRESSURE</option>
                  <option value="HEAD">HEAD</option>
                </>
              )}
            </select>

            <select
              value={p.operator}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  premises: draft.premises.map((x) =>
                    x.id === p.id ? { ...x, operator: e.target.value as RuleCompareOp } : x
                  ),
                })
              }
              className="w-14 px-1 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              {['<', '<=', '>', '>=', '=', '<>', 'IS'].map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={p.value}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  premises: draft.premises.map((x) =>
                    x.id === p.id ? { ...x, value: e.target.value } : x
                  ),
                })
              }
              className="w-20 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />

            {draft.premises.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setDraft({ ...draft, premises: draft.premises.filter((x) => x.id !== p.id) })
                }
                className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addPremise}
          className="text-[10.5px] text-sky-700 dark:text-cyan-300 hover:underline font-medium cursor-pointer"
        >
          + {isEn ? 'Add condition' : 'Tambah kondisi'}
        </button>
      </div>

      {/* THEN / ELSE Actions */}
      <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-12 text-center font-mono font-semibold text-emerald-700 dark:text-emerald-300">
            THEN
          </span>
          <select
            value={draft.thenAction.linkType}
            onChange={(e) =>
              setDraft({
                ...draft,
                thenAction: {
                  ...draft.thenAction,
                  linkType: e.target.value as 'PUMP' | 'VALVE' | 'PIPE' | 'LINK',
                },
              })
            }
            className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          >
            <option value="PUMP">PUMP</option>
            <option value="VALVE">VALVE</option>
            <option value="PIPE">PIPE</option>
            <option value="LINK">LINK</option>
          </select>
          <select
            value={draft.thenAction.linkId}
            onChange={(e) =>
              setDraft({ ...draft, thenAction: { ...draft.thenAction, linkId: e.target.value } })
            }
            className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          >
            {linkIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
          <select
            value={draft.thenAction.field}
            onChange={(e) =>
              setDraft({
                ...draft,
                thenAction: {
                  ...draft.thenAction,
                  field: e.target.value as 'STATUS' | 'SETTING',
                  value: e.target.value === 'STATUS' ? 'OPEN' : '30',
                },
              })
            }
            className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          >
            <option value="STATUS">STATUS</option>
            <option value="SETTING">SETTING</option>
          </select>
          <span className="font-mono text-slate-500">IS</span>
          {draft.thenAction.field === 'STATUS' ? (
            <select
              value={draft.thenAction.value}
              onChange={(e) =>
                setDraft({ ...draft, thenAction: { ...draft.thenAction, value: e.target.value } })
              }
              className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              <option value="OPEN">OPEN</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          ) : (
            <input
              type="text"
              value={draft.thenAction.value}
              onChange={(e) =>
                setDraft({ ...draft, thenAction: { ...draft.thenAction, value: e.target.value } })
              }
              className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          )}
        </div>

        <label className="inline-flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.includeElse}
            onChange={(e) => setDraft({ ...draft, includeElse: e.target.checked })}
            className="accent-sky-600"
          />
          <span>{isEn ? 'Include ELSE action' : 'Sertakan aksi ELSE'}</span>
        </label>

        {draft.includeElse && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-12 text-center font-mono font-semibold text-amber-700 dark:text-amber-300">
              ELSE
            </span>
            <select
              value={draft.elseAction.linkId}
              onChange={(e) =>
                setDraft({ ...draft, elseAction: { ...draft.elseAction, linkId: e.target.value } })
              }
              className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              {linkIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
            <select
              value={draft.elseAction.field}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  elseAction: {
                    ...draft.elseAction,
                    field: e.target.value as 'STATUS' | 'SETTING',
                    value: e.target.value === 'STATUS' ? 'CLOSED' : '35',
                  },
                })
              }
              className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            >
              <option value="STATUS">STATUS</option>
              <option value="SETTING">SETTING</option>
            </select>
            <span className="font-mono text-slate-500">IS</span>
            {draft.elseAction.field === 'STATUS' ? (
              <select
                value={draft.elseAction.value}
                onChange={(e) =>
                  setDraft({ ...draft, elseAction: { ...draft.elseAction, value: e.target.value } })
                }
                className="px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              >
                <option value="CLOSED">CLOSED</option>
                <option value="OPEN">OPEN</option>
              </select>
            ) : (
              <input
                type="text"
                value={draft.elseAction.value}
                onChange={(e) =>
                  setDraft({ ...draft, elseAction: { ...draft.elseAction, value: e.target.value } })
                }
                className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            )}
          </div>
        )}
      </div>

      {/* Syntax Preview + Submit */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
        <pre
          data-testid="rule-preview-syntax"
          className="text-[10px] font-mono text-sky-700 dark:text-cyan-300 whitespace-pre-wrap bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 flex-1 min-w-0"
        >
          {previewText || '—'}
        </pre>
        <button
          type="button"
          data-testid="rule-builder-add-btn"
          disabled={!previewText}
          onClick={() => previewText && onAddRule(previewText)}
          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold rounded inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isEn ? 'Add Rule' : 'Tambah Rule'}</span>
        </button>
      </div>
    </div>
  );
};
