/**
 * OD Braille's words, in its own i18next namespace (the plugin id). A
 * language without a bundle shows English. The braille itself is Unified
 * English Braille, so the text written into the file stays English.
 */
import { addPluginResources } from '@core/i18n';
import { PAGE_PRESETS, PLUGIN_ID } from './model';

// i18n-ignore-start: English translation resource for OD Braille
export const en = {
  plugin: {
    name: 'Braille Export',
    description: 'Export the script as Braille Ready Format (.brf) for embossers and braille displays, in Unified English Braille.',
    privacy: 'Makes no network requests: the script is translated into braille on this device.',
  },
  export: {
    grade2: 'Braille, contracted UEB grade 2 (.brf)',
    grade1: 'Braille, uncontracted UEB grade 1 (.brf)',
    filter: 'Braille Ready Format',
  },
  settings: {
    page: 'Braille page',
    preset: 'Page size',
    custom: 'Custom size',
    cells: 'Cells per line',
    lines: 'Lines per page',
    linesHint: 'Embossers and braille displays differ. 40 cells by 25 lines is the BANA standard.',
    layout: 'Layout',
    pageNumbers: 'Braille page numbers on the last line of each page',
    runningHead: 'The title as a running head on each page',
    titlePage: 'A title page from the script\'s title page',
    sceneNumbers: 'Scene numbers before scene headings',
    invalidSize: 'Use {{minCells}}–{{maxCells}} cells per line and {{minLines}}–{{maxLines}} lines per page.',
    saveFailed: 'The settings could not be saved: {{message}}',
  },
  presets: Object.fromEntries(PAGE_PRESETS.map((p) => [p.id, p.label])),
};
// i18n-ignore-end

export function registerTranslations(): void {
  addPluginResources(PLUGIN_ID, { en });
}
