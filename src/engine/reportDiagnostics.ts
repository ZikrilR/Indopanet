import type { HydraulicNetwork, SimulationDiagnosticItem } from './types.ts';
import { getTranslations, type Language } from '../i18n/translations.ts';
import { extractMatchedAssetIds } from './reportTokenizer.ts';

/**
 * Parses official EPANET 2.2 .rpt report text & simulation negative pressures into
 * localized (ID / EN) structured diagnostics with affected Asset IDs and concrete fix suggestions.
 */
export function analyzeEpanetReport(
  reportText: string,
  negativePressureNodes: string[],
  network: HydraulicNetwork,
  lang: Language = 'id'
): { diagnostics: SimulationDiagnosticItem[]; warnings: string[]; hasErrors: boolean } {
  const t = getTranslations(lang).simulation.errors;
  const diagnostics: SimulationDiagnosticItem[] = [];
  const warnings: string[] = [];
  const seenKeys = new Set<string>();
  let hasErrors = false;

  const lines = reportText.split(/\r?\n/);

  const pushUnique = (item: SimulationDiagnosticItem) => {
    const key = `${item.code}:${item.assetIds.join(',')}:${item.rawLine ?? ''}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    diagnostics.push(item);
    warnings.push(`${item.title}: ${item.message}`);
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) continue;

    // Detect EPANET Input / Runtime Errors (anchored so project titles or notices never false-trigger)
    const errMatch = line.match(/^(?:Input\s+)?Error\s+(\d+)\s*:\s*(.*)$/i);
    if (errMatch) {
      hasErrors = true;
      const code = `ERR-${errMatch[1]}`;
      let detail = errMatch[2]?.trim() || line;
      // EPANET prints the offending line right below errors ending with ":" (e.g. Error 201 in [CONTROLS]:)
      const nextLine = (lines[i + 1] ?? '').trim();
      const hasFollowupDetail =
        detail.endsWith(':') &&
        nextLine.length > 0 &&
        !/^(?:Input\s+)?Error\s+\d+/i.test(nextLine) &&
        !/^WARNING\b/i.test(nextLine);
      const combinedSnippet = hasFollowupDetail ? `${line}\n${nextLine}` : line;
      if (hasFollowupDetail) {
        detail = `${detail} ${nextLine}`;
      }
      const matchedAssets = extractMatchedAssetIds(combinedSnippet, network);
      const lower = detail.toLowerCase();

      if (lower.includes('disconnected') || errMatch[1] === '233' || errMatch[1] === '110') {
        const assetMatch = line.match(/\bNode\s+(\S+)/i);
        const ids = matchedAssets.length > 0 ? matchedAssets : assetMatch ? [assetMatch[1]] : [];
        pushUnique({
          code,
          severity: 'error',
          title: t.disconnectedTitle,
          message: detail,
          suggestion: t.disconnectedFix,
          assetIds: ids,
          rawLine: combinedSnippet,
        });
      } else if (lower.includes('curve') || errMatch[1] === '226' || errMatch[1] === '227') {
        pushUnique({
          code,
          severity: 'error',
          title: t.invalidCurveTitle,
          message: detail,
          suggestion: t.invalidCurveFix,
          assetIds: matchedAssets,
          rawLine: combinedSnippet,
        });
      } else {
        pushUnique({
          code,
          severity: 'error',
          title: lang === 'id' ? `Error Simulasi EPANET (${code})` : `EPANET Simulation Error (${code})`,
          message: detail,
          suggestion: t.genericWarnFix,
          assetIds: matchedAssets,
          rawLine: combinedSnippet,
        });
      }
      continue;
    }

    // Detect EPANET Warnings
    if (/WARNING\b/i.test(line)) {
      const lower = line.toLowerCase();
      if (lower.includes('negative pressures')) {
        pushUnique({
          code: 'WARN-NEG-P',
          severity: 'warning',
          title: t.negativePressureTitle,
          message:
            negativePressureNodes.length > 0
              ? `${t.negativePressureMsg} (${negativePressureNodes.slice(0, 6).join(', ')})`
              : `${t.negativePressureMsg} (${line})`,
          suggestion: t.negativePressureFix,
          assetIds: negativePressureNodes,
          rawLine: line,
        });
      } else if (lower.includes('unbalanced')) {
        hasErrors = true;
        pushUnique({
          code: 'WARN-UNBALANCED',
          severity: 'error',
          title: t.unbalancedTitle,
          message: `${t.unbalancedMsg} (${line})`,
          suggestion: t.unbalancedFix,
          assetIds: [],
          rawLine: line,
        });
      } else if (lower.includes('disconnected')) {
        const assetMatch = line.match(/\bNode\s+(\S+)/i);
        const nid = assetMatch?.[1];
        pushUnique({
          code: 'WARN-DISCONNECTED',
          severity: 'warning',
          title: t.disconnectedTitle,
          message: nid ? `${t.disconnectedMsg} [${nid}]` : t.disconnectedMsg,
          suggestion: t.disconnectedFix,
          assetIds: nid ? [nid] : [],
          rawLine: line,
        });
      } else if (lower.includes('pump') && (lower.includes('head') || lower.includes('flow') || lower.includes('closed'))) {
        const pMatch = line.match(/\bPump\s+(\S+)/i);
        const pid = pMatch?.[1];
        pushUnique({
          code: 'WARN-PUMP',
          severity: 'warning',
          title: t.pumpHeadTitle,
          message: line,
          suggestion: t.pumpHeadFix,
          assetIds: pid ? [pid] : [],
          rawLine: line,
        });
      } else {
        pushUnique({
          code: 'WARN-EPANET',
          severity: 'warning',
          title: t.genericWarnTitle,
          message: line,
          suggestion: t.genericWarnFix,
          assetIds: [],
          rawLine: line,
        });
      }
    }
  }

  // Ensure negative pressure diagnostic appears if pressures < 0 occurred even without line warning
  if (negativePressureNodes.length > 0 && !seenKeys.has(`WARN-NEG-P:${negativePressureNodes.join(',')}`)) {
    const validNeg = negativePressureNodes.filter((id) => network.nodes[id]);
    if (validNeg.length > 0) {
      pushUnique({
        code: 'WARN-NEG-P',
        severity: 'warning',
        title: t.negativePressureTitle,
        message: `${t.negativePressureMsg} (${validNeg.slice(0, 8).join(', ')})`,
        suggestion: t.negativePressureFix,
        assetIds: validNeg,
      });
    }
  }

  return { diagnostics, warnings, hasErrors };
}
