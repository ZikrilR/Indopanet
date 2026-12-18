export interface InlineNumberParseOptions {
  min?: number;
  max?: number;
  strictPositive?: boolean;
  allowEmptyNull?: boolean;
}

export function parseInlineNumberInput(
  raw: string,
  opts: InlineNumberParseOptions = {}
): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    if (opts.allowEmptyNull) {
      return { valid: true, value: null };
    }
    return { valid: false, value: null };
  }
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { valid: false, value: null };
  }
  if (opts.strictPositive && num <= 0) {
    return { valid: false, value: null };
  }
  if (opts.min !== undefined && num < opts.min) {
    return { valid: false, value: null };
  }
  if (opts.max !== undefined && num > opts.max) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export function hasNumberChanged(
  next: number | null,
  current: number | null | undefined,
  epsilon = 1e-6
): boolean {
  const curNormalized = current === undefined || current === null ? null : current;
  if (next === null && curNormalized === null) return false;
  if (next === null || curNormalized === null) return true;
  return Math.abs(next - curNormalized) > epsilon;
}

export function formatInlineNumber(
  value: number | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const rounded = Number(value.toFixed(decimals));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export function normalizeInlineText(
  raw: string,
  opts: { trim?: boolean; emptyAsUndefined?: boolean } = {}
): string | undefined {
  const trim = opts.trim ?? true;
  const val = trim ? raw.trim() : raw;
  if (val === '' && opts.emptyAsUndefined) return undefined;
  return val;
}
