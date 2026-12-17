/**
 * liblouis, compiled to WebAssembly (vendor/liblouis, scripts/build-liblouis.sh).
 *
 * liblouis is LGPL-2.1+. It stays a separate module here: loaded only when the
 * writer exports braille, never linked into OpenDraft's own (MIT) code, and
 * rebuilt from source by the script above.
 *
 * The module is built with UCS-4 widechars, so text goes in and out as Unicode
 * code points, one 32-bit unit each.
 */
import type { LiblouisModule } from '../vendor/liblouis/liblouis.mjs';
/** Unified English Braille: 1 uncontracted, 2 contracted. */
export type Grade = 1 | 2;

/** liblouis typeform bits, in the order en-ueb-g1.ctb declares its emphasis classes. */
export const TYPEFORM = {
  italic: 0x0001,
  underline: 0x0002,
  bold: 0x0004,
  /** UEB transcriber's note indicators (emphclass transnote). */
  transcriberNote: 0x0010,
} as const;

export interface LouisInput {
  text: string;
  /** One typeform per code point of `text`; absent means plain text. */
  typeform?: number[];
}

/** North American Braille ASCII for the output, then the UEB table for the grade. */
export function tableList(grade: Grade): string {
  return `/tables/en-us-brf.dis,/tables/${grade === 1 ? 'en-ueb-g1.ctb' : 'en-ueb-g2.ctb'}`;
}

let loading: Promise<LiblouisModule> | null = null;

function load(): Promise<LiblouisModule> {
  loading ??= import('../vendor/liblouis/liblouis.mjs')
    .then(({ default: createLiblouis }) => createLiblouis({ print: () => {}, printErr: (line: string) => console.warn('[od-braille] liblouis:', line) }))
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}

export async function liblouisVersion(): Promise<string> {
  const lou = await load();
  return lou.UTF8ToString(lou._lou_version());
}

/**
 * Translate each input to braille, in Braille ASCII (the characters of a .brf
 * file). Throws if liblouis cannot load its tables or translate a string.
 */
export async function translate(inputs: readonly LouisInput[], grade: Grade): Promise<string[]> {
  const lou = await load();
  const tables = new TextEncoder().encode(`${tableList(grade)}\0`);
  const tablePtr = lou._malloc(tables.length);
  lou.HEAPU8.set(tables, tablePtr);
  const lengths = lou._malloc(8);
  try {
    return inputs.map((input) => translateOne(lou, tablePtr, lengths, input));
  } finally {
    lou._free(lengths);
    lou._free(tablePtr);
  }
}

function translateOne(lou: LiblouisModule, tablePtr: number, lengths: number, input: LouisInput): string {
  const codePoints = Array.from(input.text, (ch) => ch.codePointAt(0)!);
  if (!codePoints.length) return '';
  if (input.typeform && input.typeform.length !== codePoints.length) {
    throw new Error('typeform length does not match the text');
  }
  // Contractions only shorten text; indicators lengthen it. Grow and retry if it was not enough.
  for (let room = codePoints.length * 2 + 64; ; room *= 2) {
    const inPtr = lou._malloc(codePoints.length * 4);
    const outPtr = lou._malloc(room * 4);
    // liblouis reads typeform for the input and writes it back for the output, so it needs `room` slots.
    const typePtr = input.typeform ? lou._malloc(room * 2) : 0;
    try {
      lou.HEAPU32.set(codePoints, inPtr >> 2);
      if (typePtr) {
        lou.HEAPU16.fill(0, typePtr >> 1, (typePtr >> 1) + room);
        lou.HEAPU16.set(input.typeform!, typePtr >> 1);
      }
      lou.HEAP32[lengths >> 2] = codePoints.length;
      lou.HEAP32[(lengths >> 2) + 1] = room;
      const ok = lou._lou_translateString(tablePtr, inPtr, lengths, outPtr, lengths + 4, typePtr, 0, 0);
      if (!ok) throw new Error('liblouis could not translate the text (its tables did not load)');
      const consumed = lou.HEAP32[lengths >> 2];
      const produced = lou.HEAP32[(lengths >> 2) + 1];
      if (consumed < codePoints.length || produced >= room) continue;
      return fromCodePoints(lou.HEAPU32.subarray(outPtr >> 2, (outPtr >> 2) + produced));
    } finally {
      if (typePtr) lou._free(typePtr);
      lou._free(outPtr);
      lou._free(inPtr);
    }
  }
}

/** Code points to a string, in slices small enough to pass as arguments. */
function fromCodePoints(units: Uint32Array): string {
  let out = '';
  for (let i = 0; i < units.length; i += 8192) out += String.fromCodePoint(...units.subarray(i, i + 8192));
  return out;
}
