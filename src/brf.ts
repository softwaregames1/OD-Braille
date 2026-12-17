/**
 * The whole export: the script in print blocks (script.ts), translated by
 * liblouis (louis.ts), laid out on braille pages (layout.ts), written as BRF.
 */
import type { JSONContent } from '@tiptap/core';
import type { BrailleBlock } from './layout';
import { layout, toBrf } from './layout';
import { translate, type LouisInput } from './louis';
import type { BrailleSettings, Grade } from './model';
import { plain, scriptBlocks, scriptTitle, titlePageLines, type PrintBlock, type Text } from './script';

const GRADE_NAMES: Record<Grade, string> = {
  1: 'Unified English Braille, uncontracted (grade 1)',
  2: 'Unified English Braille, contracted (grade 2)',
};

/** Title page blocks (BANA section 2, simplified): centred lines, then the rest at 1-1, then the braille code used. */
function titlePageBlocks(doc: JSONContent, grade: Grade): PrintBlock[] {
  const lines = titlePageLines(doc);
  if (!lines.length) return [];
  const blocks: PrintBlock[] = [];
  let previous: 'center' | 'left' | null = null;
  for (const line of lines) {
    if (line.align === 'center') blocks.push({ kind: 'centered', text: line.text });
    else blocks.push({ kind: 'para', first: 1, runover: 1, text: line.text, blankBefore: previous === 'center' });
    previous = line.align;
  }
  blocks.push({ kind: 'para', first: 1, runover: 1, text: plain(GRADE_NAMES[grade]), blankBefore: true });
  return blocks;
}

function textOf(block: PrintBlock): Text | null {
  return block.kind === 'blank' ? null : block.text;
}

export interface BrfInput {
  doc: JSONContent;
  title: string;
  grade: Grade;
  settings: BrailleSettings;
}

export async function exportBrf({ doc, title, grade, settings }: BrfInput): Promise<string> {
  const body = scriptBlocks(doc, { sceneNumbers: settings.sceneNumbers });
  const front = settings.titlePage ? titlePageBlocks(doc, grade) : [];
  const headTitle = scriptTitle(doc, title);

  const all = [...front, ...body];
  const inputs: LouisInput[] = all.map(textOf).filter((t): t is Text => !!t).map((t) => ({ text: t.text, typeform: t.typeform }));
  const wantHead = settings.runningHead && settings.lines > 0 && !!headTitle;
  if (wantHead) inputs.push({ text: headTitle });
  const braille = await translate(inputs, grade);

  let next = 0;
  const toBraille = (block: PrintBlock): BrailleBlock => {
    if (block.kind === 'blank') return block;
    const text = braille[next++];
    if (block.kind === 'para') return { kind: 'para', first: block.first, runover: block.runover, braille: text, blankBefore: block.blankBefore };
    return { kind: block.kind, braille: text };
  };
  const frontBraille = front.map(toBraille);
  const bodyBraille = body.map(toBraille);
  const runningHead = wantHead ? braille[next] : null;

  const pages = layout(bodyBraille, {
    cells: settings.cells,
    lines: settings.lines,
    pageNumbers: settings.pageNumbers,
    runningHead,
    unnumberedBlocks: frontBraille,
  });
  return toBrf(pages);
}
