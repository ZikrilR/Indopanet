export interface ShortcutItem {
  id: string;
  keyId: string;
  keyEn: string;
  descId: string;
  descEn: string;
}

export interface ShortcutGroup {
  id: 'tools' | 'actions' | 'canvas';
  titleId: string;
  titleEn: string;
  items: ShortcutItem[];
}

export const KEYBOARD_SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: 'tools',
    titleId: 'Alat Seleksi & Gambar Peta',
    titleEn: 'Selection & Map Tools',
    items: [
      {
        id: 'tool-select',
        keyId: '1',
        keyEn: '1',
        descId: 'Pilih & sunting properti aset di peta',
        descEn: 'Select asset and edit its properties',
      },
      {
        id: 'tool-select-area',
        keyId: 'M',
        keyEn: 'M',
        descId: 'Pilih Area (seleksi banyak aset & edit massal)',
        descEn: 'Select Area (multi-select & batch edit)',
      },
      {
        id: 'tool-trace',
        keyId: 'B',
        keyEn: 'B',
        descId: 'Telusuri pilihan hulu / hilir / jaringan terhubung',
        descEn: 'Trace upstream, downstream, or connected links',
      },
      {
        id: 'tool-junction',
        keyId: '2',
        keyEn: '2',
        descId: 'Tambah simpul Junction',
        descEn: 'Place Junction node',
      },
      {
        id: 'tool-reservoir',
        keyId: '3',
        keyEn: '3',
        descId: 'Tambah sumber Reservoir',
        descEn: 'Place Reservoir source',
      },
      {
        id: 'tool-tank',
        keyId: '4',
        keyEn: '4',
        descId: 'Tambah Tangki (Tank)',
        descEn: 'Place Tank storage',
      },
      {
        id: 'tool-pipe',
        keyId: '5',
        keyEn: '5',
        descId: 'Gambar Pipa antar simpul',
        descEn: 'Draw Pipe between nodes',
      },
      {
        id: 'tool-pump',
        keyId: '6',
        keyEn: '6',
        descId: 'Gambar Pompa',
        descEn: 'Draw Pump link',
      },
      {
        id: 'tool-valve',
        keyId: '7',
        keyEn: '7',
        descId: 'Gambar Katup (Valve)',
        descEn: 'Draw Valve link',
      },
      {
        id: 'tool-customer',
        keyId: '8',
        keyEn: '8',
        descId: 'Tambah Titik Pelanggan',
        descEn: 'Place Customer point',
      },
    ],
  },
  {
    id: 'actions',
    titleId: 'Aksi, Pencarian & Simulasi',
    titleEn: 'Actions, Search & Simulation',
    items: [
      {
        id: 'action-search',
        keyId: 'Ctrl+K',
        keyEn: 'Ctrl+K',
        descId: 'Cari aset cepat berdasarkan ID atau label',
        descEn: 'Quick search assets by ID or label',
      },
      {
        id: 'action-undo',
        keyId: 'Ctrl+Z',
        keyEn: 'Ctrl+Z',
        descId: 'Urungkan (Undo) perubahan terakhir',
        descEn: 'Undo last edit',
      },
      {
        id: 'action-redo',
        keyId: 'Ctrl+Y',
        keyEn: 'Ctrl+Y',
        descId: 'Ulangi (Redo) perubahan',
        descEn: 'Redo edit',
      },
      {
        id: 'action-run',
        keyId: 'F5',
        keyEn: 'F5',
        descId: 'Jalankan simulasi hidrolika EPANET 2.2',
        descEn: 'Run EPANET 2.2 hydraulic simulation',
      },
      {
        id: 'action-delete',
        keyId: 'Del / ⌫',
        keyEn: 'Del / ⌫',
        descId: 'Hapus aset yang sedang dipilih',
        descEn: 'Delete selected assets',
      },
      {
        id: 'action-esc',
        keyId: 'Esc',
        keyEn: 'Esc',
        descId: 'Batalkan gambar, edit vertex, poligon, atau mode hubungkan',
        descEn: 'Cancel drawing, vertex edit, polygon, or connect mode',
      },
      {
        id: 'action-enter',
        keyId: 'Enter',
        keyEn: 'Enter',
        descId: 'Selesaikan seleksi poligon pada mode Pilih Area',
        descEn: 'Finish polygon selection in Select Area mode',
      },
    ],
  },
  {
    id: 'canvas',
    titleId: 'Modifikator Kanvas Peta',
    titleEn: 'Map Canvas Modifiers',
    items: [
      {
        id: 'canvas-shift-click',
        keyId: 'Shift+Klik',
        keyEn: 'Shift+Click',
        descId: 'Multi-pilih aset, sambung pelanggan ke node, atau lewati potong pipa',
        descEn: 'Toggle multi-select, connect customer to node, or skip pipe split',
      },
      {
        id: 'canvas-ctrl-click',
        keyId: 'Ctrl+Klik',
        keyEn: 'Ctrl+Click',
        descId: 'Sambung pipa/link berantai otomatis saat menggambar',
        descEn: 'Chain next pipe/link continuously while drawing',
      },
      {
        id: 'canvas-dblclick',
        keyId: '2× Klik',
        keyEn: '2× Click',
        descId: 'Akhiri gambar pipa/link atau tutup poligon Pilih Area',
        descEn: 'Finish link drawing or close Select Area polygon',
      },
    ],
  },
];

export function getLocalizedShortcutGroups(lang: 'id' | 'en') {
  return KEYBOARD_SHORTCUT_GROUPS.map((group) => ({
    id: group.id,
    title: lang === 'en' ? group.titleEn : group.titleId,
    items: group.items.map((item) => ({
      id: item.id,
      key: lang === 'en' ? item.keyEn : item.keyId,
      description: lang === 'en' ? item.descEn : item.descId,
    })),
  }));
}
