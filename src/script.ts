/**
 * The script, read as BANA *Braille Formats: Principles of Print-to-Braille
 * Transcription, 2016* lays out a play (section 14), still in print.
 *
 * | Screenplay element | Braille format | BANA |
 * |---|---|---|
 * | Scene heading, act, episode, end of act | centred heading, blank line before and after | 14.3.1 |
 * | Action before the first speech of a scene | blocked paragraph, cells 1-1, blank line before; a blank line before the dialogue | 14.3.1, 1.9.3 |
 * | Character + dialogue | the name in cell 1, the speech on the same line, runovers in cell 3 | 14.1.4, 14.5.1 |
 * | Parenthetical after the name | on the name's line, in its parentheses | 14.4.1 |
 * | Parenthetical or action between speeches | cells 7-7, no blank lines around it | 14.4.1, 14.5.3 |
 * | Dialogue after a direction, same speaker | cells 5-3 | 14.5.1 |
 * | Lyrics | verse: first line 1-5 after the name, other lines 3-5 | 14.6.1 |
 * | Dual dialogue | transcriber's notes "A and B together" … "Solo" around the two speeches | 14.5.2 |
 * | Cast list | name in cells 1-3 with its description | 14.2.1 |
 * | Shot | cell-5 heading | 4 |
 * | Transition | cells 7-7, as a direction | 14.4.1 |
 * | "THE END" (last element) | centred, blank line before and after | 14.8.1 |
 *
 * Emphasis (bold, italic, underline) is kept as UEB emphasis, except on
 * speaker names and stage directions, where BANA drops it (14.1.3, 14.4.1).
 * Sections, notes and pictures are left out, as in every printed export.
 */
import type { JSONContent } from '@tiptap/core';
import { TYPEFORM } from './louis';

/** Print text with a liblouis typeform per code point. */
export interface Text {
  text: string;
  typeform: number[];
}

export type PrintBlock =
  | { kind: 'centered'; text: Text }
  | { kind: 'heading5'; text: Text }
  /** `first` and `runover` are 1-based cells (BANA's "margins"). */
  | { kind: 'para'; first: number; runover: number; text: Text; blankBefore?: boolean }
  | { kind: 'blank' };

export interface ScriptOptions {
  sceneNumbers: boolean;
}

export interface TitlePageLine {
  text: Text;
  align: 'center' | 'left';
}

const SKIPPED = new Set(['titlePage', 'section', 'note', 'screenplayImage', 'avImage', 'bookmark']);
const CENTERED = new Set(['sceneHeading', 'newAct', 'endOfAct', 'showEpisode']);
const RESETS_SCENE = new Set(['sceneHeading', 'newAct', 'showEpisode']);
const CONCLUSION = /^(the end|end|fade out|fade to black)\b/i;

const plain = (text: string): Text => ({ text, typeform: Array.from(text, () => 0) });

function join(...parts: Text[]): Text {
  const kept = parts.filter((p) => p.text.length);
  const out: Text = { text: '', typeform: [] };
  kept.forEach((p, i) => {
    if (i) { out.text += ' '; out.typeform.push(0); }
    out.text += p.text;
    out.typeform.push(...p.typeform);
  });
  return out;
}

function markTypeform(marks: JSONContent['marks']): number {
  let tf = 0;
  for (const mark of marks ?? []) {
    if (mark.type === 'italic') tf |= TYPEFORM.italic;
    else if (mark.type === 'bold') tf |= TYPEFORM.bold;
    else if (mark.type === 'underline') tf |= TYPEFORM.underline;
  }
  return tf;
}

/** The node's lines (split at hard breaks), each with its emphasis, whitespace tidied. */
export function nodeLines(node: JSONContent, emphasis = true): Text[] {
  const lines: Text[] = [{ text: '', typeform: [] }];
  const walk = (n: JSONContent) => {
    if (n.type === 'hardBreak') { lines.push({ text: '', typeform: [] }); return; }
    if (typeof n.text === 'string') {
      const tf = emphasis ? markTypeform(n.marks) : 0;
      const line = lines[lines.length - 1];
      for (const ch of n.text) {
        line.text += ch;
        line.typeform.push(tf);
      }
      return;
    }
    n.content?.forEach(walk);
  };
  walk(node);
  return lines.map(tidy);
}

/** Collapse runs of whitespace to one space and trim, keeping each character's typeform. */
function tidy(line: Text): Text {
  const out: Text = { text: '', typeform: [] };
  let space = false;
  Array.from(line.text).forEach((ch, i) => {
    if (/\s/.test(ch)) { space = out.text.length > 0; return; }
    if (space) { out.text += ' '; out.typeform.push(0); space = false; }
    out.text += ch;
    out.typeform.push(line.typeform[i]);
  });
  return out;
}

const nodeText = (node: JSONContent, emphasis = true): Text => join(...nodeLines(node, emphasis));

function isLeaf(node: JSONContent): boolean {
  return !node.content || node.content.every((c) => c.type === 'text' || c.type === 'hardBreak');
}

/** A transcriber's note, in UEB transcriber's note indicators, at cells 7-5. */
function transcriberNote(text: string): PrintBlock {
  return { kind: 'para', first: 7, runover: 5, text: { text, typeform: Array.from(text, () => TYPEFORM.transcriberNote) } };
}

type SpeechState = 'none' | 'name' | 'dialogue' | 'after-direction';

/** Lay out the body of the script (everything but the title page) in print blocks. */
export function scriptBlocks(doc: JSONContent, options: ScriptOptions): PrintBlock[] {
  const blocks: PrintBlock[] = [];
  let speech: Extract<PrintBlock, { kind: 'para' }> | null = null;
  let state: SpeechState = 'none';
  let dialogueInScene = false;
  let lastWasSetting = false;

  const leaves: JSONContent[] = [];
  const collect = (node: JSONContent) => {
    if (!node.type || SKIPPED.has(node.type)) return;
    if (node.type === 'dualDialogue' || isLeaf(node)) { leaves.push(node); return; }
    node.content?.forEach(collect);
  };
  doc.content?.forEach(collect);
  const lastPrinted = [...leaves].reverse().find((n) => n.type === 'dualDialogue' || nodeText(n).text);

  const flush = () => {
    if (speech && speech.text.text) blocks.push(speech);
    speech = null;
  };
  const push = (block: PrintBlock) => {
    flush();
    blocks.push(block);
  };
  const startSpeech = (name: Text) => {
    flush();
    if (lastWasSetting) blocks.push({ kind: 'blank' });
    lastWasSetting = false;
    dialogueInScene = true;
    speech = { kind: 'para', first: 1, runover: 3, text: name };
    state = 'name';
  };
  const direction = (text: Text) => {
    if (!text.text) return;
    push({ kind: 'para', first: 7, runover: 7, text });
    state = state === 'none' ? 'none' : 'after-direction';
  };

  const visit = (node: JSONContent) => {
    const type = node.type ?? '';
    if (type === 'dualDialogue') {
      flush();
      const columns = node.content ?? [];
      const names = columns
        .map((col) => col.content?.find((n) => n.type === 'character'))
        .map((n) => (n ? nodeText(n, false).text : ''))
        .filter(Boolean);
      if (lastWasSetting) blocks.push({ kind: 'blank' });
      lastWasSetting = false;
      blocks.push(transcriberNote(`${names.join(' and ')} together`));
      for (const col of columns) {
        state = 'none';
        col.content?.forEach(visit);
        flush();
      }
      blocks.push(transcriberNote('Solo'));
      state = 'none';
      return;
    }

    const text = nodeText(node);
    if (CENTERED.has(type)) {
      if (RESETS_SCENE.has(type)) { dialogueInScene = false; }
      lastWasSetting = false;
      state = 'none';
      const number = type === 'sceneHeading' && options.sceneNumbers && typeof node.attrs?.sceneNumber === 'string'
        ? node.attrs.sceneNumber.trim() : '';
      const heading = join(plain(number), nodeText(node, false));
      if (heading.text) push({ kind: 'centered', text: heading });
      return;
    }
    switch (type) {
      case 'shot':
        state = 'none';
        lastWasSetting = false;
        if (text.text) push({ kind: 'heading5', text: nodeText(node, false) });
        return;
      case 'castList':
        state = 'none';
        if (text.text) push({ kind: 'para', first: 1, runover: 3, text });
        return;
      case 'character':
        startSpeech(nodeText(node, false));
        return;
      case 'parenthetical': {
        const paren = nodeText(node, false);
        if (state === 'name' && speech) { speech.text = join(speech.text, paren); return; }
        direction(paren);
        return;
      }
      case 'dialogue':
        if (!text.text) return;
        if ((state === 'name' || state === 'dialogue') && speech) {
          speech.text = join(speech.text, text);
        } else {
          flush();
          speech = { kind: 'para', first: 5, runover: 3, text };
        }
        state = 'dialogue';
        return;
      case 'lyrics': {
        const lines = nodeLines(node).filter((l) => l.text);
        if (!lines.length) return;
        if (state === 'name' && speech) {
          speech.text = join(speech.text, lines.shift()!);
          speech.runover = 5;
          flush();
        } else flush();
        for (const line of lines) blocks.push({ kind: 'para', first: 3, runover: 5, text: line });
        state = 'after-direction';
        return;
      }
      case 'transition':
        if (node === lastPrinted && CONCLUSION.test(text.text)) { concludes(text); return; }
        direction(nodeText(node, false));
        return;
      default: {
        // Action, general, custom elements and anything else that prints.
        if (!text.text) return;
        if (node === lastPrinted && CONCLUSION.test(text.text) && text.text.length <= 20) { concludes(text); return; }
        if (dialogueInScene) {
          for (const line of nodeLines(node)) direction(line);
          state = state === 'none' ? 'none' : 'after-direction';
          return;
        }
        flush();
        state = 'none';
        nodeLines(node).filter((l) => l.text).forEach((line, i) => {
          blocks.push({ kind: 'para', first: 1, runover: 1, text: line, blankBefore: i === 0 });
        });
        lastWasSetting = true;
      }
    }
  };
  const concludes = (text: Text) => {
    state = 'none';
    lastWasSetting = false;
    push({ kind: 'centered', text });
  };

  leaves.forEach(visit);
  flush();
  return blocks;
}

const TITLE_FIELDS_CENTERED = ['tpTitle', 'tpCredit', 'tpWrittenBy', 'tpBasedOn'] as const;
const TITLE_FIELDS_LEFT = ['tpDraft', 'tpDraftDate', 'tpContact', 'tpCopyright'] as const;
const CENTERED_FIELDS = new Set(['title', 'credit', 'author', 'basedOn']);

/**
 * The title page's lines: from a custom title page's own lines where the
 * script has one, else from the title page fields.
 */
export function titlePageLines(doc: JSONContent): TitlePageLine[] {
  const nodes = (doc.content ?? []).filter((n) => n.type === 'titlePage');
  if (nodes.some((n) => n.attrs?.tpCustom === true)) {
    return nodes.flatMap((n) => {
      const field = String(n.attrs?.field ?? '');
      const override = n.attrs?.tpAlign;
      const align: TitlePageLine['align'] = override === 'center' || (!override && CENTERED_FIELDS.has(field)) ? 'center' : 'left';
      return nodeLines(n, false).filter((l) => l.text).map((text) => ({ text, align }));
    });
  }
  const attrs = nodes.find((n) => n.attrs?.field === 'title')?.attrs ?? nodes[0]?.attrs;
  if (!attrs) return [];
  const field = (key: string): string[] => (typeof attrs[key] === 'string' ? (attrs[key] as string).split('\n').map((s) => s.trim()).filter(Boolean) : []);
  const lines: TitlePageLine[] = [];
  for (const key of TITLE_FIELDS_CENTERED) {
    if (key === 'tpCredit' && !field('tpWrittenBy').length) continue;
    const values = key === 'tpCredit' && !field(key).length ? ['Written by'] : field(key);
    lines.push(...values.map((v) => ({ text: plain(v), align: 'center' as const })));
  }
  for (const key of TITLE_FIELDS_LEFT) lines.push(...field(key).map((v) => ({ text: plain(v), align: 'left' as const })));
  return lines;
}

/** The title for running heads: the title page's, else the script's name. */
export function scriptTitle(doc: JSONContent, fallback: string): string {
  const nodes = (doc.content ?? []).filter((n) => n.type === 'titlePage');
  const custom = nodes.find((n) => n.attrs?.tpCustom === true && n.attrs?.field === 'title');
  const fromPage = custom ? nodeText(custom, false).text : String(nodes.find((n) => n.attrs?.field === 'title')?.attrs?.tpTitle ?? '').replace(/\s+/g, ' ').trim();
  return fromPage || fallback.trim();
}

export { plain };
