// ReaderVega - epubunum's reader for Vega Fire TV.

import {inflate} from './Inflate';
import {Slicer} from './Slice';
import {decodeEntities, localName, readXml} from './Xml';
import {readZipDirectory, ReadAt, utf8, utf8Long, ZipEntry} from './Zip';

/**
 * A streamed EPUB, as ReaderTVOS's ZipArchive + EpubPackage + XHTMLText +
 * MediaOverlay: nothing kept on the stick - the ZIP's directory, then each
 * file read by range when it is wanted (BookManager's /book), the audio
 * played where it lies (/slice).
 */

/** One item of the manifest. */
export interface EpubItem {
  /** Its id. */
  id: string;
  /** Its path in the ZIP. */
  path: string;
  /** Its media type. */
  mediaType: string;
  /** Its properties ("nav", "cover-image"). */
  properties: string;
  /** Its media overlay's item id ('' = none). */
  mediaOverlay: string;
}

/** A chapter: a spine document and its media overlay. */
export interface Chapter {
  /** The XHTML's path in the ZIP. */
  path: string;
  /** The SMIL's path ('' = none). */
  overlay: string;
}

/** The package as the reader needs it. */
export interface EpubPackage {
  /** The OPF's path. */
  opfPath: string;
  /** dc:title. */
  title: string;
  /** dc:creator, the first. */
  author: string;
  /** dc:identifier, the unique one. */
  identifier: string;
  /** The manifest, by id. */
  items: Map<string, EpubItem>;
  /** The reading order: XHTML documents with their overlays. */
  chapters: Chapter[];
  /** EPUB 3's navigation document's path ('' = none). */
  navPath: string;
  /** EPUB 2's NCX's path ('' = none). */
  ncxPath: string;
  /** The cover picture's path ('' = none found). */
  coverPath: string;
  /** Which rule found it: "cover-image", "meta cover", "by name" ('' = none). */
  coverHow: string;
}

/** One entry of a book's contents. */
export interface TocEntry {
  /** Its title. */
  title: string;
  /** The document it points at, its path in the ZIP. */
  path: string;
  /** The element it points at ('' = the document's start). */
  fragment: string;
  /** Its depth (0 = the top). */
  level: number;
}

/** A piece of a block's text and the ids of the elements around it. */
export interface Segment {
  /** The text (white space made single). */
  text: string;
  /** Every enclosing element's id, the nearest first. */
  ids: string[];
}

/** A block of a chapter: a heading, a paragraph, a note. */
export interface Block {
  /** Its place in the chapter. */
  id: number;
  /** 'h' a heading, 'p' a paragraph, 'n' a note. */
  kind: 'h' | 'p' | 'n';
  /** A heading's level (1 - 6; 0 otherwise). */
  level: number;
  /** Its text. */
  segments: Segment[];
}

/** One clip of a media overlay. */
export interface Clip {
  /** The id of the text it reads. */
  textId: string;
  /** The audio's path in the ZIP. */
  audio: string;
  /** Its start in the audio, seconds. */
  begin: number;
  /** Its end, seconds. */
  end: number;
}

/**
 * The folder part of a path ("OEBPS/" of "OEBPS/content.opf").
 * @param path the path.
 * @returns the folder with its "/", or ''.
 */
export function folderOf(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? '' : path.slice(0, slash + 1);
}

/**
 * An href resolved against a folder in the ZIP: %XX decoded, "." and ".."
 * taken out, the fragment dropped.
 * @param href as written.
 * @param folder the folder it is relative to.
 * @returns the path in the ZIP.
 */
export function resolvePath(href: string, folder: string): string {
  let text = href;
  const hash = text.indexOf('#');
  if (hash >= 0) {
    text = text.slice(0, hash);
  }
  try {
    text = decodeURIComponent(text);
  } catch {
    // kept as written
  }
  const parts = folder.split('/').filter((p) => p !== '');
  for (const part of text.split('/')) {
    if (part === '.' || part === '') {
      continue;
    }
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return parts.join('/');
}

/**
 * A SMIL clock value in seconds ("1:02:03.5", "3.5s", "3500ms", "1.5min", "0.05h", "3.5").
 * @param text the value.
 * @returns seconds (0 when it cannot be read).
 */
export function smilSeconds(text: string): number {
  const v = text.trim();
  if (v.includes(':')) {
    return v.split(':').reduce((t, p) => t * 60 + (parseFloat(p) || 0), 0);
  }
  if (v.endsWith('ms')) {
    return (parseFloat(v) || 0) / 1000;
  }
  if (v.endsWith('min')) {
    return (parseFloat(v) || 0) * 60;
  }
  if (v.endsWith('h')) {
    return (parseFloat(v) || 0) * 3600;
  }
  return parseFloat(v) || 0;
}

/** A char over 0x7F (a string made byte for char from UTF-8 that is not ASCII). */
const NOT_ASCII = /[\u0080-\u00ff]/;

/** Fonts may be obfuscated; any other encryption is copy protection. */
const FONT_ALGORITHMS = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC'];

/** Bytes read past an entry's local header for its name and extra field (one range for both). */
const HEADER_SLACK = 1024;

/**
 * A book streamed by ranges: its ZIP directory read once, its files when
 * wanted (stored or deflated).
 */
export class EpubArchive {
  /** The entries, by name. */
  readonly entries: Map<string, ZipEntry>;
  /** Reads the book's bytes. */
  private readonly readAt: ReadAt;
  /** Where each entry's bytes start, once known. */
  private readonly dataOffsets = new Map<string, number>();
  /** The book's size. */
  private readonly size: number;
  /** The last data() / text(): ms reading, inflating, decoding the text (the log's "timed" line). */
  lastTimes = {read: 0, inflate: 0, decode: 0};

  /**
   * An archive over its directory.
   * @param entries the directory.
   * @param readAt reads the book's bytes.
   * @param size the book's size.
   */
  private constructor(entries: Map<string, ZipEntry>, readAt: ReadAt, size: number) {
    this.entries = entries;
    this.readAt = readAt;
    this.size = size;
  }

  /**
   * Opens a book: its ZIP directory read.
   * @param size the book's size.
   * @param readAt reads its bytes.
   * @returns the archive.
   */
  static async open(size: number, readAt: ReadAt): Promise<EpubArchive> {
    return new EpubArchive(await readZipDirectory(size, readAt), readAt, size);
  }

  /**
   * Where an entry's own bytes start (read with them, or asked once).
   * @param name the entry.
   * @returns the offset in the book.
   */
  async dataOffset(name: string): Promise<number> {
    const known = this.dataOffsets.get(name);
    if (known !== undefined) {
      return known;
    }
    const entry = this.entry(name);
    const header = await this.readAt(entry.headerOffset, 30);
    const offset = EpubArchive.offsetFrom(entry, header);
    this.dataOffsets.set(name, offset);
    return offset;
  }

  /**
   * An entry by name.
   * @param name its name.
   * @returns the entry.
   */
  private entry(name: string): ZipEntry {
    const entry = this.entries.get(name);
    if (!entry) {
      throw new Error(name + ': not in the book');
    }
    return entry;
  }

  /**
   * The data offset from a local header's first 30 bytes.
   * @param entry the entry.
   * @param header its local header.
   * @returns the offset.
   */
  private static offsetFrom(entry: ZipEntry, header: Uint8Array): number {
    if (
      header.length < 30 ||
      header[0] !== 0x50 ||
      header[1] !== 0x4b ||
      header[2] !== 0x03 ||
      header[3] !== 0x04
    ) {
      throw new Error(entry.name + ': no local header');
    }
    const nameLength = header[26] | (header[27] << 8);
    const extraLength = header[28] | (header[29] << 8);
    return entry.headerOffset + 30 + nameLength + extraLength;
  }

  /**
   * An entry's bytes, inflated when deflated: one range for the header and
   * the data (a second only when the header's name and extra are long).
   * @param name the entry.
   * @param slicer the work's clock (the thread given back while inflating).
   * @returns the bytes.
   */
  async data(name: string, slicer: Slicer = new Slicer()): Promise<Uint8Array> {
    const entry = this.entry(name);
    if (entry.flags & 1) {
      throw new Error(name + ': encrypted');
    }
    const t0 = Date.now();
    this.lastTimes = {read: 0, inflate: 0, decode: 0};
    const wanted = Math.min(30 + HEADER_SLACK + entry.compressedSize, this.size - entry.headerOffset);
    const got = await this.readAt(entry.headerOffset, wanted);
    const offset = EpubArchive.offsetFrom(entry, got);
    this.dataOffsets.set(name, offset);
    let raw: Uint8Array;
    const from = offset - entry.headerOffset;
    if (from + entry.compressedSize <= got.length) {
      raw = got.subarray(from, from + entry.compressedSize);
    } else {
      raw = await this.readAt(offset, entry.compressedSize);
    }
    this.lastTimes.read = Date.now() - t0;
    if (entry.method === 0) {
      return raw;
    }
    if (entry.method === 8) {
      const t1 = Date.now();
      const out = await inflate(raw, entry.size, slicer);
      this.lastTimes.inflate = Date.now() - t1;
      return out;
    }
    throw new Error(`${name}: compressed in a way not read here (method ${entry.method})`);
  }

  /**
   * An entry as text (UTF-8, a BOM dropped).
   * @param name the entry.
   * @param slicer the work's clock (the thread given back as it goes).
   * @returns the text.
   */
  async text(name: string, slicer: Slicer = new Slicer()): Promise<string> {
    const bytes = await this.data(name, slicer);
    const t = Date.now();
    const s = await utf8Long(bytes, slicer);
    this.lastTimes.decode = Date.now() - t;
    return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
  }
}

/**
 * Reads the package: container.xml, the OPF; a copy-protected book refused.
 * @param zip the book.
 * @returns the package.
 */
export async function readPackage(zip: EpubArchive): Promise<EpubPackage> {
  if (zip.entries.has('META-INF/rights.xml')) {
    throw new Error('copy-protected (it has rights.xml): this book cannot be read here');
  }
  if (zip.entries.has('META-INF/encryption.xml')) {
    const algorithms: string[] = [];
    await readXml(await zip.text('META-INF/encryption.xml'), {
      start(name, attrs) {
        if (localName(name) === 'encryptionmethod' && attrs.Algorithm) {
          algorithms.push(attrs.Algorithm);
        }
      },
    });
    if (algorithms.some((a) => !FONT_ALGORITHMS.includes(a))) {
      throw new Error('copy-protected (encrypted): this book cannot be read here');
    }
  }
  let opfPath = '';
  await readXml(await zip.text('META-INF/container.xml'), {
    start(name, attrs) {
      if (!opfPath && localName(name) === 'rootfile' && attrs['full-path']) {
        opfPath = attrs['full-path'];
      }
    },
  });
  if (!opfPath) {
    throw new Error('no package (container.xml names none)');
  }
  const folder = folderOf(opfPath);
  const pkg: EpubPackage = {
    opfPath,
    title: '',
    author: '',
    identifier: '',
    items: new Map(),
    chapters: [],
    navPath: '',
    ncxPath: '',
    coverPath: '',
    coverHow: '',
  };
  const spine: string[] = [];
  let tocId = '';
  let coverId = '';
  let uniqueId = '';
  let reading = '';
  let text = '';
  await readXml(await zip.text(opfPath), {
    start(name, attrs) {
      switch (localName(name)) {
        case 'package':
          uniqueId = attrs['unique-identifier'] || '';
          break;
        case 'title':
          if (!pkg.title) {
            reading = 'title';
            text = '';
          }
          break;
        case 'creator':
          if (!pkg.author) {
            reading = 'creator';
            text = '';
          }
          break;
        case 'identifier':
          if (!pkg.identifier || (uniqueId && attrs.id === uniqueId)) {
            reading = 'identifier';
            text = '';
          }
          break;
        case 'item':
          if (attrs.id && attrs.href) {
            pkg.items.set(attrs.id, {
              id: attrs.id,
              path: resolvePath(attrs.href, folder),
              mediaType: attrs['media-type'] || '',
              properties: attrs.properties || '',
              mediaOverlay: attrs['media-overlay'] || '',
            });
          }
          break;
        case 'meta':
          // EPUB 2's cover: <meta name="cover" content="<the item's id>"/>
          if (attrs.name === 'cover' && attrs.content) {
            coverId = attrs.content;
          }
          break;
        case 'spine':
          tocId = attrs.toc || '';
          break;
        case 'itemref':
          if (attrs.idref) {
            spine.push(attrs.idref);
          }
          break;
      }
    },
    text(t) {
      if (reading) {
        text += t;
      }
    },
    end(name) {
      if (reading && localName(name) === reading) {
        const v = text.trim();
        if (reading === 'title') {
          pkg.title = v;
        } else if (reading === 'creator') {
          pkg.author = v.replace(/[;,\s]+$/, '');
        } else {
          pkg.identifier = v;
        }
        reading = '';
      }
    },
  });
  for (const item of pkg.items.values()) {
    if (!pkg.navPath && item.properties.split(/\s+/).includes('nav')) {
      pkg.navPath = item.path;
    }
    if (!pkg.ncxPath && item.mediaType === 'application/x-dtbncx+xml') {
      pkg.ncxPath = item.path;
    }
  }
  const cover = findCover(pkg.items, coverId);
  pkg.coverPath = cover.path;
  pkg.coverHow = cover.how;
  const ncx = pkg.items.get(tocId);
  if (ncx) {
    pkg.ncxPath = ncx.path;
  }
  for (const id of spine) {
    const item = pkg.items.get(id);
    if (item && item.mediaType.includes('html')) {
      const overlay = pkg.items.get(item.mediaOverlay);
      pkg.chapters.push({path: item.path, overlay: overlay ? overlay.path : ''});
    }
  }
  return pkg;
}

/**
 * The cover picture, as ReaderTVOS's EpubPackage.findCover: the item marked
 * cover-image (EPUB 3), else the one the meta "cover" names (EPUB 2), else
 * a picture whose id or path says cover.
 * @param items the manifest.
 * @param coverId the meta "cover"'s content ('' = none).
 * @returns its path and which rule found it ('' and '' = none).
 */
function findCover(items: Map<string, EpubItem>, coverId: string): {path: string; how: string} {
  const all = Array.from(items.values());
  const marked = all.find((item) => item.properties.split(/\s+/).includes('cover-image'));
  if (marked) {
    return {path: marked.path, how: 'cover-image'};
  }
  const named = coverId ? items.get(coverId) : undefined;
  if (named && named.mediaType.startsWith('image/')) {
    return {path: named.path, how: 'meta cover'};
  }
  const picture = all.find(
    (item) =>
      item.mediaType.startsWith('image/') &&
      (item.id.toLowerCase().includes('cover') || item.path.toLowerCase().includes('cover')),
  );
  return picture ? {path: picture.path, how: 'by name'} : {path: '', how: ''};
}

/** Elements that make a block of their own. */
const BLOCK_NAMES = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'div', 'pre', 'dd', 'dt', 'figcaption',
  'td', 'th', 'section', 'aside', 'header', 'footer', 'article', 'tr', 'caption', 'table',
]);
/** Elements whose content is not text to read. */
const SKIP_NAMES = new Set(['head', 'script', 'style', 'title']);

/**
 * A chapter's XHTML made into blocks (ReaderTVOS's XHTMLText): the head,
 * scripts and styles left out, white space made single.
 * @param xhtml the chapter.
 * @param slicer the work's clock (the thread given back as it goes).
 * @returns the blocks.
 */
export async function chapterBlocks(xhtml: string, slicer: Slicer = new Slicer()): Promise<Block[]> {
  const blocks: Block[] = [];
  const stack: {name: string; id: string; note: boolean}[] = [];
  let raw: Segment[] = [];
  let kind: Block['kind'] = 'p';
  let level = 0;
  let skipping = 0;

  const ids = () => {
    const out: string[] = [];
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].id) {
        out.push(stack[i].id);
      }
    }
    return out;
  };
  const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

  const finish = () => {
    const cleaned: Segment[] = [];
    let lastSpace = true;
    for (const seg of raw) {
      let out = '';
      if (seg.text === '\n') {
        out = '\n';
        lastSpace = true;
      } else {
        for (const ch of seg.text) {
          if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f') {
            if (!lastSpace) {
              out += ' ';
              lastSpace = true;
            }
          } else {
            out += ch;
            lastSpace = false;
          }
        }
      }
      if (out) {
        const last = cleaned[cleaned.length - 1];
        if (last && sameIds(last.ids, seg.ids)) {
          last.text += out;
        } else {
          cleaned.push({text: out, ids: seg.ids});
        }
      }
    }
    while (cleaned.length) {
      const last = cleaned[cleaned.length - 1];
      if (!last.text.endsWith(' ')) {
        break;
      }
      last.text = last.text.slice(0, -1);
      if (!last.text) {
        cleaned.pop();
      }
    }
    raw = [];
    if (cleaned.some((s) => s.text.trim() !== '')) {
      blocks.push({id: blocks.length, kind, level, segments: cleaned});
    }
    kind = 'p';
    level = 0;
  };

  await readXml(xhtml, {
    start(n, attrs) {
      const name = localName(n);
      if (SKIP_NAMES.has(name)) {
        skipping++;
      }
      const type = (attrs['epub:type'] || '') + ' ' + (attrs.class || '');
      const note =
        name === 'aside' || type.includes('footnote') || type.includes('endnote') || type.includes('rearnote');
      if (BLOCK_NAMES.has(name)) {
        finish();
        if (/^h[1-6]$/.test(name)) {
          kind = 'h';
          level = Number(name[1]);
        } else if (note || stack.some((s) => s.note)) {
          kind = 'n';
        }
      }
      if (name === 'br' && skipping === 0) {
        raw.push({text: '\n', ids: ids()});
      }
      stack.push({name, id: attrs.id || '', note});
    },
    text(t) {
      if (skipping === 0 && stack.length) {
        raw.push({text: t, ids: ids()});
      }
    },
    end(n) {
      const name = localName(n);
      if (BLOCK_NAMES.has(name)) {
        finish();
      }
      if (SKIP_NAMES.has(name) && skipping > 0) {
        skipping--;
      }
      // the element closed, and any left open inside it (a book's slip)
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === name) {
          stack.length = i;
          break;
        }
      }
    },
  }, slicer);
  finish();
  return blocks;
}

/**
 * A <par> of the one plain shape the quick way reads: <text src="...#id"/>
 * then <audio src="..." clipBegin="..." clipEnd="..."/>, double quotes,
 * no prefix, only spaces between.
 */
const PLAIN_PAR =
  /<par(?:\s+(?:[^>]*[^>/\s])?)?\s*>\s*<text\s+src="[^"#]*#([^"]*)"\s*\/>\s*<audio\s+src="([^"]*)"\s+clipBegin="([^"]*)"\s+clipEnd="([^"]*)"\s*\/>\s*<\/par\s*>/g;
/** Every <audio> tag, any case (each one a clip at most). */
const ANY_AUDIO = /<audio\b/gi;
/** A tag with a prefix ("<smil:par"). */
const PREFIXED_TAG = /<\/?[A-Za-z_][\w.-]*:/;

/**
 * The SMIL's clips THE QUICK WAY (zip 46), or null when the file is not
 * plain enough: the bytes made a string natively (byte for char), and each
 * clip found by one regular expression - the engine's own loop, not the
 * reader's - where zip 45 went through the bytes one by one (5.2 s for A
 * Christmas Carol's 26,011 clips on the stick). Null - and the byte reader
 * reads it - when anything could make the two differ: a byte over 0x7F,
 * an entity, a comment, CDATA, a processing instruction after the first, a
 * prefixed tag, or any <audio> (any case) the expression did not take.
 * @param bytes the SMIL's bytes.
 * @param folder its folder in the ZIP (for the audio's path).
 * @param slicer the work's clock (the thread given back as it goes).
 * @returns the clips, or null.
 */
async function quickClips(bytes: Uint8Array, folder: string, slicer: Slicer): Promise<Clip[] | null> {
  // a UTF-8 BOM passed over
  const start = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  const parts: string[] = [];
  for (let i = start; i < bytes.length; i += 8192) {
    if (slicer.dueNow()) {
      await slicer.pause();
    }
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 8192, bytes.length)) as unknown as number[]));
  }
  const s = parts.join('');
  if (NOT_ASCII.test(s) || s.indexOf('&') >= 0 || s.indexOf('<!--') >= 0 || s.indexOf('<![') >= 0 || s.indexOf('<?', 1) >= 0) {
    return null;
  }
  const bang = s.indexOf('<!');
  if (bang >= 0) {
    // only a DOCTYPE with no internal subset, and nothing else "<!"
    const gt = s.indexOf('>', bang);
    if (s.substr(bang, 9) !== '<!DOCTYPE' || gt < 0 || s.substring(bang, gt).indexOf('[') >= 0 || s.indexOf('<!', bang + 2) >= 0) {
      return null;
    }
  }
  if (PREFIXED_TAG.test(s)) {
    return null;
  }
  if (slicer.dueNow()) {
    await slicer.pause();
  }
  const clips: Clip[] = [];
  const audioPaths = new Map<string, string>();
  let matched = 0;
  PLAIN_PAR.lastIndex = 0;
  for (;;) {
    if (slicer.due()) {
      await slicer.pause();
    }
    const m = PLAIN_PAR.exec(s);
    if (!m) {
      break;
    }
    matched++;
    const textId = m[1];
    const src = m[2];
    if (!textId || !src) {
      continue;
    }
    let audio = audioPaths.get(src);
    if (audio === undefined) {
      audio = resolvePath(src, folder);
      audioPaths.set(src, audio);
    }
    const begin = smilSeconds(m[3] || '0');
    const end = smilSeconds(m[4] || '0');
    clips.push({textId, audio, begin, end: Math.max(end, begin)});
  }
  // every <audio> taken, else the byte reader
  let audios = 0;
  ANY_AUDIO.lastIndex = 0;
  for (;;) {
    if (slicer.due()) {
      await slicer.pause();
    }
    if (!ANY_AUDIO.exec(s)) {
      break;
    }
    audios++;
  }
  return audios === matched ? clips : null;
}

/** How the last SMIL was read: 'quick' (one expression), 'bytes' (byte by byte) or 'text' (UTF-16, the old parser). */
export let lastClipsWay = '';

/** "<" */
const LT = 0x3c;
/** ">" */
const GT = 0x3e;

/**
 * The SMIL's clips READ FROM ITS BYTES (zip 45): the same rules as
 * overlayClips - a <par>'s <text src="...#id"> and its <audio src clipBegin
 * clipEnd> make a clip - but no text of the whole file is made and no
 * general XML is parsed: the tags are found with the bytes' own indexOf, only
 * <par>, <text> and <audio> are looked into, and only their few attribute
 * values become strings. Zip 44's timed line: A Christmas Carol's 4.2 MB
 * SMIL took 3.8 s to become text and 5.9 s to parse on the stick. Comments
 * and <!...> / <?...?> are passed over. A SMIL in UTF-16 (a BOM FF FE / FE
 * FF) is read the old way.
 * @param bytes the SMIL's bytes.
 * @param folder its folder in the ZIP (for the audio's path).
 * @param slicer the work's clock (the thread given back as it goes).
 * @returns the clips.
 */
export async function overlayClipsFromBytes(
  bytes: Uint8Array,
  folder: string,
  slicer: Slicer = new Slicer(),
): Promise<Clip[]> {
  if (bytes.length >= 2 && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff))) {
    lastClipsWay = 'text';
    return overlayClips(await utf8Long(bytes, slicer), folder, slicer);
  }
  const quick = await quickClips(bytes, folder, slicer);
  if (quick) {
    lastClipsWay = 'quick';
    return quick;
  }
  lastClipsWay = 'bytes';
  const n = bytes.length;
  const clips: Clip[] = [];
  const audioPaths = new Map<string, string>();
  let inPar = false;
  let textId = '';
  let at = 0;
  /**
   * A value's text (UTF-8; entities replaced).
   * @param from its first byte.
   * @param to after its last.
   * @returns the text.
   */
  const value = (from: number, to: number): string => {
    let ascii = true;
    for (let i = from; i < to; i++) {
      if (bytes[i] >= 0x80) {
        ascii = false;
        break;
      }
    }
    const raw = ascii ? String.fromCharCode.apply(null, bytes.subarray(from, to) as unknown as number[]) : utf8(bytes.subarray(from, to));
    return raw.indexOf('&') >= 0 ? decodeEntities(raw) : raw;
  };
  while (at < n) {
    if (slicer.due()) {
      await slicer.pause();
    }
    const lt = bytes.indexOf(LT, at);
    if (lt < 0) {
      break;
    }
    const c1 = bytes[lt + 1];
    if (c1 === 0x21) {
      // "<!": a comment to "-->", else (CDATA, DOCTYPE) to its ">"
      if (bytes[lt + 2] === 0x2d && bytes[lt + 3] === 0x2d) {
        let i = lt + 4;
        for (;;) {
          i = bytes.indexOf(GT, i);
          if (i < 0 || (bytes[i - 1] === 0x2d && bytes[i - 2] === 0x2d && i - 2 >= lt + 4)) {
            break;
          }
          i++;
        }
        at = i < 0 ? n : i + 1;
      } else {
        const gt = bytes.indexOf(GT, lt + 2);
        at = gt < 0 ? n : gt + 1;
      }
      continue;
    }
    if (c1 === 0x3f) {
      const gt = bytes.indexOf(GT, lt + 2);
      at = gt < 0 ? n : gt + 1;
      continue;
    }
    const closing = c1 === 0x2f;
    // the name, its prefix ("smil:") passed over
    let i = closing ? lt + 2 : lt + 1;
    let nameFrom = i;
    while (i < n) {
      const c = bytes[i];
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d || c === GT || c === 0x2f) {
        break;
      }
      if (c === 0x3a) {
        nameFrom = i + 1;
      }
      i++;
    }
    const len = i - nameFrom;
    // par, text, audio - the only tags looked into (any case, as localName: "| 0x20" lowers a letter)
    const lc = (k: number) => bytes[nameFrom + k] | 0x20;
    const isPar = len === 3 && lc(0) === 0x70 && lc(1) === 0x61 && lc(2) === 0x72;
    const isText = len === 4 && lc(0) === 0x74 && lc(1) === 0x65 && lc(2) === 0x78 && lc(3) === 0x74;
    const isAudio = len === 5 && lc(0) === 0x61 && lc(1) === 0x75 && lc(2) === 0x64 && lc(3) === 0x69 && lc(4) === 0x6f;
    if (closing) {
      const gt = bytes.indexOf(GT, i);
      at = gt < 0 ? n : gt + 1;
      if (isPar) {
        inPar = false;
      }
      continue;
    }
    // the attributes (quoted values may hold ">"); only src, clipBegin, clipEnd kept
    let src = '';
    let clipBegin = '';
    let clipEnd = '';
    let selfClosing = false;
    while (i < n) {
      let c = bytes[i];
      while (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) {
        c = bytes[++i];
      }
      if (i >= n) {
        break;
      }
      if (c === GT) {
        i++;
        break;
      }
      if (c === 0x2f) {
        selfClosing = true;
        i++;
        continue;
      }
      const aFrom = i;
      while (i < n) {
        c = bytes[i];
        if (c === 0x3d || c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d || c === GT || c === 0x2f) {
          break;
        }
        i++;
      }
      const aTo = i;
      while (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d) {
        i++;
      }
      if (bytes[i] !== 0x3d) {
        continue;
      }
      i++;
      while (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d) {
        i++;
      }
      let vFrom: number;
      let vTo: number;
      const q = bytes[i];
      if (q === 0x22 || q === 0x27) {
        vFrom = i + 1;
        const close = bytes.indexOf(q, vFrom);
        vTo = close < 0 ? n : close;
        i = vTo + 1;
      } else {
        vFrom = i;
        while (i < n && bytes[i] !== 0x20 && bytes[i] !== GT && bytes[i] !== 0x09 && bytes[i] !== 0x0a && bytes[i] !== 0x0d) {
          i++;
        }
        vTo = i;
      }
      if (!(isText || isAudio)) {
        continue;
      }
      const aLen = aTo - aFrom;
      if (aLen === 3 && bytes[aFrom] === 0x73 && bytes[aFrom + 1] === 0x72 && bytes[aFrom + 2] === 0x63) {
        src = value(vFrom, vTo);
      } else if (isAudio && aLen === 9 && bytes[aFrom + 4] === 0x42) {
        // clipBegin
        if (value(aFrom, aTo) === 'clipBegin') {
          clipBegin = value(vFrom, vTo);
        }
      } else if (isAudio && aLen === 7 && bytes[aFrom + 4] === 0x45) {
        // clipEnd
        if (value(aFrom, aTo) === 'clipEnd') {
          clipEnd = value(vFrom, vTo);
        }
      }
    }
    at = i;
    if (isPar) {
      inPar = !selfClosing;
      textId = '';
    } else if (isText && inPar) {
      const hash = src.indexOf('#');
      if (hash >= 0) {
        textId = src.slice(hash + 1);
      }
    } else if (isAudio && inPar && src && textId) {
      const begin = smilSeconds(clipBegin || '0');
      const end = smilSeconds(clipEnd || '0');
      let audio = audioPaths.get(src);
      if (audio === undefined) {
        audio = resolvePath(src, folder);
        audioPaths.set(src, audio);
      }
      clips.push({textId, audio, begin, end: Math.max(end, begin)});
    }
  }
  return clips;
}

/**
 * A SMIL document's clips, in order (ReaderTVOS's MediaOverlay).
 * @param smil the document.
 * @param folder its folder in the ZIP.
 * @param slicer the work's clock (the thread given back as it goes).
 * @returns the clips.
 */
export async function overlayClips(smil: string, folder: string, slicer: Slicer = new Slicer()): Promise<Clip[]> {
  const clips: Clip[] = [];
  let inPar = false;
  let textId = '';
  await readXml(smil, {
    start(n, attrs) {
      const name = localName(n);
      if (name === 'par') {
        inPar = true;
        textId = '';
      } else if (name === 'text' && inPar) {
        const src = attrs.src || '';
        const hash = src.indexOf('#');
        if (hash >= 0) {
          textId = src.slice(hash + 1);
        }
      } else if (name === 'audio' && inPar && attrs.src && textId) {
        const begin = smilSeconds(attrs.clipBegin || '0');
        const end = smilSeconds(attrs.clipEnd || '0');
        clips.push({textId, audio: resolvePath(attrs.src, folder), begin, end: Math.max(end, begin)});
      }
    },
    end(n) {
      if (localName(n) === 'par') {
        inPar = false;
      }
    },
  }, slicer);
  return clips;
}

/**
 * The media type of an audio file by its name.
 * @param name its path.
 * @returns the type ('' = not audio known here).
 */
export function audioType(name: string): string {
  const lower = name.toLowerCase();
  if (/\.(m4a|m4b|mp4|aac)$/.test(lower)) {
    return 'audio/mp4';
  }
  if (lower.endsWith('.mp3')) {
    return 'audio/mpeg';
  }
  return '';
}

/**
 * An href split into its path (resolved against a folder) and its fragment.
 * @param href as written.
 * @param folder the folder it is relative to.
 * @returns the path and the fragment.
 */
function splitHref(href: string, folder: string): [string, string] {
  const hash = href.indexOf('#');
  return [resolvePath(href, folder), hash >= 0 ? href.slice(hash + 1) : ''];
}

/**
 * A book's contents (ReaderTVOS's BookContents): EPUB 3's navigation
 * document (its nav of epub:type toc), else EPUB 2's NCX; empty when it has
 * neither or they cannot be read.
 * @param zip the book.
 * @param pkg its package.
 * @returns the entries, in order.
 */
export async function readContents(zip: EpubArchive, pkg: EpubPackage): Promise<TocEntry[]> {
  const entries: TocEntry[] = [];
  const clean = (t: string) => t.replace(/\s+/g, ' ').trim();
  if (pkg.navPath) {
    try {
      const folder = folderOf(pkg.navPath);
      let inToc = false;
      let navDepth = 0;
      let depth = 0;
      let href = '';
      let text = '';
      await readXml(await zip.text(pkg.navPath), {
        start(n, attrs) {
          const name = localName(n);
          if (name === 'nav') {
            navDepth++;
            if (!inToc && (attrs['epub:type'] || '').split(/\s+/).includes('toc')) {
              inToc = true;
              navDepth = 1;
              depth = 0;
            }
          } else if (inToc && name === 'ol') {
            depth++;
          } else if (inToc && name === 'a') {
            href = attrs.href || '';
            text = '';
          }
        },
        text(t) {
          if (href) {
            text += t;
          }
        },
        end(n) {
          const name = localName(n);
          if (inToc && name === 'a' && href) {
            const [path, fragment] = splitHref(href, folder);
            const title = clean(text);
            if (title) {
              entries.push({title, path, fragment, level: Math.max(depth - 1, 0)});
            }
            href = '';
          } else if (inToc && name === 'ol') {
            depth--;
          } else if (name === 'nav' && inToc) {
            navDepth--;
            if (navDepth <= 0) {
              inToc = false;
            }
          }
        },
      });
    } catch {
      // the NCX, if any
    }
    if (entries.length) {
      return entries;
    }
  }
  if (pkg.ncxPath) {
    try {
      const folder = folderOf(pkg.ncxPath);
      let depth = 0;
      let inText = false;
      const labels: string[] = [];
      await readXml(await zip.text(pkg.ncxPath), {
        start(n, attrs) {
          const name = localName(n);
          if (name === 'navpoint') {
            depth++;
            labels.push('');
          } else if (name === 'text') {
            inText = labels.length > 0;
          } else if (name === 'content' && labels.length && attrs.src) {
            const [path, fragment] = splitHref(attrs.src, folder);
            const title = clean(labels[labels.length - 1]);
            if (title) {
              entries.push({title, path, fragment, level: Math.max(depth - 1, 0)});
            }
          }
        },
        text(t) {
          if (inText && labels.length) {
            labels[labels.length - 1] += t;
          }
        },
        end(n) {
          const name = localName(n);
          if (name === 'navpoint') {
            depth--;
            labels.pop();
          } else if (name === 'text') {
            inText = false;
          }
        },
      });
    } catch {
      // no contents
    }
  }
  return entries;
}
