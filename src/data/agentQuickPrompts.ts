export const QUICK_PROMPT_POOL_ID: readonly string[] = [
  'Buat jaringan gravitasi sederhana (1 reservoir + 3 junction) lalu simulasikan',
  'Buat jaringan distribusi zona layanan A (1 reservoir, 4 junction, 5 pipa) dan jalankan simulasi',
  'Buat jaringan loop dengan 1 reservoir, 5 junction, dan 1 tangki lalu evaluasi tekanannya',
  'Buat jaringan dengan 1 pompa booster, 1 reservoir, dan 4 junction lalu simulasikan',
  'Buat jaringan distribusi dengan 1 katup PRV dan 4 junction lalu periksa penurunan tekanannya',
  'Analisis masalah tekanan dan kecepatan di jaringan saya saat ini',
  'Jelaskan fitur lengkap dan keunggulan Indopanet',
  'Jalankan Tinjauan Jaringan dan tampilkan label tekanan di peta',
  'Jalankan analisis Fire Flow untuk mengecek ketahanan tekanan hidran',
  'Cek Valve Criticality untuk melihat dampak isolasi jika satu pipa ditutup',
  'Berikan saran perbaikan jika terdapat node bertekanan negatif di jaringan aktif',
  'Ringkas performa hidrolika jaringan aktif (tekanan min/maks, kecepatan, dan debit)',
  'Bantu periksa apakah ada pipa yang diameternya terlalu kecil atau kecepatan terlalu tinggi',
  'Alokasikan titik pelanggan (SR) ke pipa distribusi terdekat di jaringan saat ini',
  'Jelaskan perbedaan simulasi Single Period dan EPS 24 jam serta kapan memakainya',
  'Bandingkan penggunaan rumus Hazen-Williams dan Darcy-Weisbach untuk jaringan pipa distribusi',
];

export const QUICK_PROMPT_POOL_EN: readonly string[] = [
  'Build a simple gravity network (1 reservoir + 3 junctions) and run simulation',
  'Build a distribution network for service zone A (1 reservoir, 4 junctions, 5 pipes) and simulate',
  'Build a looped network with 1 reservoir, 5 junctions, and 1 tank and evaluate pressure',
  'Build a network with 1 booster pump, 1 reservoir, and 4 junctions and run simulation',
  'Build a distribution network with 1 PRV valve and 4 junctions and check pressure reduction',
  'Analyze current network pressure and velocity issues',
  'Explain Indopanet’s main features and advantages',
  'Run Network Review and show pressure labels on the map',
  'Run Fire Flow analysis to check hydrant residual pressure resilience',
  'Run Valve Criticality to check isolation impact when closing a pipe',
  'Suggest fixes for any negative-pressure nodes in the active network',
  'Summarize active network hydraulic performance (min/max pressure, velocity, and flow)',
  'Check whether any pipes are undersized or experiencing excessive velocity',
  'Allocate customer points (SR) to the nearest distribution pipes in the active network',
  'Explain the difference between Single Period and 24-hour EPS simulation',
  'Compare Hazen-Williams and Darcy-Weisbach formulas for water distribution modeling',
];

/**
 * Picks `count` unique random quick prompts using a lightweight partial Fisher-Yates shuffle.
 * If `exclude` is provided, tries to rotate away from the previously shown batch first.
 */
export function pickRandomQuickPrompts(
  lang: 'id' | 'en',
  count = 4,
  exclude?: readonly string[]
): string[] {
  const pool = lang === 'en' ? QUICK_PROMPT_POOL_EN : QUICK_PROMPT_POOL_ID;
  if (pool.length <= count) return [...pool];

  const excluded = new Set(exclude ?? []);
  const fresh = pool.filter((p) => !excluded.has(p));
  const fallback = pool.filter((p) => excluded.has(p));

  const shuffle = (items: string[]) => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const ordered = [...shuffle(fresh), ...shuffle(fallback)];
  return ordered.slice(0, count);
}
