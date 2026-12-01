// ReaderVega - epubunum's reader for Vega Fire TV.

/**
 * Raw DEFLATE (RFC 1951) inflated - a ZIP entry of method 8. Our own (no
 * zlib on Vega's list of libraries), small: the chapters, the package and
 * the SMIL are text of a few hundred KiB at most.
 */

/** A Huffman table: how many codes of each length, the symbols in code order. */
interface Huffman {
  /** counts[n] = how many codes are n bits long (0 - 15). */
  counts: Uint16Array;
  /** The symbols, sorted by code. */
  symbols: Uint16Array;
}

/** Length codes 257 - 285: the base lengths. */
const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
/** Length codes 257 - 285: their extra bits. */
const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
/** Distance codes 0 - 29: the base distances. */
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577,
];
/** Distance codes 0 - 29: their extra bits. */
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
/** The order the code-length code's lengths come in. */
const CLEN_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/**
 * A Huffman table from code lengths.
 * @param lengths each symbol's code length (0 = unused).
 * @returns the table.
 */
function huffman(lengths: ArrayLike<number>): Huffman {
  const counts = new Uint16Array(16);
  for (let i = 0; i < lengths.length; i++) {
    counts[lengths[i]]++;
  }
  counts[0] = 0;
  const offsets = new Uint16Array(16);
  for (let n = 1; n < 16; n++) {
    offsets[n] = offsets[n - 1] + counts[n - 1];
  }
  const symbols = new Uint16Array(lengths.length);
  for (let i = 0; i < lengths.length; i++) {
    if (lengths[i] !== 0) {
      symbols[offsets[lengths[i]]++] = i;
    }
  }
  return {counts, symbols};
}

/** The fixed tables (block type 1), made once. */
let fixedTables: [Huffman, Huffman] | null = null;

/**
 * The fixed literal / length and distance tables.
 * @returns both.
 */
function fixed(): [Huffman, Huffman] {
  if (!fixedTables) {
    const l = new Uint8Array(288);
    l.fill(8, 0, 144);
    l.fill(9, 144, 256);
    l.fill(7, 256, 280);
    l.fill(8, 280, 288);
    const d = new Uint8Array(30);
    d.fill(5);
    fixedTables = [huffman(l), huffman(d)];
  }
  return fixedTables;
}

/**
 * Raw DEFLATE data inflated.
 * @param input the deflated bytes.
 * @param size the size once inflated (the ZIP's; the output grows if it is wrong).
 * @returns the bytes.
 */
export function inflate(input: Uint8Array, size: number): Uint8Array {
  let out = new Uint8Array(Math.max(size, 1024));
  let outAt = 0;
  let inAt = 0;
  let bits = 0;
  let bitCount = 0;

  /** Room for n more bytes. */
  const room = (n: number) => {
    if (outAt + n > out.length) {
      const bigger = new Uint8Array(Math.max(out.length * 2, outAt + n));
      bigger.set(out.subarray(0, outAt));
      out = bigger;
    }
  };
  /** n bits (LSB first). */
  const need = (n: number): number => {
    while (bitCount < n) {
      if (inAt >= input.length) {
        throw new Error('inflate: the data ends too soon');
      }
      bits |= input[inAt++] << bitCount;
      bitCount += 8;
    }
    const v = bits & ((1 << n) - 1);
    bits >>>= n;
    bitCount -= n;
    return v;
  };
  /** One symbol by a table (canonical codes, read a bit at a time). */
  const decode = (h: Huffman): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      code |= need(1);
      const count = h.counts[len];
      if (code - count < first) {
        return h.symbols[index + (code - first)];
      }
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error('inflate: a bad code');
  };

  let last = 0;
  while (!last) {
    last = need(1);
    const type = need(2);
    if (type === 0) {
      // stored: to a byte, LEN, NLEN, the bytes
      bits = 0;
      bitCount = 0;
      if (inAt + 4 > input.length) {
        throw new Error('inflate: the data ends too soon');
      }
      const len = input[inAt] | (input[inAt + 1] << 8);
      inAt += 4;
      if (inAt + len > input.length) {
        throw new Error('inflate: the data ends too soon');
      }
      room(len);
      out.set(input.subarray(inAt, inAt + len), outAt);
      outAt += len;
      inAt += len;
      continue;
    }
    let lit: Huffman;
    let dist: Huffman;
    if (type === 1) {
      [lit, dist] = fixed();
    } else if (type === 2) {
      const hlit = need(5) + 257;
      const hdist = need(5) + 1;
      const hclen = need(4) + 4;
      const clens = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) {
        clens[CLEN_ORDER[i]] = need(3);
      }
      const clen = huffman(clens);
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
            repeat = 3 + need(2);
          } else if (sym === 17) {
            repeat = 3 + need(3);
          } else {
            repeat = 11 + need(7);
          }
          if (i + repeat > hlit + hdist) {
            throw new Error('inflate: too many lengths');
          }
          lengths.fill(value, i, i + repeat);
          i += repeat;
        }
      }
      lit = huffman(lengths.subarray(0, hlit));
      dist = huffman(lengths.subarray(hlit));
    } else {
      throw new Error('inflate: a bad block type');
    }
    for (;;) {
      const sym = decode(lit);
      if (sym < 256) {
        room(1);
        out[outAt++] = sym;
      } else if (sym === 256) {
        break;
      } else {
        const li = sym - 257;
        if (li >= 29) {
          throw new Error('inflate: a bad length');
        }
        const len = LENGTH_BASE[li] + need(LENGTH_EXTRA[li]);
        const di = decode(dist);
        if (di >= 30) {
          throw new Error('inflate: a bad distance');
        }
        const d = DIST_BASE[di] + need(DIST_EXTRA[di]);
        if (d > outAt) {
          throw new Error('inflate: a distance too far back');
        }
        room(len);
        for (let k = 0; k < len; k++) {
          out[outAt] = out[outAt - d];
          outAt++;
        }
      }
    }
  }
  return out.subarray(0, outAt);
}
