/**
 * OD Braille's identity and the writer's export settings.
 *
 * Settings are kept per device in localStorage, like core's own export
 * preferences: they describe the writer's embosser or notetaker, not the
 * script, so they do not travel with it.
 */
export const PLUGIN_ID = 'od-braille';

export type { Grade } from './louis';

export interface PageSize {
  /** Braille cells per line. */
  cells: number;
  /** Lines per braille page. */
  lines: number;
}

export interface BrailleSettings extends PageSize {
  /** Braille page number at the right of the last line (BANA 1.15.1). */
  pageNumbers: boolean;
  /** The script's title centred on line 1 of each page after the first text page (BANA 1.8.2). */
  runningHead: boolean;
  /** A title page before the script, from the script's title page fields. */
  titlePage: boolean;
  /** Scene numbers before scene headings, where the script has them. */
  sceneNumbers: boolean;
}

export interface PagePreset extends PageSize {
  id: string;
  /** English label; translated through `presets.<id>`. */
  label: string;
}

/** Common page sizes. 40 × 25 on 11½ × 11 inch paper is the BANA standard (Braille Formats 1.7.1). */
export const PAGE_PRESETS: readonly PagePreset[] = [
  { id: 'bana', cells: 40, lines: 25, label: '40 cells × 25 lines (BANA standard, 11½ × 11 in)' },
  { id: 'letter', cells: 34, lines: 25, label: '34 cells × 25 lines (8½ × 11 in)' },
  { id: 'a4', cells: 33, lines: 28, label: '33 cells × 28 lines (A4)' },
  { id: 'display', cells: 40, lines: 0, label: '40 cells, no page breaks (braille display)' },
];

export const LIMITS = {
  cells: { min: 20, max: 60 },
  /** 0 means one continuous page, for reading on a refreshable display. */
  lines: { min: 10, max: 60 },
} as const;

export const DEFAULT_SETTINGS: BrailleSettings = {
  cells: 40,
  lines: 25,
  pageNumbers: true,
  runningHead: true,
  titlePage: true,
  sceneNumbers: true,
};

const STORAGE_KEY = `${PLUGIN_ID}:settings`;

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

/** A page size within the limits; 0 lines (no page breaks) is allowed. */
export function validPageSize(cells: number, lines: number): boolean {
  return Number.isInteger(cells) && cells >= LIMITS.cells.min && cells <= LIMITS.cells.max
    && Number.isInteger(lines) && (lines === 0 || (lines >= LIMITS.lines.min && lines <= LIMITS.lines.max));
}

export function normalizeSettings(raw: unknown): BrailleSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<BrailleSettings>;
  const sized = typeof s.cells === 'number' && typeof s.lines === 'number' && validPageSize(s.cells, s.lines);
  return {
    cells: sized ? s.cells! : DEFAULT_SETTINGS.cells,
    lines: sized ? s.lines! : DEFAULT_SETTINGS.lines,
    pageNumbers: isBool(s.pageNumbers) ? s.pageNumbers : DEFAULT_SETTINGS.pageNumbers,
    runningHead: isBool(s.runningHead) ? s.runningHead : DEFAULT_SETTINGS.runningHead,
    titlePage: isBool(s.titlePage) ? s.titlePage : DEFAULT_SETTINGS.titlePage,
    sceneNumbers: isBool(s.sceneNumbers) ? s.sceneNumbers : DEFAULT_SETTINGS.sceneNumbers,
  };
}

export function loadSettings(): BrailleSettings {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return normalizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: BrailleSettings): void {
  globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(normalizeSettings(settings)));
}
