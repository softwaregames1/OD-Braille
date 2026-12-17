import { describe, expect, it } from 'vitest';
import { BR, el, sampleScript, t } from './fixtures';
import { TYPEFORM } from './louis';
import { scriptBlocks, scriptTitle, titlePageLines, type PrintBlock } from './script';

const describeBlock = (b: PrintBlock) =>
  b.kind === 'blank' ? 'blank' : b.kind === 'para' ? `${b.first}-${b.runover}${b.blankBefore ? '+' : ''} ${b.text.text}` : `${b.kind} ${b.text.text}`;

describe('BANA play format', () => {
  const blocks = scriptBlocks(sampleScript, { sceneNumbers: true });

  it('maps each element to its BANA format', () => {
    expect(blocks.map(describeBlock)).toEqual([
      'centered INT. KITCHEN - NIGHT',
      '1-1+ Rain on the window. MAYA, 30s, reads by candlelight.',
      'blank',
      '1-3 MAYA (quietly) Did you hear that?',
      '7-7 (beat)',
      '5-3 Something is out there.',
      '7-7 The door creaks open.',
      "1-3 TOM (O.S.) It's only me.",
      '7-5 MAYA and TOM together',
      '1-3 MAYA Tom!',
      '1-3 TOM Maya!',
      '7-5 Solo',
      '1-5 MAYA Out in the rain',
      '3-5 we wait for the light',
      '7-7 CUT TO:',
      'centered 2 EXT. GARDEN - CONTINUOUS',
      'centered THE END',
    ]);
  });

  it('keeps emphasis in dialogue but not on names or directions', () => {
    const speech = blocks[3];
    if (speech.kind !== 'para') throw new Error('expected a paragraph');
    const at = speech.text.text.indexOf('that');
    expect(speech.text.typeform[at]).toBe(TYPEFORM.italic);
    expect(speech.text.typeform.slice(0, 4)).toEqual([0, 0, 0, 0]);
    const note = blocks[8];
    if (note.kind !== 'para') throw new Error('expected a paragraph');
    expect(note.text.typeform.every((f) => f === TYPEFORM.transcriberNote)).toBe(true);
  });

  it('leaves scene numbers out when asked', () => {
    const plain = scriptBlocks(sampleScript, { sceneNumbers: false });
    expect(plain.map(describeBlock)).toContain('centered EXT. GARDEN - CONTINUOUS');
  });

  it('puts each line of a multi-line setting in its own paragraph', () => {
    const doc = { type: 'doc', content: [el('sceneHeading', 'INT. A - DAY'), el('action', 'One.', BR, 'Two.')] };
    expect(scriptBlocks(doc, { sceneNumbers: true }).map(describeBlock)).toEqual(['centered INT. A - DAY', '1-1+ One.', '1-1 Two.']);
  });

  it('joins a speech split over several dialogue elements', () => {
    const doc = { type: 'doc', content: [el('character', 'A'), el('dialogue', 'One.'), el('dialogue', 'Two.')] };
    expect(scriptBlocks(doc, { sceneNumbers: true }).map(describeBlock)).toEqual(['1-3 A One. Two.']);
  });

  it('starts a new setting after each scene heading', () => {
    const doc = { type: 'doc', content: [
      el('character', 'A'), el('dialogue', 'Hi.'), el('sceneHeading', 'EXT. B - DAY'), el('action', 'Wind.'),
    ] };
    expect(scriptBlocks(doc, { sceneNumbers: true }).map(describeBlock)).toEqual(['1-3 A Hi.', 'centered EXT. B - DAY', '1-1+ Wind.']);
  });

  it('collapses runs of spaces', () => {
    const doc = { type: 'doc', content: [el('action', '  Two   spaces ', t('here', ['bold']))] };
    const [block] = scriptBlocks(doc, { sceneNumbers: true });
    expect(describeBlock(block)).toBe('1-1+ Two spaces here');
  });
});

describe('title page', () => {
  it('reads the title page fields', () => {
    expect(titlePageLines(sampleScript).map((l) => `${l.align} ${l.text.text}`)).toEqual([
      'center The Knowledge', 'center Written by', 'center Sam Writer', 'left First draft', 'left sam@example.com',
    ]);
    expect(scriptTitle(sampleScript, 'file name')).toBe('The Knowledge');
  });

  it('reads a custom title page line by line', () => {
    const doc = { type: 'doc', content: [
      { type: 'titlePage', attrs: { field: 'title', tpCustom: true }, content: [t('MY SCRIPT')] },
      { type: 'titlePage', attrs: { field: 'contact', tpCustom: true }, content: [t('Agent'), BR, t('555 0100')] },
    ] };
    expect(titlePageLines(doc).map((l) => `${l.align} ${l.text.text}`)).toEqual(['center MY SCRIPT', 'left Agent', 'left 555 0100']);
    expect(scriptTitle(doc, 'x')).toBe('MY SCRIPT');
  });

  it('falls back to the script name', () => {
    expect(scriptTitle({ type: 'doc', content: [] }, 'Pilot')).toBe('Pilot');
  });
});
