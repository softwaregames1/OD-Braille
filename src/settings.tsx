/** Settings → Add-ons → Braille Export: the page size and what goes on each page. */
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PluginSettingsProps } from '@core/plugins/registry';
import { LIMITS, PAGE_PRESETS, PLUGIN_ID, loadSettings, saveSettings, validPageSize, type BrailleSettings } from './model';

const CUSTOM = 'custom';

function presetOf(s: BrailleSettings): string {
  return PAGE_PRESETS.find((p) => p.cells === s.cells && p.lines === s.lines)?.id ?? CUSTOM;
}

export default function BrailleSettingsForm({ registerSave }: PluginSettingsProps) {
  const { t } = useTranslation(PLUGIN_ID);
  const id = useId();
  const [settings, setSettings] = useState(loadSettings);
  const [preset, setPreset] = useState(() => presetOf(settings));
  const [error, setError] = useState('');

  useEffect(() => {
    registerSave(() => {
      if (!validPageSize(settings.cells, settings.lines)) {
        setError(t('settings.invalidSize', {
          minCells: LIMITS.cells.min, maxCells: LIMITS.cells.max, minLines: LIMITS.lines.min, maxLines: LIMITS.lines.max,
        }));
        return false;
      }
      try {
        saveSettings(settings);
        return true;
      } catch (err) {
        setError(t('settings.saveFailed', { message: err instanceof Error ? err.message : String(err) }));
        return false;
      }
    });
  }, [settings, registerSave, t]);

  const choosePreset = (value: string) => {
    setPreset(value);
    const p = PAGE_PRESETS.find((x) => x.id === value);
    if (p) setSettings({ ...settings, cells: p.cells, lines: p.lines });
  };
  const toggle = (key: 'pageNumbers' | 'runningHead' | 'titlePage' | 'sceneNumbers') => (
    <label style={{ display: 'block', marginTop: 6 }}>
      <input type="checkbox" checked={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} />{' '}
      {t(`settings.${key}`)}
    </label>
  );
  const continuous = settings.lines === 0;

  return (
    <div className="od-braille-settings">
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 600 }}>{t('settings.page')}</legend>
        <label style={{ display: 'block', marginTop: 6 }}>
          {t('settings.preset')}{' '}
          <select value={preset} onChange={(e) => choosePreset(e.target.value)}>
            {PAGE_PRESETS.map((p) => <option key={p.id} value={p.id}>{t(`presets.${p.id}`, { defaultValue: p.label })}</option>)}
            <option value={CUSTOM}>{t('settings.custom')}</option>
          </select>
        </label>
        {preset === CUSTOM && (
          <div style={{ display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
            <label>
              {t('settings.cells')}{' '}
              <input type="number" inputMode="numeric" min={LIMITS.cells.min} max={LIMITS.cells.max} style={{ width: '5em' }}
                value={settings.cells} onChange={(e) => setSettings({ ...settings, cells: Number(e.target.value) })} />
            </label>
            <label>
              {t('settings.lines')}{' '}
              <input type="number" inputMode="numeric" min={LIMITS.lines.min} max={LIMITS.lines.max} style={{ width: '5em' }}
                value={settings.lines} onChange={(e) => setSettings({ ...settings, lines: Number(e.target.value) })} />
            </label>
          </div>
        )}
        <p id={`${id}-hint`} style={{ marginTop: 6 }}>{t('settings.linesHint')}</p>
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: '12px 0 0' }}>
        <legend style={{ fontWeight: 600 }}>{t('settings.layout')}</legend>
        {!continuous && toggle('pageNumbers')}
        {!continuous && toggle('runningHead')}
        {toggle('titlePage')}
        {toggle('sceneNumbers')}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
