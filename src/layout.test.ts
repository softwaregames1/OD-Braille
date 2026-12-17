import { describe, expect, it } from 'vitest';
import { brailleNumber, layout, toBrf, wrap, type BrailleBlock } from './layout';

const para = (braille: string, first = 1, runover = 1): BrailleBlock => ({ kind: 'para', first, runover, braille });
const words = (n: number) => Array.from({ length: n }, (_, i) => `W${i}`).join(' ');
const base = { cells: 40, lines: 25, pageNumbers: true, runningHead: null };

describe('wrap', () => {
  it('breaks between words within the width', () => {
    expect(wrap('AAA BBB CCC', () => 7)).toEqual(['AAA BBB', 'CCC']);
  });
  it('divides a word wider than the line with a hyphen', () => {
    expect(wrap('ABCDEFGHIJK', () => 4)).toEqual(['ABC-', 'DEF-', 'GHI-', 'JK']);
  });
});

describe('braille page numbers', () => {
  it('are UEB numbers in Braille ASCII', () => {
    expect(brailleNumber(1)).toBe('#A');
    expect(brailleNumber(120)).toBe('#ABJ');
  });
});

describe('layout', () => {
  it('fills 25 lines of at most 40 cells, with runovers at their cell', () => {
    const pages = layout([para(words(400), 1, 3)], base);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(page.length).toBeLessThanOrEqual(25);
      for (const line of page) expect(line.length).toBeLessThanOrEqual(40);
    }
    expect(pages[0][0].startsWith('W0')).toBe(true);
    expect(pages[0][1].startsWith('  W')).toBe(true);
  });

  it('puts the braille page number at the right of the last line, three cells clear of the text', () => {
    const pages = layout([para(words(400))], base);
    const last = pages[0][24];
    expect(last.endsWith('#A')).toBe(true);
    expect(last.length).toBe(40);
    expect(last.slice(0, 38).trimEnd().length).toBeLessThanOrEqual(35);
    expect(pages[1][24].endsWith('#B')).toBe(true);
  });

  it('centres a running head on line 1 of every page but the first', () => {
    const pages = layout([para(words(400))], { ...base, runningHead: ',! ,K' });
    expect(pages[0][0].startsWith('W0')).toBe(true);
    expect(pages[1][0].trim()).toBe(',! ,K');
    expect(pages[1][0].indexOf(',')).toBe(Math.floor((40 - 5) / 2));
  });

  it('never leaves a centred heading as the last thing on a page', () => {
    const filler = Array.from({ length: 22 }, (_, i) => para(`LINE${i}`));
    const pages = layout([...filler, { kind: 'centered', braille: 'HEADING' }, para('TEXT')], base);
    expect(pages[0].some((l) => l.includes('HEADING'))).toBe(false);
    expect(pages[1][0].trim()).toBe('HEADING');
    expect(pages[1][2]).toBe('TEXT');
  });

  it('does not start a page with a blank line, or double a blank line', () => {
    const pages = layout([{ kind: 'blank' }, para('A'), { kind: 'blank' }, { kind: 'blank' }, para('B', 1, 1)], base);
    expect(pages[0].slice(0, 3)).toEqual(['A', '', 'B']);
  });

  it('keeps title pages unnumbered and numbers the text from 1', () => {
    const pages = layout([para('TEXT')], { ...base, unnumberedBlocks: [{ kind: 'centered', braille: 'TITLE' }] });
    expect(pages).toHaveLength(2);
    expect(pages[0].join('\n')).not.toContain('#');
    expect(pages[1][24].endsWith('#A')).toBe(true);
  });

  it('writes one continuous page for a braille display (0 lines)', () => {
    const pages = layout([para(words(400))], { ...base, lines: 0, runningHead: ',! ,K' });
    expect(pages).toHaveLength(1);
    expect(pages[0].join('\n')).not.toContain(',! ,K');
  });

  it('writes BRF: CR LF line ends and a form feed after each page', () => {
    expect(toBrf([['A', 'B'], ['C']])).toBe('A\r\nB\r\n\fC\r\n\f');
  });
});
