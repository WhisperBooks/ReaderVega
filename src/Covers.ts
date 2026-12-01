// ReaderVega - epubunum's reader for Vega Fire TV.

import {EpubArchive, readPackage} from './Epub';
import {cacheFolder, downloadTo, emptyFolder, ensureFolder, fileSize, fileUri} from './Files';
import {inflate} from './Inflate';
import {errorText, log} from './Log';
import {Storage} from './Storage';
import {ReadAt} from './Zip';

/** Storage key of the books' titles and covers: a JSON object, the book's path -> its BookMeta. */
const KEY_META = 'bookMeta';
/** A book whose package could not be read (BookManager away ...) is tried again after this, ms. */
const RETRY_MS = 60000;

/** Where a book's cover picture lies in the book. */
export interface CoverPlace {
  /** Its bytes' first byte in the book (after the ZIP's local header). */
  offset: number;
  /** Its bytes in the book. */
  length: number;
  /** Its bytes once inflated. */
  size: number;
  /** 0 stored (played by /slice as it lies), 8 deflated (read and inflated here). */
  method: number;
  /** Its media type ("image/jpeg"). */
  type: string;
}

/**
 * What the library knows of a book from its package: kept between runs
 * (small), so the titles show at once and a stored cover needs no read at
 * all - ReaderTVOS's BookMeta.
 */
export interface BookMeta {
  /** The book's size when it was read: listed with another size, it is read again. */
  size: number;
  /** dc:title ('' = none: the file name is shown). */
  title: string;
  /** dc:creator ('' = none). */
  author: string;
  /** dc:identifier ('' = none). */
  identifier: string;
  /** Why it cannot be read ('' = it can - copy-protected, not an EPUB ...). */
  problem: string;
  /** Its cover (null = none in the book). */
  cover: CoverPlace | null;
  /** The cover's path in the book (for the log). */
  coverPath?: string;
  /** Which rule found it: "cover-image", "meta cover", "by name" (absent: read before zip 38 - read again). */
  coverHow?: string;
}

/** What the library draws. */
export interface CoverState {
  /** Each book's titles and cover place, by its path. */
  meta: Record<string, BookMeta>;
  /** Each book's cover picture as an Image's uri (file:// once kept; /slice or data: when it cannot be), by its path. */
  images: Record<string, string>;
}

/** How one book is read. */
export interface CoverSource {
  /** The book's path at BookManager (its key here). */
  path: string;
  /** Its file name (for the log). */
  name: string;
  /** Its size. */
  size: number;
  /** Reads its bytes. */
  readAt: ReadAt;
  /**
   * Where part of it is downloaded from: BookManager's /slice (no headers),
   * or a web book's address with a Range header.
   */
  downloadFor: (offset: number, length: number, type: string) => {url: string; headers: Record<string, string>};
}

/** The covers' folder under the cache. */
const COVERS_FOLDER = 'covers/';

/**
 * A cover's file name: a hash of the book's key and size (never a name
 * from inside the book), the picture's extension.
 * @param key the book's key (BookManager's path, a web book's address).
 * @param size the book's size (a book made again gets a new file).
 * @param type the picture's media type.
 * @returns the name.
 */
function coverFileName(key: string, size: number, type: string): string {
  const text = key + '|' + size;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  const ext = /png/i.test(type) ? '.png' : /gif/i.test(type) ? '.gif' : /webp/i.test(type) ? '.webp' : '.jpg';
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + ext;
}

/** The base64 alphabet. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Bytes as base64 (for a data: address - no btoa relied on).
 * @param data the bytes.
 * @returns the text.
 */
export function base64(data: Uint8Array): string {
  const parts: string[] = [];
  let line = '';
  let i = 0;
  for (; i + 2 < data.length; i += 3) {
    const n = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    line += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    if (line.length >= 8192) {
      parts.push(line);
      line = '';
    }
  }
  if (i < data.length) {
    const n = (data[i] << 16) | ((i + 1 < data.length ? data[i + 1] : 0) << 8);
    line += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < data.length ? B64[(n >> 6) & 63] : '=') + '=';
  }
  parts.push(line);
  return parts.join('');
}

/**
 * The library's covers, titles and authors, as ReaderTVOS's CoverStore:
 * each book's package read once (a few /book blocks: the ZIP's directory,
 * container.xml, the OPF, the picture's local header), what was learnt kept
 * ("bookMeta"); a STORED cover KEPT AS A FILE in /cache/covers/ and shown
 * from it ("file://") - downloaded natively (BookManager's /slice, a web
 * book's Range), never through JavaScript; once kept it costs no request at
 * all. A DEFLATED cover cannot be kept on Vega (zip 38's run: the legacy
 * API's base64 write encodes the text again instead of decoding it - no way
 * to write bytes made here): read, inflated and shown as data: each run,
 * until its source inflates it (BookManager's /slice "&inflate=1" - then it
 * downloads as a stored one). A stored cover that cannot be kept (no room
 * with 1 GiB left) is shown by /slice. One book at a time, in the library's
 * order.
 */
export class CoverStore {
  /** The state, replaced at every change. */
  private state: CoverState = {meta: {}, images: {}};
  /** Who is told. */
  private listeners = new Set<(state: CoverState) => void>();
  /** The books still to read, in the library's order. */
  private queue: CoverSource[] = [];
  /** A book is being read. */
  private busy = false;
  /** Books done this run (their picture known, or none), by path. */
  private done = new Set<string>();
  /** The book being read now ('' = none) - not queued again meanwhile (zip 38: read twice). */
  private reading = '';
  /** Books that failed this run, by path: when (ms). */
  private failedAt = new Map<string, number>();
  /** The kept meta has been read back. */
  private loaded = false;
  /** The covers' folder made (once a run; '' = it could not be). */
  private folder: Promise<string> | null = null;

  /**
   * Listens; returns the call that stops listening. Told the state at once.
   * @param listener told at every change.
   * @returns a function that removes it.
   */
  listen(listener: (state: CoverState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** The state now. */
  get current(): CoverState {
    return this.state;
  }

  /**
   * The titles and cover places of the last run read back (once, at the start).
   */
  async load(): Promise<void> {
    if (this.loaded) {
      return;
    }
    this.loaded = true;
    // zips 36 - 37's probe files
    emptyFolder(cacheFolder() + 'probe/');
    try {
      const text = await Storage.getItem(KEY_META);
      const kept = text ? JSON.parse(text) : null;
      if (kept && typeof kept === 'object') {
        this.set({...this.state, meta: kept});
        log(`cover: ${Object.keys(kept).length} books' titles kept from before`);
      }
    } catch (e) {
      log('cover: the kept titles not read - ' + errorText(e));
    }
  }

  /**
   * The books the library shows: those not done yet this run are read, one
   * at a time, in this order (a call replaces the order of the waiting ones).
   * @param books the books, in the library's order.
   */
  want(books: CoverSource[]): void {
    const now = Date.now();
    this.queue = books.filter((b) => {
      if (this.done.has(b.path) || b.path === this.reading) {
        return false;
      }
      const failed = this.failedAt.get(b.path);
      return failed === undefined || now - failed >= RETRY_MS;
    });
    this.next();
  }

  /**
   * The book's title as the library shows it.
   * @param path the book's path.
   * @param name its file name.
   * @returns dc:title, else the file name without ".epub".
   */
  titleOf(path: string, name: string): string {
    const meta = this.state.meta[path];
    return meta && meta.title ? meta.title : name.replace(/\.epub$/i, '');
  }

  /**
   * Tells the listeners.
   * @param next the new state.
   */
  private set(next: CoverState): void {
    this.state = next;
    this.listeners.forEach((listener) => listener(next));
  }

  /** Reads the next book, when none is being read. */
  private next(): void {
    if (this.busy) {
      return;
    }
    const book = this.queue.shift();
    if (!book) {
      return;
    }
    this.busy = true;
    this.reading = book.path;
    this.readOne(book).finally(() => {
      this.busy = false;
      this.reading = '';
      this.next();
    });
  }

  /**
   * One book: its package read unless kept (same size), its cover shown.
   * @param book the book.
   */
  private async readOne(book: CoverSource): Promise<void> {
    const started = Date.now();
    try {
      let meta = this.state.meta[book.path];
      let read = false;
      if (!meta || meta.size !== book.size || meta.coverHow === undefined) {
        meta = await this.readMeta(book);
        read = true;
        this.keep(book.path, meta);
      }
      let uri = '';
      let how = 'no cover';
      const c = meta.cover;
      if (!meta.problem && c) {
        const kept = await this.keptPath(book, c);
        const expected = c.method === 0 ? c.length : c.size;
        if (kept && (await fileSize(kept)) === expected) {
          uri = fileUri(kept);
          how = 'kept';
        } else if (c.method === 0) {
          const from = book.downloadFor(c.offset, c.length, c.type);
          if (kept && (await downloadTo(from.url, from.headers, kept, c.length))) {
            uri = fileUri(kept);
            how = `stored - downloaded and kept (${Math.round(c.length / 1024)} KB)`;
          } else if (!Object.keys(from.headers).length) {
            uri = from.url;
            how = 'stored - NOT kept, by /slice';
          } else {
            how = 'stored - NOT kept, not shown';
          }
        } else if (c.method === 8) {
          // its bytes where they lie (one read), inflated here, shown as data: (cannot be kept)
          const bytes = await inflate(await book.readAt(c.offset, c.length), c.size);
          uri = `data:${c.type};base64,${base64(bytes)}`;
          how = `deflated - data: (${Math.round(bytes.length / 1024)} KB, not kept)`;
        } else {
          how = `cover compressed by method ${c.method} - not shown`;
        }
        if (read) {
          how += ` - ${meta.coverPath || '?'} (${meta.coverHow || '?'})`;
        }
      }
      this.done.add(book.path);
      this.failedAt.delete(book.path);
      if (uri) {
        this.set({...this.state, images: {...this.state.images, [book.path]: uri}});
      }
      log(
        `cover: ${book.name} - ${meta.problem ? meta.problem : how}` +
          `${read ? ' (package read)' : ''} in ${Date.now() - started} ms`,
      );
    } catch (e) {
      this.failedAt.set(book.path, Date.now());
      log(`cover: ${book.name} - not read: ${errorText(e)}`);
    }
  }

  /**
   * Where a book's cover is kept.
   * @param book the book.
   * @param c its cover's place.
   * @returns the file's path ('' = no covers' folder).
   */
  private async keptPath(book: CoverSource, c: CoverPlace): Promise<string> {
    if (!this.folder) {
      const folder = cacheFolder() + COVERS_FOLDER;
      this.folder = ensureFolder(folder).then((ok) => {
        if (!ok) {
          log(`cover: no folder ${folder} - covers not kept this run`);
        }
        return ok ? folder : '';
      });
    }
    const folder = await this.folder;
    return folder ? folder + coverFileName(book.path, book.size, c.type) : '';
  }

  /**
   * Reads a book's package: titles, identity, the cover's place; a book that
   * cannot be read is kept with its problem.
   * @param book the book.
   * @returns what was learnt.
   */
  private async readMeta(book: CoverSource): Promise<BookMeta> {
    const meta: BookMeta = {
      size: book.size,
      title: '',
      author: '',
      identifier: '',
      problem: '',
      cover: null,
      coverPath: '',
      coverHow: '',
    };
    const zip = await EpubArchive.open(book.size, book.readAt);
    try {
      const pkg = await readPackage(zip);
      meta.title = pkg.title;
      meta.author = pkg.author;
      meta.identifier = pkg.identifier;
      meta.coverPath = pkg.coverPath;
      meta.coverHow = pkg.coverHow;
      const entry = pkg.coverPath ? zip.entries.get(pkg.coverPath) : undefined;
      if (entry && !(entry.flags & 1)) {
        const item = Array.from(pkg.items.values()).find((i) => i.path === pkg.coverPath);
        meta.cover = {
          offset: await zip.dataOffset(entry.name),
          length: entry.compressedSize,
          size: entry.size,
          method: entry.method,
          type: item && item.mediaType ? item.mediaType : 'image/jpeg',
        };
      }
    } catch (e) {
      const why = errorText(e);
      // a refused book is kept as one (the reads themselves failing is thrown on)
      if (/copy-protected|no package|not a ZIP|ZIP64/.test(why)) {
        meta.problem = why;
      } else {
        throw e;
      }
    }
    return meta;
  }

  /**
   * Keeps a book's meta (in the state and in storage).
   * @param path the book's path.
   * @param meta what was learnt.
   */
  private keep(path: string, meta: BookMeta): void {
    const all = {...this.state.meta, [path]: meta};
    this.set({...this.state, meta: all});
    Storage.setItem(KEY_META, JSON.stringify(all)).catch((e) => log('cover: the titles not kept - ' + errorText(e)));
  }
}
