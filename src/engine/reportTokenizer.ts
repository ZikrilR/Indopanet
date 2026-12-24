import type { HydraulicNetwork } from './types.ts';

export type ReportOperationalTab = 'controls' | 'rules' | 'curves' | 'patterns';

export type ReportToken =
  | { kind: 'text'; text: string }
  | {
      kind: 'asset';
      text: string;
      assetKind: 'node' | 'link' | 'customer';
      assetId: string;
    }
  | {
      kind: 'section';
      text: string;
      operationalTab: ReportOperationalTab;
    };

const SECTION_TAB_MAP: Record<string, ReportOperationalTab> = {
  '[controls]': 'controls',
  '[rules]': 'rules',
  '[curves]': 'curves',
  '[patterns]': 'patterns',
};

const ASSET_CONTEXT_PREFIX =
  /^(?:node|junction|reservoir|tank|link|pipe|pump|valve|prv|psv|pbv|fcv|tcv|gpv|customer|pelanggan|titik)$/i;

interface AssetLookupEntry {
  assetKind: 'node' | 'link' | 'customer';
  assetId: string;
}

export interface ReportAssetLookup {
  exact: Map<string, AssetLookupEntry>;
  lower: Map<string, AssetLookupEntry>;
}

export function buildReportAssetLookup(network: HydraulicNetwork): ReportAssetLookup {
  const exact = new Map<string, AssetLookupEntry>();
  const lower = new Map<string, AssetLookupEntry>();

  const register = (id: string, assetKind: 'node' | 'link' | 'customer') => {
    const trimmed = id.trim();
    if (!trimmed) return;
    const entry: AssetLookupEntry = { assetKind, assetId: id };
    if (!exact.has(trimmed)) exact.set(trimmed, entry);
    const low = trimmed.toLowerCase();
    if (!lower.has(low)) lower.set(low, entry);
  };

  for (const id of Object.keys(network.nodes)) register(id, 'node');
  for (const id of Object.keys(network.links)) register(id, 'link');
  for (const id of Object.keys(network.customerPoints ?? {})) register(id, 'customer');

  return { exact, lower };
}

function isNumericOnly(token: string): boolean {
  return /^\d+$/.test(token);
}

/**
 * Splits a single line of an EPANET .rpt report into plain text, clickable asset IDs
 * (Nodes, Links, Customer Points), and clickable EPANET operational section headers
 * ([CONTROLS], [RULES], [CURVES], [PATTERNS]).
 *
 * Purely numeric asset IDs (e.g. "1") only match when immediately preceded by an EPANET
 * element keyword (Node, Link, Pipe, Pump, Tank, Valve, etc.) so numbers in "Page 1",
 * "Error 201", or "below 2.0" never turn into false links.
 */
export function tokenizeReportLine(
  line: string,
  lookup: ReportAssetLookup
): ReportToken[] {
  if (!line) return [];

  const tokens: ReportToken[] = [];
  // Preserve whitespace and split around common surrounding punctuation while keeping
  // bracketed section names ([CONTROLS]) and hyphenated/underscored IDs (J-1, PMP_1) intact.
  const regex = /(\[[A-Za-z0-9_-]+\]|[A-Za-z0-9][A-Za-z0-9._-]*|\s+|[^\sA-Za-z0-9]+)/g;
  const parts = line.match(regex) ?? [line];

  let prevWord = '';

  const pushText = (text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === 'text') {
      last.text += text;
    } else {
      tokens.push({ kind: 'text', text });
    }
  };

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (/^\s+$/.test(part)) {
      pushText(part);
      continue;
    }

    // Check EPANET section headers like [CONTROLS], [RULES], [CURVES], [PATTERNS]
    const secTab = SECTION_TAB_MAP[part.toLowerCase()];
    if (secTab) {
      tokens.push({ kind: 'section', text: part, operationalTab: secTab });
      prevWord = part;
      continue;
    }

    // Separate trailing dot/punctuation that may have been captured inside [A-Za-z0-9._-]*
    // (e.g. "J-1." at end of sentence) unless the full string itself is an exact asset ID.
    let core = part;
    let trailing = '';
    if (!lookup.exact.has(part) && !lookup.lower.has(part.toLowerCase())) {
      const m = part.match(/^([A-Za-z0-9_-]+?)([.]+)$/);
      if (m) {
        core = m[1];
        trailing = m[2];
      }
    }

    const match = lookup.exact.get(core) ?? lookup.lower.get(core.toLowerCase());
    if (match) {
      // Avoid false matches on numbers in "Page 1", "Error 201", "Version 2.3.05", "below 2.0"
      const allowNumeric = ASSET_CONTEXT_PREFIX.test(prevWord);
      const nextPart = parts[i + 1] ?? '';
      const isDecimalOrClock = /^[.:]\d/.test(nextPart);
      if (!isDecimalOrClock && (!isNumericOnly(core) || allowNumeric)) {
        tokens.push({
          kind: 'asset',
          text: core,
          assetKind: match.assetKind,
          assetId: match.assetId,
        });
        if (trailing) pushText(trailing);
        prevWord = core;
        continue;
      }
    }

    pushText(part);
    if (/[A-Za-z0-9]/.test(part)) {
      prevWord = part;
    }
  }

  return tokens;
}

/**
 * Extracts all unique real asset IDs referenced inside a text snippet (such as an EPANET
 * error message or multi-line .rpt excerpt), preserving order of appearance.
 */
export function extractMatchedAssetIds(
  text: string,
  network: HydraulicNetwork
): string[] {
  const lookup = buildReportAssetLookup(network);
  const found: string[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    for (const tok of tokenizeReportLine(line, lookup)) {
      if (tok.kind === 'asset' && !seen.has(tok.assetId)) {
        seen.add(tok.assetId);
        found.push(tok.assetId);
      }
    }
  }
  return found;
}
