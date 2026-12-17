/**
 * OD Braille: File → Export → Braille Ready Format, in contracted (grade 2)
 * or uncontracted (grade 1) Unified English Braille.
 *
 * An add-on the writer turns on in Settings → Add-ons, where it asks for the
 * braille page size. Nothing leaves the device: liblouis runs in the app.
 */
import type { OpenDraftPlugin, PluginExporter } from '@core/plugins/registry';
import { exportBrf } from './brf';
import { en } from './i18n';
import { PLUGIN_ID, loadSettings, type Grade } from './model';
import BrailleSettingsForm from './settings';

function exporter(grade: Grade): PluginExporter {
  const key = grade === 2 ? 'grade2' : 'grade1';
  return {
    id: `${PLUGIN_ID}-ueb-grade${grade}`,
    label: en.export[key],
    labelKey: `${PLUGIN_ID}:export.${key}`,
    extension: 'brf',
    filterName: en.export.filter,
    export: ({ doc, title }) => exportBrf({ doc, title, grade, settings: loadSettings() }),
  };
}

export const braillePlugin: OpenDraftPlugin = {
  id: PLUGIN_ID,
  name: en.plugin.name,
  nameKey: `${PLUGIN_ID}:plugin.name`,
  description: en.plugin.description,
  descriptionKey: `${PLUGIN_ID}:plugin.description`,
  version: '0.1.0',
  optIn: true,
  privacy: en.plugin.privacy,
  privacyKey: `${PLUGIN_ID}:plugin.privacy`,
  staysOnDevice: true,
  settings: BrailleSettingsForm,
  exporters: [exporter(2), exporter(1)],
};
