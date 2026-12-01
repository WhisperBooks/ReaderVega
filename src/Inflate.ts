// ReaderVega - epubunum's reader for Vega Fire TV.

/**
 * Raw DEFLATE (RFC 1951) inflated - a ZIP entry of method 8. Our own (no
 * zlib on Vega's list of libraries). TABLE-DRIVEN since zip 44: each
 * Huffman table is a lookup of all its codes at once (one look per symbol,
 * not a bit at a time), the bit buffer in local variables - zip 43's crash:
 * the bit-at-a-time version ran ~130 KB/s on the stick (a 619 KB cover in
 * 4.6 s), and a word-by-word book's SMIL of a few MB held the JavaScript
 * thread past Vega's 8 s watchdog. And IN SLICES: the thread given back
 * every 40 ms (Slicer).
 */

import {Slicer} from './Slice';

/** Length codes 257 - 285: the base lengths. */
const LENGTH_BASE = new Uint16Array([
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
]);
/** Length codes 257 - 285: their extra bits. */
const LENGTH_EXTRA = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
/** Distance codes 0 - 29: the base distances. */
const DIST_BASE = new Uint16Array([
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577,
]);
/** Distance codes 0 - 29: their extra bits. */
const DIST_EXTRA = new Uint8Array([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]);
/** The order the code-length code's lengths come in. */
const CLEN_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/**
 * A Huffman lookup: for every value of its longest code's bits (read LSB
 * first, as DEFLATE stores them), the symbol and its code's length.
 */
interface Lookup {
  /** entry = symbol << 4 | length (0 = no code there). */
  table: Int32Array;
  /** The longest code, bits. */
  bits: number;
}

/**
 * A lookup from code lengths (canonical codes).
 * @param lengths each symbol's code length (0 = unused).
 * @returns the lookup.
 */
function lookup(lengths: ArrayLike<number>): Lookup {
  let max = 0;
  const counts = new Uint16Array(16);
  for (let i = 0; i < lengths.length; i++) {
    const n = lengths[i];
    counts[n]++;
    if (n > max) {
      max = n;
    }
  }
  counts[0] = 0;
  const bits = Math.max(max, 1);
  const table = new Int32Array(1 << bits);
  const next = new Uint16Array(16);
  let code = 0;
  for (let n = 1; n < 16; n++) {
    code = (code + counts[n - 1]) << 1;
    next[n] = code;
  }
  for (let sym = 0; sym < lengths.length; sym++) {
    const len = lengths[sym];
    if (len === 0) {
      continue;
    }
    // the code's bits reversed (a Huffman code is sent MSB first into an LSB-first stream)
    let c = next[len]++;
    let r = 0;
    for (let k = 0; k < len; k++) {
      r = (r << 1) | (c & 1);
      c >>>= 1;
    }
    const entry = (sym << 4) | len;
    for (let j = r; j < table.length; j += 1 << len) {
      table[j] = entry;
    }
  }
  return {table, bits};
}

/** The fixed tables (block type 1), made once. */
let fixedTables: [Lookup, Lookup] | null = null;

/**
 * The fixed literal / length and distance lookups.
 * @returns both.
 */
function fixed(): [Lookup, Lookup] {
  if (!fixedTables) {
    const l = new Uint8Array(288);
    l.fill(8, 0, 144);
    l.fill(9, 144, 256);
    l.fill(7, 256, 280);
    l.fill(8, 280, 288);
    const d = new Uint8Array(30);
    d.fill(5);
    fixedTables = [lookup(l), lookup(d)];
  }
  return fixedTables;
}

/**
 * Raw DEFLATE data inflated, in slices (the thread given back every 40 ms).
 * @param input the deflated bytes.
 * @param size the size once inflated (the ZIP's; the output grows if it is wrong).
 * @param slicer the work's clock (a new one when not given).
 * @returns the bytes.
 */
export async function inflate(input: Uint8Array, size: number, slicer: Slicer = new Slicer()): Promise<Uint8Array> {
  let out = new Uint8Array(Math.max(size, 1024));
  let outAt = 0;
  let inAt = 0;
  // the bit buffer: up to 32 bits, LSB first
  let bits = 0;
  let count = 0;
  const inLength = input.length;

  /**
   * Makes the buffer hold at least n bits (past the end: zeros - caught by
   * the end checks).
   * @param n bits wanted (up to 24).
   */
  const fill = (n: number) => {
    while (count < n) {
      bits |= (inAt < inLength ? input[inAt] : 0) << count;
      inAt++;
      count += 8;
    }
  };
  /**
   * n bits taken from the buffer.
   * @param n bits (0 - 16).
   * @returns their value.
   */
  const take = (n: number): number => {
    if (n === 0) {
      return 0;
    }
    fill(n);
    const v = bits & ((1 << n) - 1);
    bits >>>= n;
    count -= n;
    return v;
  };
  /**
   * One symbol by a lookup.
   * @param h the lookup.
   * @returns the symbol.
   */
  const decode = (h: Lookup): number => {
    fill(h.bits);
    const entry = h.table[bits & ((1 << h.bits) - 1)];
    const len = entry & 15;
    if (len === 0) {
      throw new Error('inflate: a bad code');
    }
    bits >>>= len;
    count -= len;
    return entry >> 4;
  };
  /**
   * Room for n more bytes.
   * @param n bytes.
   */
  const room = (n: number) => {
    if (outAt + n > out.length) {
      const bigger = new Uint8Array(Math.max(out.length * 2, outAt + n));
      bigger.set(out.subarray(0, outAt));
      out = bigger;
    }
  };

  let last = 0;
  while (!last) {
    last = take(1);
    const type = take(2);
    if (type === 0) {
      // stored: to a byte boundary, LEN, NLEN, the bytes (the buffer's whole bytes given back)
      const drop = count & 7;
      bits >>>= drop;
      count -= drop;
      inAt -= count >> 3;
      bits = 0;
      count = 0;
      if (inAt + 4 > inLength) {
        throw new Error('inflate: the data ends too soon');
      }
      const len = input[inAt] | (input[inAt + 1] << 8);
      inAt += 4;
      if (inAt + len > inLength) {
        throw new Error('inflate: the data ends too soon');
      }
      room(len);
      out.set(input.subarray(inAt, inAt + len), outAt);
      outAt += len;
      inAt += len;
      continue;
    }
    let lit: Lookup;
    let dist: Lookup;
    if (type === 1) {
      [lit, dist] = fixed();
    } else if (type === 2) {
      const hlit = take(5) + 257;
      const hdist = take(5) + 1;
      const hclen = take(4) + 4;
      const clens = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) {
        clens[CLEN_ORDER[i]] = take(3);
      }
      const clen = lookup(clens);
      const lengths = new Uint8Array(hlit + hdist);
      let i = 0;
      while (i < hlit + hdist) {
        const sym = decode(clen);
        if (sym < 16) {
          lengths[i++] = sym;
        } else {
          let repeat = 0;
          let value = 0;
          if (sym === 16) {
            if (i === 0) {
              throw new Error('inflate: a repeat with nothing before');
            }
            value = lengths[i - 1];
            repeat = 3 + take(2);
          } else if (sym === 17) {
            repeat = 3 + take(3);
          } else {
            repeat = 11 + take(7);
          }
          if (i + repeat > hlit + hdist) {
            throw new Error('inflate: too many lengths');
          }
          lengths.fill(value, i, i + repeat);
          i += repeat;
        }
      }
      lit = lookup(lengths.subarray(0, hlit));
      dist = lookup(lengths.subarray(hlit));
    } else {
      throw new Error('inflate: a bad block type');
    }
    const litTable = lit.table;
    const litBits = lit.bits;
    const litMask = (1 << litBits) - 1;
    for (;;) {
      if (slicer.due()) {
        await slicer.pause();
      }
      if (inAt > inLength + 4) {
        throw new Error('inflate: the data ends too soon');
      }
      // one literal / length symbol, inline (the hot path)
      while (count < litBits) {
        bits |= (inAt < inLength ? input[inAt] : 0) << count;
        inAt++;
        count += 8;
      }
      const entry = litTable[bits & litMask];
      const elen = entry & 15;
      if (elen === 0) {
        throw new Error('inflate: a bad code');
      }
      bits >>>= elen;
      count -= elen;
      const sym = entry >> 4;
      if (sym < 256) {
        if (outAt >= out.length) {
          room(1);
        }
        out[outAt++] = sym;
      } else if (sym === 256) {
        break;
      } else {
        const li = sym - 257;
        if (li >= 29) {
          throw new Error('inflate: a bad length');
        }
        const len = LENGTH_BASE[li] + take(LENGTH_EXTRA[li]);
        const di = decode(dist);
        if (di >= 30) {
          throw new Error('inflate: a bad distance');
        }
        const d = DIST_BASE[di] + take(DIST_EXTRA[di]);
        if (d > outAt) {
          throw new Error('inflate: a distance too far back');
        }
        room(len);
        if (d >= len) {
          out.copyWithin(outAt, outAt - d, outAt - d + len);
          outAt += len;
        } else {
          for (let k = 0; k < len; k++) {
            out[outAt] = out[outAt - d];
            outAt++;
          }
        }
      }
    }
  }
  if (inAt - (count >> 3) > inLength) {
    throw new Error('inflate: the data ends too soon');
  }
  return out.subarray(0, outAt);
}
