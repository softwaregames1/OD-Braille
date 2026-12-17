import { describe, expect, it } from 'vitest';
import { TYPEFORM, liblouisVersion, translate } from './louis';

const tf = (text: string, form: number) => Array.from(text, () => form);

describe('liblouis (WebAssembly)', () => {
  it('loads the pinned liblouis', async () => {
    expect(await liblouisVersion()).toBe('3.40.0');
  });

  it('writes contracted UEB (grade 2) in Braille ASCII', async () => {
    const [heading, line] = await translate([{ text: 'INT. KITCHEN - NIGHT' }, { text: 'The knowledge of the world, 1234!' }], 2);
    expect(heading).toBe(",,,9T4 KIT*5 - NI<T,'");
    expect(line).toBe(',! K ( ! _W1 #ABCD6');
  });

  it('writes uncontracted UEB (grade 1)', async () => {
    const [line] = await translate([{ text: 'The knowledge of the world' }], 1);
    expect(line).toBe(',THE KNOWLEDGE OF THE WORLD');
  });

  it('marks emphasis and transcriber\'s notes from the typeform', async () => {
    const text = 'Did you hear that?';
    const typeform = [...tf('Did you hear ', 0), ...tf('that', TYPEFORM.italic), 0];
    const [italic, note] = await translate([{ text, typeform }, { text: 'Solo', typeform: tf('Solo', TYPEFORM.transcriberNote) }], 2);
    expect(italic).toBe(',DID Y HE> .1T.\'8');
    expect(note).toBe('@.<,SOLO@.>');
  });

  it('handles text longer than its first output buffer', async () => {
    const long = Array.from({ length: 4000 }, () => '#1 (x)').join(' ');
    const [out] = await translate([{ text: long }], 1);
    expect(out.length).toBeGreaterThan(long.length);
  });

  it('rejects a typeform that does not match the text', async () => {
    await expect(translate([{ text: 'abc', typeform: [0] }], 2)).rejects.toThrow(/typeform/);
  });
});
