// ReaderVega - epubunum's reader for Vega Fire TV.

import {Slicer} from './Slice';

/** Reads bytes anywhere in a book: at offset, length bytes (fewer only at its end). */
export type ReadAt = (offset: number, length: number) => Promise<Uint8Array>;

/** One file in the ZIP. */
export interface ZipEntry {
  /** Its name in the ZIP ("OEBPS/content.opf"). */
  name: string;
  /** 0 stored, 8 deflated. */
  method: number;
  /** Bit 0 = encrypted (ZIP encryption). */
  flags: number;
  /** Its bytes in the ZIP. */
  compressedSize: number;
  /** Its bytes once read. */
  size: number;
  /** Where its local header is. */
  headerOffset: number;
}

/**
 * A little-endian 16-bit value.
 * @param data the bytes.
 * @param at where.
 * @returns the value.
 */
function u16(data: Uint8Array, at: number): number {
  return data[at] | (data[at + 1] << 8);
}

/**
 * A little-endian 32-bit value (unsigned).
 * @param data the bytes.
 * @param at where.
 * @returns the value.
 */
function u32(data: Uint8Array, at: number): number {
  return (data[at] | (data[at + 1] << 8) | (data[at + 2] << 16)) + data[at + 3] * 0x1000000;
}

/**
 * Bytes as UTF-8 text: decoded into UTF-16 code units, the string made 4096
 * at a time (zip 44: the character-at-a-time string took as long as the
 * XML's parse). A bad sequence gives U+FFFD.
 * @param data the bytes.
 * @param slicer when given, the thread is given back as the work goes (long texts).
 * @returns the text.
 */
async function decodeUtf8(data: Uint8Array, slicer: Slicer | null): Promise<string> {
  const units = new Uint16Array(data.length);
  let n = 0;
  let i = 0;
  const len = data.length;
  while (i < len) {
    if (slicer && (i & 0x3fff) === 0 && slicer.dueNow()) {
      await slicer.pause();
    }
    const c = data[i++];
    if (c < 0x80) {
      units[n++] = c;
    } else if (c >= 0xc0 && c < 0xe0 && i < len) {
      units[n++] = ((c & 0x1f) << 6) | (data[i++] & 0x3f);
    } else if (c >= 0xe0 && c < 0xf0 && i + 1 < len) {
      units[n++] = ((c & 0x0f) << 12) | ((data[i] & 0x3f) << 6) | (data[i + 1] & 0x3f);
      i += 2;
    } else if (c >= 0xf0 && c < 0xf8 && i + 2 < len) {
      const cp = (((c & 0x07) << 18) | ((data[i] & 0x3f) << 12) | ((data[i + 1] & 0x3f) << 6) | (data[i + 2] & 0x3f)) - 0x10000;
      i += 3;
      units[n++] = 0xd800 + (cp >> 10);
      units[n++] = 0xdc00 + (cp & 0x3ff);
    } else {
      units[n++] = 0xfffd;
    }
  }
  const parts: string[] = [];
  for (let at = 0; at < n; at += 4096) {
    parts.push(String.fromCharCode.apply(null, units.subarray(at, Math.min(at + 4096, n)) as unknown as number[]));
    if (slicer && slicer.dueNow()) {
      await slicer.pause();
    }
  }
  return parts.join('');
}

/**
 * Bytes as UTF-8 text (names in the ZIP - short).
 * @param data the bytes.
 * @returns the text.
 */
export function utf8(data: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < data.length) {
    const c = data[i++];
    if (c < 0x80) {
      out += String.fromCharCode(c);
    } else if (c >= 0xc0 && c < 0xe0) {
      out += String.fromCharCode(((c & 0x1f) << 6) | (data[i++] & 0x3f));
    } else if (c >= 0xe0 && c < 0xf0) {
      out += String.fromCharCode(((c & 0x0f) << 12) | ((data[i++] & 0x3f) << 6) | (data[i++] & 0x3f));
    } else {
      const cp = ((c & 0x07) << 18) | ((data[i++] & 0x3f) << 12) | ((data[i++] & 0x3f) << 6) | (data[i++] & 0x3f);
      out += String.fromCodePoint(cp);
    }
  }
  return out;
}

/**
 * Bytes as UTF-8 text, in slices (a file's text - may be MBs).
 * @param data the bytes.
 * @param slicer the work's clock.
 * @returns the text.
 */
export function utf8Long(data: Uint8Array, slicer: Slicer): Promise<string> {
  return decodeUtf8(data, slicer);
}

/**
 * An EPUB's ZIP directory read from its end (the last 64 KiB + 22 bytes),
 * as ReaderTVOS's ZipArchive. No ZIP64.
 * @param size the book's size.
 * @param readAt reads its bytes.
 * @returns the entries, by name.
 */
export async function readZipDirectory(size: number, readAt: ReadAt): Promise<Map<string, ZipEntry>> {
  const tailLength = Math.min(size, 65557);
  const tailStart = size - tailLength;
  const tail = await readAt(tailStart, tailLength);
  if (tail.length < 22) {
    throw new Error('not a ZIP (too short)');
  }
  let end = -1;
  for (let at = tail.length - 22; at >= 0; at--) {
    if (u32(tail, at) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) {
    throw new Error('not a ZIP (no end record)');
  }
  const count = u16(tail, end + 10);
  const dirSize = u32(tail, end + 12);
  const dirOffset = u32(tail, end + 16);
  if (dirOffset === 0xffffffff || count === 0xffff) {
    throw new Error('a ZIP64 book (4 GB or more) - not read here');
  }
  let dir: Uint8Array;
  if (dirOffset >= tailStart && dirOffset + dirSize <= size) {
    const from = dirOffset - tailStart;
    dir = tail.subarray(from, Math.min(from + dirSize, tail.length));
  } else {
    dir = await readAt(dirOffset, dirSize);
  }
  const found = new Map<string, ZipEntry>();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > dir.length || u32(dir, p) !== 0x02014b50) {
      break;
    }
    const nameLength = u16(dir, p + 28);
    const extraLength = u16(dir, p + 30);
    const commentLength = u16(dir, p + 32);
    if (p + 46 + nameLength > dir.length) {
      break;
    }
    const name = utf8(dir.subarray(p + 46, p + 46 + nameLength));
    found.set(name, {
      name,
      flags: u16(dir, p + 8),
      method: u16(dir, p + 10),
      compressedSize: u32(dir, p + 20),
      size: u32(dir, p + 24),
      headerOffset: u32(dir, p + 42),
    });
    p += 46 + nameLength + extraLength + commentLength;
  }
  return found;
}

/**
 * Where an entry's own bytes lie in the book (after its local header).
 * @param entry the entry.
 * @param readAt reads the book's bytes.
 * @returns the offset.
 */
export async function zipDataOffset(entry: ZipEntry, readAt: ReadAt): Promise<number> {
  const header = await readAt(entry.headerOffset, 30);
  if (header.length !== 30 || u32(header, 0) !== 0x04034b50) {
    throw new Error(entry.name + ': no local header');
  }
  return entry.headerOffset + 30 + u16(header, 26) + u16(header, 28);
}
