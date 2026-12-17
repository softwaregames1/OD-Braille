/**
 * Braille pages from translated blocks, by BANA Braille Formats 2016:
 *
 * - 25 lines of 40 cells by default (1.7.1), or the writer's page size.
 * - The braille page number at the right of the last line, at least three
 *   blank cells after the text (1.15.1). Title pages are not numbered.
 * - A running head, the title centred on line 1 with at least three blank
 *   cells at each end, on every page but the title page and the first page of
 *   text (1.8.2).
 * - Centred headings with a blank line before and after, never left as the
 *   last thing on a page; cell-5 headings with a blank line before (section 4).
 * - A page never starts with a blank line.
 *
 * Lines break between braille words. A word longer than the line is divided
 * with a hyphen.
 */

export type BrailleBlock =
  | { kind: 'centered'; braille: string }
  | { kind: 'heading5'; braille: string }
  | { kind: 'para'; first: number; runover: number; braille: string; blankBefore?: boolean }
  | { kind: 'blank' }
  | { kind: 'pageBreak' };

export interface LayoutOptions {
  cells: number;
  /** 0: one continuous page, no page numbers or running heads. */
  lines: number;
  pageNumbers: boolean;
  /** Braille of the running head, or null for none. */
  runningHead: string | null;
  /** Pages before the text that are not numbered and carry no running head (the title page). */
  unnumberedBlocks?: BrailleBlock[];
}

/** UEB number: the numeric indicator, then digits as the letters a–j, in Braille ASCII. */
export function brailleNumber(n: number): string {
  return `#${String(n).replace(/\d/g, (d) => 'JABCDEFGHI'[Number(d)])}`;
}

const MIN_GAP = 3;

/** Split braille text into words at spaces. */
const words = (braille: string) => braille.split(' ').filter(Boolean);

/** Greedy line breaking with a width per line; `indentFor(i)` cells before line i. */
export function wrap(braille: string, widthFor: (i: number) => number): string[] {
  const out: string[] = [];
  let line = '';
  const room = () => widthFor(out.length);
  for (const word of words(braille)) {
    let rest = word;
    for (;;) {
      const needed = line ? line.length + 1 + rest.length : rest.length;
      if (needed <= room()) { line = line ? `${line} ${rest}` : rest; break; }
      if (line) { out.push(line); line = ''; continue; }
      // A word wider than a whole line: divide it, with a hyphen at the end of each part.
      const take = Math.max(1, room() - 1);
      out.push(`${rest.slice(0, take)}-`);
      rest = rest.slice(take);
    }
  }
  if (line || !out.length) out.push(line);
  return out;
}

/** Lines of a centred heading: at least three blank cells at each end. */
function centeredLines(braille: string, cells: number): string[] {
  const width = Math.max(1, cells - 2 * MIN_GAP);
  return wrap(braille, () => width).map((line) => `${' '.repeat(Math.floor((cells - line.length) / 2))}${line}`);
}

class Pager {
  readonly pages: string[][] = [];
  private page: string[] = [];
  private numbered = false;
  private head: string | null = null;
  private textPages = 0;

  constructor(private readonly opts: LayoutOptions) {}

  private get paged() { return this.opts.lines > 0; }

  /** Index of the line the next one written will occupy. */
  private get at() { return this.page.length; }

  private pageNumberText(): string {
    return this.numbered && this.opts.pageNumbers && this.paged ? brailleNumber(this.textPages) : '';
  }

  /** Cells available on line `index` of the current page. */
  widthAt(index: number): number {
    const number = this.pageNumberText();
    if (this.paged && number && index === this.opts.lines - 1) return this.opts.cells - number.length - MIN_GAP;
    return this.opts.cells;
  }

  /** Lines left on this page, counting the one about to be written. */
  remaining(): number {
    return this.paged ? this.opts.lines - this.at : Infinity;
  }

  /** True when nothing but the running head is on the page. */
  atTop(): boolean {
    return this.at === (this.head ? 1 : 0);
  }

  begin(numbered: boolean) {
    this.page = [];
    this.numbered = numbered;
    if (numbered) this.textPages += 1;
    this.head = numbered && this.textPages > 1 && this.paged ? this.opts.runningHead : null;
    if (this.head) this.page.push(...centeredLines(this.head, this.opts.cells).slice(0, 1));
  }

  end() {
    const number = this.pageNumberText();
    if (number) {
      while (this.page.length < this.opts.lines) this.page.push('');
      const last = this.page[this.opts.lines - 1];
      this.page[this.opts.lines - 1] = `${last.padEnd(this.opts.cells - number.length)}${number}`;
    }
    while (this.page.length && !this.page[this.page.length - 1].trim()) this.page.pop();
    this.pages.push(this.page.map((l) => l.replace(/\s+$/, '')));
    this.page = [];
  }

  newPage() {
    const numbered = this.numbered;
    this.end();
    this.begin(numbered);
  }

  line(text: string) {
    if (this.remaining() <= 0) this.newPage();
    this.page.push(text);
  }

  blank() {
    if (this.atTop() || this.page[this.page.length - 1] === '') return;
    if (this.remaining() <= 1) { this.newPage(); return; }
    this.page.push('');
  }

  /** Make room for `count` lines on this page, starting a new page if there is not enough. */
  keep(count: number) {
    if (this.remaining() < count && !this.atTop()) this.newPage();
  }

  para(braille: string, first: number, runover: number) {
    const indentFor = (i: number) => (i === 0 ? first : runover) - 1;
    let written = 0;
    const lines = [];
    // Each line's width depends on which page line it lands on (the last line is shorter when numbered).
    const startAt = this.at;
    const lineIndexOnPage = (i: number) => {
      if (!this.paged) return 0;
      const usable = this.opts.lines;
      let index = startAt + i;
      // Lines past the end of the page continue on the next page after its running head.
      while (index >= usable) index -= usable - (this.opts.runningHead ? 1 : 0);
      return index;
    };
    lines.push(...wrap(braille, (i) => this.widthAt(lineIndexOnPage(i)) - indentFor(i)));
    for (const text of lines) {
      this.line(`${' '.repeat(indentFor(written))}${text}`);
      written += 1;
    }
  }

  centeredLineCount(braille: string): number {
    return centeredLines(braille, this.opts.cells).length;
  }

  /** `linesAfter`: the lines that must follow it on the same page. */
  centered(braille: string, linesAfter: number) {
    const lines = centeredLines(braille, this.opts.cells);
    this.blank();
    this.keep(lines.length + linesAfter);
    for (const l of lines) this.line(l);
  }
}

export function layout(blocks: BrailleBlock[], opts: LayoutOptions): string[][] {
  const pager = new Pager(opts);
  const run = (list: BrailleBlock[], numbered: boolean) => {
    pager.begin(numbered);
    list.forEach((block, i) => {
      switch (block.kind) {
        case 'pageBreak': pager.newPage(); break;
        case 'blank': pager.blank(); break;
        case 'centered': {
          // The blank line after it and the first line of what follows (all of a heading that follows).
          const next = list[i + 1];
          const after = !next ? 0 : next.kind === 'centered' ? 2 + pager.centeredLineCount(next.braille) : 2;
          pager.centered(block.braille, after);
          if (next && next.kind !== 'centered') pager.blank();
          break;
        }
        case 'heading5':
          pager.blank();
          pager.keep(wrap(block.braille, () => opts.cells - 4).length + 1);
          pager.para(block.braille, 5, 5);
          break;
        case 'para':
          if (block.blankBefore) pager.blank();
          pager.para(block.braille, block.first, block.runover);
          break;
      }
    });
    pager.end();
  };
  if (opts.unnumberedBlocks?.length) run(opts.unnumberedBlocks, false);
  run(blocks, true);
  return pager.pages;
}

/** A .brf file: CR LF line ends, a form feed after every page. */
export function toBrf(pages: string[][]): string {
  return pages.map((page) => `${page.join('\r\n')}\r\n\f`).join('');
}
