export function formatHoursToClock(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return '0:00';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function parseClockToHours(
  raw: string,
  opts?: { minHours?: number }
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let hours: number | null = null;
  const colonMatch = trimmed.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  if (colonMatch) {
    const h = parseInt(colonMatch[1], 10);
    const m = parseInt(colonMatch[2], 10);
    if (Number.isFinite(h) && Number.isFinite(m) && m >= 0 && m < 60) {
      hours = h + m / 60;
    }
  } else {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num >= 0) {
      hours = num;
    }
  }

  if (hours === null || !Number.isFinite(hours)) return null;
  if (opts?.minHours !== undefined && hours < opts.minHours) {
    return opts.minHours;
  }
  return hours;
}
