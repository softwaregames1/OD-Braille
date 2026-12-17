import { describe, expect, it } from 'vitest';
import { PluginRegistry } from '@core/plugins/registry';
import { braillePlugin } from './plugin';
import { DEFAULT_SETTINGS, loadSettings, normalizeSettings, saveSettings, validPageSize } from './model';

describe('the add-on', () => {
  it('adds two BRF exporters once the writer turns it on', async () => {
    const registry = new PluginRegistry();
    registry.register(braillePlugin);
    expect(registry.getExporters()).toEqual([]);
    await registry.enableAddOn(braillePlugin.id);
    expect(registry.getExporters().map((e) => [e.id, e.extension])).toEqual([
      ['od-braille-ueb-grade2', 'brf'],
      ['od-braille-ueb-grade1', 'brf'],
    ]);
  });

  it('says that nothing leaves the device', () => {
    expect(braillePlugin.staysOnDevice).toBe(true);
    expect(braillePlugin.privacy).toMatch(/no network/);
  });
});

describe('settings', () => {
  it('keep a valid page size and fall back for anything else', () => {
    expect(validPageSize(40, 25)).toBe(true);
    expect(validPageSize(40, 0)).toBe(true);
    expect(validPageSize(10, 25)).toBe(false);
    expect(validPageSize(40, 5)).toBe(false);
    expect(normalizeSettings({ cells: 99, lines: 25, pageNumbers: false })).toEqual({ ...DEFAULT_SETTINGS, pageNumbers: false });
  });

  it('round-trip through storage', () => {
    saveSettings({ ...DEFAULT_SETTINGS, cells: 32, lines: 28, runningHead: false });
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, cells: 32, lines: 28, runningHead: false });
  });
});
