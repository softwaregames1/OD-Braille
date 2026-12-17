/** The parts of the Emscripten module scripts/build-liblouis.sh exports that OD Braille uses. */
export interface LiblouisModule {
  HEAPU8: Uint8Array;
  HEAPU16: Uint16Array;
  HEAPU32: Uint32Array;
  HEAP32: Int32Array;
  UTF8ToString(ptr: number): string;
  _malloc(size: number): number;
  _free(ptr: number): void;
  _lou_version(): number;
  _lou_free(): void;
  _lou_translateString(
    tableList: number, inbuf: number, inlen: number, outbuf: number, outlen: number,
    typeform: number, spacing: number, mode: number,
  ): number;
}

export default function createLiblouis(options?: Record<string, unknown>): Promise<LiblouisModule>;
