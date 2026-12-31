import { BasemapStyle, HydraulicNetwork, LocalProjectRecord } from '../engine/types';
import { exportToInp } from '../engine/inpExporter';

const LOCAL_PROJECTS_KEY = 'indopanet_local_projects_v2';

type PickerWritable = {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
};

export interface LocalFileHandle {
  name: string;
  electronPath?: string;
  createWritable: () => Promise<PickerWritable>;
}

interface ElectronDesktopBridge {
  platform: string;
  runtime: string;
  copyright: string;
  openFileDialog?: () => Promise<{
    canceled?: boolean;
    filePath?: string;
    name?: string;
    content?: string;
    base64?: string;
    isBinary?: boolean;
  }>;
  saveFileDialog?: (opts: {
    suggestedName: string;
    content?: string;
    base64?: string;
    existingPath?: string;
  }) => Promise<{ canceled?: boolean; filePath?: string; name?: string }>;
  consumePendingFile?: () => Promise<{
    filePath: string;
    name: string;
    content?: string;
    base64?: string;
    isBinary?: boolean;
  } | null>;
  readBundledAsset?: (relPath: string) => Promise<string | null>;
  onOpenExternalFile?: (
    cb: (payload: {
      filePath: string;
      name: string;
      content?: string;
      base64?: string;
      isBinary?: boolean;
    }) => void
  ) => () => void;
}

interface WindowWithPickers extends Window {
  indopanetDesktop?: ElectronDesktopBridge;
  showOpenFilePicker?: (opts?: unknown) => Promise<Array<{ name: string; getFile: () => Promise<File>; createWritable: () => Promise<PickerWritable> }>>;
  showSaveFilePicker?: (opts?: unknown) => Promise<LocalFileHandle>;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function getElectronDesktopBridge(): ElectronDesktopBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as WindowWithPickers).indopanetDesktop;
}

export function loadLocalRecentProjects(): LocalProjectRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed.filter((item) => item && typeof item === 'object' && typeof (item as LocalProjectRecord).id === 'string') as LocalProjectRecord[])
      : [];
  } catch {
    return [];
  }
}

export function upsertLocalRecentProject(
  network: HydraulicNetwork,
  basemap: BasemapStyle,
  gisOverlayRaw?: string,
  fileName?: string
): LocalProjectRecord[] {
  const rec: LocalProjectRecord = {
    id: network.id,
    name: network.name,
    description: network.description,
    basemap,
    flowUnits: network.options.flowUnits,
    headlossFormula: network.options.headlossFormula,
    nodeCount: Object.keys(network.nodes).length,
    linkCount: Object.keys(network.links).length,
    inpContent: exportToInp(network),
    gisOverlayGeoJson: gisOverlayRaw,
    fileName,
    updatedAt: new Date().toISOString(),
  };
  const existing = loadLocalRecentProjects();
  const next = [rec, ...existing.filter((p) => p.id !== rec.id)].slice(0, 20);
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeLocalRecentProject(projectId: string): LocalProjectRecord[] {
  const existing = loadLocalRecentProjects();
  const next = existing.filter((p) => p.id !== projectId);
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mime });
  downloadBlobFile(filename, blob);
}

export function downloadBinaryFile(
  filename: string,
  bytes: Uint8Array,
  mime = 'application/octet-stream'
): void {
  const desktop = getElectronDesktopBridge();
  if (desktop?.saveFileDialog) {
    void desktop.saveFileDialog({
      suggestedName: filename,
      base64: uint8ToBase64(bytes),
    });
    return;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlobFile(filename, new Blob([copy.buffer], { type: mime }));
}

export function downloadBlobFile(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildIndopanetProjectPayload(network: HydraulicNetwork): string {
  return JSON.stringify(
    {
      format: 'indopanet-project-v1',
      copyright: 'Copyright (c) ZeecDev (MIT Open Source Edition)',
      exportedAt: new Date().toISOString(),
      network,
    },
    null,
    2
  );
}

/**
 * Opens a project or INP file from local disk using Electron native dialog (if Desktop),
 * File System Access API (when supported in Web), or returns 'fallback-needed' for <input type="file">.
 */
export async function pickLocalProjectFile(): Promise<
  | { status: 'picked'; file: File; handle?: LocalFileHandle }
  | { status: 'cancelled' }
  | { status: 'fallback-needed' }
> {
  if (typeof window === 'undefined') {
    return { status: 'fallback-needed' };
  }
  const win = window as WindowWithPickers;
  if (win.indopanetDesktop?.openFileDialog) {
    try {
      const res = await win.indopanetDesktop.openFileDialog();
      if (res.canceled || !res.name) {
        return { status: 'cancelled' };
      }
      let file: File;
      if (res.isBinary && typeof res.base64 === 'string') {
        const binStr = atob(res.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        file = new File([bytes], res.name, { type: 'application/octet-stream' });
      } else if (typeof res.content === 'string') {
        file = new File([res.content], res.name, { type: 'text/plain' });
      } else {
        return { status: 'cancelled' };
      }
      const lowerResName = res.name.toLowerCase();
      const isWritableProjectFile =
        !res.isBinary &&
        (lowerResName.endsWith('.idpnet.json') ||
          lowerResName.endsWith('.indopanet.json') ||
          lowerResName.endsWith('.indopanet'));
      const desktopHandle: LocalFileHandle | undefined =
        res.filePath && isWritableProjectFile
          ? {
              name: res.name,
              electronPath: res.filePath,
              createWritable: async () => {
                let buf = '';
                return {
                  write: async (d: string) => {
                    buf += d;
                  },
                  close: async () => {
                    await win.indopanetDesktop?.saveFileDialog?.({
                      suggestedName: res.name!,
                      content: buf,
                      existingPath: res.filePath,
                    });
                  },
                };
              },
            }
          : undefined;
      return { status: 'picked', file, handle: desktopHandle };
    } catch {
      return { status: 'fallback-needed' };
    }
  }

  if (typeof win.showOpenFilePicker !== 'function') {
    return { status: 'fallback-needed' };
  }
  try {
    const [handle] = await win.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'Proyek Indopanet & EPANET (.indopanet, .idpnet.json, .json, .inp, .net)',
          accept: {
            'application/json': ['.indopanet', '.json', '.idpnet.json', '.indopanet.json', '.ejsdb'],
            'text/plain': ['.inp'],
            'application/octet-stream': ['.net'],
          },
        },
      ],
    });
    const file = await handle.getFile();
    return { status: 'picked', file, handle };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'cancelled' };
    }
    return { status: 'fallback-needed' };
  }
}

/**
 * Saves content via Electron native dialog, existing local file handle, native Save File Picker,
 * or falls back seamlessly to direct browser file download if blocked in sandboxed iframes.
 */
export async function saveToLocalDisk(opts: {
  suggestedName: string;
  content: string;
  mime?: string;
  existingHandle?: LocalFileHandle | null;
  forceSaveAs?: boolean;
}): Promise<{ savedName: string; method: 'fs-access' | 'download'; handle?: LocalFileHandle } | { cancelled: true }> {
  const { suggestedName, content, mime = 'application/json;charset=utf-8', existingHandle, forceSaveAs } = opts;

  if (typeof window === 'undefined') {
    return { cancelled: true };
  }
  const win = window as WindowWithPickers;
  if (win.indopanetDesktop?.saveFileDialog) {
    try {
      const existingPath = !forceSaveAs ? existingHandle?.electronPath : undefined;
      const res = await win.indopanetDesktop.saveFileDialog({
        suggestedName,
        content,
        existingPath,
      });
      if (res.canceled || !res.name) return { cancelled: true };
      const desktopHandle: LocalFileHandle | undefined = res.filePath
        ? {
            name: res.name,
            electronPath: res.filePath,
            createWritable: async () => ({
              write: async () => {},
              close: async () => {},
            }),
          }
        : undefined;
      return { savedName: res.name, method: 'fs-access', handle: desktopHandle };
    } catch {
      // fall through
    }
  }

  if (existingHandle && !forceSaveAs) {
    try {
      const writable = await existingHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return { savedName: existingHandle.name, method: 'fs-access', handle: existingHandle };
    } catch {
      // fall through to picker or download
    }
  }

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const isInp = suggestedName.toLowerCase().endsWith('.inp');
      const handle = await win.showSaveFilePicker({
        suggestedName,
        types: [
          isInp
            ? { description: 'EPANET Input File (.inp)', accept: { 'text/plain': ['.inp'] } }
            : { description: 'Proyek Indopanet (.idpnet.json)', accept: { 'application/json': ['.json'] } },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { savedName: handle.name, method: 'fs-access', handle };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { cancelled: true };
      }
    }
  }

  downloadTextFile(suggestedName, content, mime);
  return { savedName: suggestedName, method: 'download' };
}
