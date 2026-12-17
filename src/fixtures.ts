/** A short script exercising every element the exporter maps. Shared by the tests. */
import type { JSONContent } from '@tiptap/core';

const t = (text: string, marks?: string[]): JSONContent => ({ type: 'text', text, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) });
const el = (type: string, ...content: (string | JSONContent)[]): JSONContent => ({
  type,
  content: content.map((c) => (typeof c === 'string' ? t(c) : c)),
});
export const BR: JSONContent = { type: 'hardBreak' };
export { el, t };

export const sampleScript: JSONContent = {
  type: 'doc',
  content: [
    { type: 'titlePage', attrs: { field: 'title', tpTitle: 'The Knowledge', tpWrittenBy: 'Sam Writer', tpDraft: 'First draft', tpContact: 'sam@example.com' } },
    el('sceneHeading', 'INT. KITCHEN - NIGHT'),
    el('action', 'Rain on the window. MAYA, 30s, reads by candlelight.'),
    el('character', 'MAYA'),
    el('parenthetical', '(quietly)'),
    el('dialogue', 'Did you hear ', t('that', ['italic']), '?'),
    el('parenthetical', '(beat)'),
    el('dialogue', 'Something is out there.'),
    el('action', 'The door creaks open.'),
    el('character', 'TOM (O.S.)'),
    el('dialogue', "It's only me."),
    { type: 'dualDialogue', content: [
      { type: 'dualDialogueColumn', content: [el('character', 'MAYA'), el('dialogue', 'Tom!')] },
      { type: 'dualDialogueColumn', content: [el('character', 'TOM'), el('dialogue', 'Maya!')] },
    ] },
    el('character', 'MAYA'),
    el('lyrics', 'Out in the rain', BR, 'we wait for the light'),
    el('note', 'Not printed'),
    el('transition', 'CUT TO:'),
    { type: 'sceneHeading', attrs: { sceneNumber: '2' }, content: [t('EXT. GARDEN - CONTINUOUS')] },
    el('action', 'THE END'),
  ],
};
