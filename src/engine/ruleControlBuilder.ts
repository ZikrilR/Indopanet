import { HydraulicNetwork } from './types';

export type ControlTriggerType = 'nodeBelow' | 'nodeAbove' | 'atTime' | 'atClocktime';
export type ControlActionType = 'OPEN' | 'CLOSED' | 'SETTING';

export interface SimpleControlDraft {
  linkId: string;
  action: ControlActionType;
  settingValue: string;
  trigger: ControlTriggerType;
  nodeId: string;
  threshold: string;
}

export type RuleLogicOp = 'AND' | 'OR';
export type RuleSubjectType = 'NODE' | 'TANK' | 'LINK' | 'SYSTEM';
export type RuleAttribute = 'LEVEL' | 'PRESSURE' | 'HEAD' | 'FLOW' | 'VELOCITY' | 'STATUS' | 'CLOCKTIME' | 'TIME';
export type RuleCompareOp = '<' | '<=' | '>' | '>=' | '=' | '<>' | 'IS';

export interface RulePremise {
  id: string;
  connector: RuleLogicOp;
  subjectType: RuleSubjectType;
  subjectId: string;
  attribute: RuleAttribute;
  operator: RuleCompareOp;
  value: string;
}

export interface RuleAction {
  linkType: 'PUMP' | 'VALVE' | 'PIPE' | 'LINK';
  linkId: string;
  field: 'STATUS' | 'SETTING';
  value: string;
}

export interface RuleControlDraft {
  name: string;
  priority: number;
  premises: RulePremise[];
  thenAction: RuleAction;
  includeElse: boolean;
  elseAction: RuleAction;
}

export interface ControlPresetTemplate {
  id: string;
  labelId: string;
  labelEn: string;
  draft: SimpleControlDraft;
}

export interface RulePresetTemplate {
  id: string;
  labelId: string;
  labelEn: string;
  draft: RuleControlDraft;
}

function sanitizeRuleName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '');
  return cleaned || 'AturanBaru';
}

function formatNumericOrRaw(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return trimmed;
}

/**
 * Compiles a visual Simple Control draft into OWA EPANET 2.2 [CONTROLS] syntax.
 */
export function buildSimpleControlText(draft: SimpleControlDraft): string {
  const linkId = draft.linkId.trim();
  if (!linkId) return '';

  const actionClause =
    draft.action === 'SETTING'
      ? formatNumericOrRaw(draft.settingValue, '1.0')
      : draft.action;

  if (draft.trigger === 'atTime') {
    const t = formatNumericOrRaw(draft.threshold, '6');
    return `LINK ${linkId} ${actionClause} AT TIME ${t}`;
  }
  if (draft.trigger === 'atClocktime') {
    const ct = formatNumericOrRaw(draft.threshold, '22:00');
    return `LINK ${linkId} ${actionClause} AT CLOCKTIME ${ct}`;
  }
  const nodeId = draft.nodeId.trim();
  if (!nodeId) return '';
  const dir = draft.trigger === 'nodeBelow' ? 'BELOW' : 'ABOVE';
  const val = formatNumericOrRaw(draft.threshold, '2.0');
  return `LINK ${linkId} ${actionClause} IF NODE ${nodeId} ${dir} ${val}`;
}

/**
 * Compiles a visual Rule-Based Control draft into OWA EPANET 2.2 [RULES] syntax.
 */
export function buildRuleControlText(draft: RuleControlDraft): string {
  const name = sanitizeRuleName(draft.name);
  if (draft.premises.length === 0 || !draft.thenAction.linkId.trim()) return '';

  const lines: string[] = [`RULE ${name}`];
  draft.premises.forEach((p, idx) => {
    const kw = idx === 0 ? 'IF' : p.connector;
    if (p.subjectType === 'SYSTEM') {
      lines.push(`${kw} SYSTEM ${p.attribute} ${p.operator} ${formatNumericOrRaw(p.value, '22:00')}`);
    } else {
      const target = p.subjectId.trim();
      if (!target) return;
      lines.push(`${kw} ${p.subjectType} ${target} ${p.attribute} ${p.operator} ${formatNumericOrRaw(p.value, '2.0')}`);
    }
  });

  if (lines.length < 2) return '';

  lines.push(
    `THEN ${draft.thenAction.linkType} ${draft.thenAction.linkId.trim()} ${draft.thenAction.field} IS ${formatNumericOrRaw(draft.thenAction.value, 'OPEN')}`
  );
  if (draft.includeElse && draft.elseAction.linkId.trim()) {
    lines.push(
      `ELSE ${draft.elseAction.linkType} ${draft.elseAction.linkId.trim()} ${draft.elseAction.field} IS ${formatNumericOrRaw(draft.elseAction.value, 'CLOSED')}`
    );
  }
  const prio = Math.max(0, Math.round(Number(draft.priority) || 0));
  if (prio > 0) {
    lines.push(`PRIORITY ${prio}`);
  }
  return lines.join('\n');
}

export function getControlTemplates(network: HydraulicNetwork): ControlPresetTemplate[] {
  const links = Object.values(network.links);
  const nodes = Object.values(network.nodes);
  const pump = links.find((l) => l.type === 'pump');
  const valve = links.find((l) => l.type === 'valve');
  const anyLink = pump ?? valve ?? links[0];
  const tank = nodes.find((n) => n.type === 'tank');
  const anyNode = tank ?? nodes.find((n) => n.type === 'junction') ?? nodes[0];

  const linkId = anyLink?.id ?? 'P-1';
  const nodeId = anyNode?.id ?? 'T-1';
  const lowLevel = tank ? String(Number((tank.minLevel + (tank.maxLevel - tank.minLevel) * 0.25).toFixed(1))) : '2.0';
  const highLevel = tank ? String(Number((tank.minLevel + (tank.maxLevel - tank.minLevel) * 0.9).toFixed(1))) : '4.5';

  return [
    {
      id: 'tank-low-open',
      labelId: 'Nyalakan saat tangki rendah',
      labelEn: 'Start when tank low',
      draft: {
        linkId,
        action: 'OPEN',
        settingValue: '1.0',
        trigger: 'nodeBelow',
        nodeId,
        threshold: lowLevel,
      },
    },
    {
      id: 'tank-high-close',
      labelId: 'Matikan saat tangki penuh',
      labelEn: 'Stop when tank high',
      draft: {
        linkId,
        action: 'CLOSED',
        settingValue: '1.0',
        trigger: 'nodeAbove',
        nodeId,
        threshold: highLevel,
      },
    },
    {
      id: 'night-close',
      labelId: 'Tutup jadwal malam (22:00)',
      labelEn: 'Night schedule close (22:00)',
      draft: {
        linkId: valve?.id ?? linkId,
        action: 'CLOSED',
        settingValue: '1.0',
        trigger: 'atClocktime',
        nodeId,
        threshold: '22:00',
      },
    },
  ];
}

export function getRuleTemplates(network: HydraulicNetwork): RulePresetTemplate[] {
  const links = Object.values(network.links);
  const nodes = Object.values(network.nodes);
  const pump = links.find((l) => l.type === 'pump');
  const valve = links.find((l) => l.type === 'valve');
  const tank = nodes.find((n) => n.type === 'tank');
  const junction = nodes.find((n) => n.type === 'junction');

  const pumpId = pump?.id ?? links[0]?.id ?? 'PMP-1';
  const valveId = valve?.id ?? links[0]?.id ?? 'PRV-1';
  const tankId = tank?.id ?? nodes[0]?.id ?? 'T-1';
  const jId = junction?.id ?? nodes[0]?.id ?? 'J-1';
  const lowLevel = tank ? String(Number((tank.minLevel + (tank.maxLevel - tank.minLevel) * 0.25).toFixed(1))) : '2.0';

  return [
    {
      id: 'pump-night-offpeak',
      labelId: 'Pompa hemat energi malam',
      labelEn: 'Off-peak pump fill rule',
      draft: {
        name: 'PompaMalam',
        priority: 2,
        premises: [
          {
            id: 'p1',
            connector: 'AND',
            subjectType: 'SYSTEM',
            subjectId: '',
            attribute: 'CLOCKTIME',
            operator: '>=',
            value: '22:00',
          },
          {
            id: 'p2',
            connector: 'AND',
            subjectType: tank ? 'TANK' : 'NODE',
            subjectId: tankId,
            attribute: tank ? 'LEVEL' : 'PRESSURE',
            operator: '<',
            value: lowLevel,
          },
        ],
        thenAction: {
          linkType: pump ? 'PUMP' : 'LINK',
          linkId: pumpId,
          field: 'STATUS',
          value: 'OPEN',
        },
        includeElse: true,
        elseAction: {
          linkType: pump ? 'PUMP' : 'LINK',
          linkId: pumpId,
          field: 'STATUS',
          value: 'CLOSED',
        },
      },
    },
    {
      id: 'prv-pressure-guard',
      labelId: 'Proteksi tekanan berlebih',
      labelEn: 'High-pressure valve guard',
      draft: {
        name: 'ProteksiTekanan',
        priority: 1,
        premises: [
          {
            id: 'p1',
            connector: 'AND',
            subjectType: 'NODE',
            subjectId: jId,
            attribute: 'PRESSURE',
            operator: '>',
            value: '45',
          },
        ],
        thenAction: {
          linkType: valve ? 'VALVE' : 'LINK',
          linkId: valveId,
          field: 'SETTING',
          value: '30',
        },
        includeElse: false,
        elseAction: {
          linkType: valve ? 'VALVE' : 'LINK',
          linkId: valveId,
          field: 'SETTING',
          value: '35',
        },
      },
    },
  ];
}
