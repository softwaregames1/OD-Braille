import { describe, expect, it } from 'vitest';
import { exportBrf } from './brf';
import { sampleScript } from './fixtures';
import { DEFAULT_SETTINGS } from './model';

const pagesOf = (brf: string) => brf.split('\f').filter(Boolean).map((p) => p.split('\r\n').slice(0, -1));

describe('exportBrf', () => {
  it('writes a title page and numbered 40 × 25 pages of contracted UEB', async () => {
    const brf = await exportBrf({ doc: sampleScript, title: 'file', grade: 2, settings: DEFAULT_SETTINGS });
    expect(brf).toMatch(/^[\x20-\x5f\r\n\f]+$/);
    const pages = pagesOf(brf);
    expect(pages[0].join('\n')).toContain(',! ,K');
    expect(pages[0].join('\n')).toContain('3TRACT$ "<GRADE');
    expect(pages[1][0].trim()).toBe(',,,9T4 KIT*5 - NI<T,\'');
    expect(pages[1]).toContain(',,MAYA "<QUIETLY"> ,DID Y HE> .1T.\'8');
    expect(pages[1][24].endsWith('#A')).toBe(true);
    for (const page of pages) for (const line of page) expect(line.length).toBeLessThanOrEqual(40);
  });

  it('writes uncontracted braille and honours the page settings', async () => {
    const brf = await exportBrf({
      doc: sampleScript, title: 'file', grade: 1,
      settings: { ...DEFAULT_SETTINGS, cells: 32, lines: 0, titlePage: false },
    });
    const pages = pagesOf(brf);
    expect(pages).toHaveLength(1);
    expect(pages[0][0].trim()).toBe(',,,INT4 KITCHEN - NIGHT,\'');
    expect(brf).not.toContain('#A\r\n');
    for (const line of pages[0]) expect(line.length).toBeLessThanOrEqual(32);
  });
});
