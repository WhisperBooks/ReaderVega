// ReaderVega - epubunum's reader for Vega Fire TV.

import {encode, http} from './Http';
import {errorText, log} from './Log';
import {Storage} from './Storage';
import {ReadAt} from './Zip';

/**
 * A library the reader can show (ReaderTVOS's LibraryInfo): BookManager's,
 * or one on the web - a list of EPUBs (library.json) read by HTTPS byte
 * ranges (notes/Link-protocol.md 10).
 */
export interface LibraryInfo {
  /** Its id: "bookmanager", "public" - kept as the library shown. */
  id: string;
  /** Its name in Select Library and the library's title. */
  name: string;
  /** What it is, under Select Library's rows. */
  about: string;
  /** Its list's address ('' = BookManager's: /books). */
  listUrl: string;
  /**
   * Its /slice ('' = none): an address that serves part of one of its books
   * as a file of its own, as BookManager's /slice - the player's way to a
   * book's stored audio (EpubUnum zip 544: a Cloudflare Worker beside the
   * public library's bucket).
   */
  sliceUrl: string;
}

/** BookManager's library's id. */
export const BOOKMANAGER_ID = 'bookmanager';
/** The public library's id. */
export const PUBLIC_ID = 'public';

/**
 * The libraries, in Select Library's order: BookManager, then the
 * directory's (one for now - Public), with the Apple TV's words.
 */
export const LIBRARIES: LibraryInfo[] = [
  {
    id: BOOKMANAGER_ID,
    name: 'BookManager',
    about: 'Your own books, streamed from BookManager on your computer (on the same network as this TV).',
    listUrl: '',
    sliceUrl: '',
  },
  {
    id: PUBLIC_ID,
    name: 'Public',
    about:
      "Free read-along books from epubunum's public library: texts out of copyright with LibriVox's " +
      'public domain recordings, streamed over the internet.',
    listUrl: 'https://public.libunum.com/library.json',
    sliceUrl: 'https://public.libunum.com/slice',
  },
];

/**
 * A library by its id.
 * @param id "bookmanager", "public" ...
 * @returns the library (BookManager's when the id is not known).
 */
export function libraryInfo(id: string): LibraryInfo {
  return LIBRARIES.find((l) => l.id === id) ?? LIBRARIES[0];
}

/** One book of a web library's list. */
export interface WebBook {
  /** Its path as the list gives it (a name beside the list, or an https address). */
  path: string;
  /** Its https address. */
  url: string;
  /** Its size, bytes (-1 = not known: it cannot be read). */
  size: number;
}

/** What a web library's list is. */
export interface WebState {
  /** Its books (the last list, kept between runs). */
  books: WebBook[];
  /** It has answered this run (until then its books are faint). */
  answered: boolean;
  /** Why it did not answer last ('' = it did, or was not asked). */
  why: string;
}

/** Storage key of the web libraries' lists: a JSON object, a library's id -> its WebBook[]. */
const KEY_WEB_LISTS = 'webLists';
/** A list not come is asked for again this often while its library is shown, ms. */
const LOOK_AGAIN_MS = 60000;
/** How long a list or a block may take, ms. */
const WEB_TIMEOUT_MS = 30000;

/**
 * Reads part of a web book: GET with "Range: bytes=a-b", 206 and exactly
 * those bytes (R2 serves them).
 * @param url the book's address.
 * @param offset the first byte.
 * @param length how many.
 * @returns the bytes.
 */
export async function readRange(url: string, offset: number, length: number): Promise<Uint8Array> {
  const answer = await http({
    method: 'GET',
    url,
    headers: {Range: `bytes=${offset}-${offset + length - 1}`},
    binary: true,
    timeoutMs: WEB_TIMEOUT_MS,
  });
  if (answer.status !== 206 && !(answer.status === 200 && offset === 0)) {
    throw new Error(`HTTP ${answer.status} for bytes ${offset}-${offset + length - 1}`);
  }
  return answer.status === 200 ? answer.bytes.subarray(0, length) : answer.bytes;
}

/**
 * The address a player streams part of a web book from: its library's
 * /slice (GET /slice?path=P&offset=N&length=L&type=T - notes/Link-protocol.md
 * 10), P the book's path in the list. '' when the library has no /slice, or
 * the book is not one of the list's own (an https address of its own).
 * @param info the library.
 * @param book the book.
 * @param offset the part's first byte.
 * @param length its length.
 * @param type its media type.
 * @returns the address, or ''.
 */
export function webSliceUrl(info: LibraryInfo, book: WebBook, offset: number, length: number, type: string): string {
  if (!info.sliceUrl || book.path.includes('://')) {
    return '';
  }
  return `${info.sliceUrl}?path=${encode(book.path)}&offset=${offset}&length=${length}&type=${encode(type)}`;
}

/**
 * A reader of one web book's bytes.
 * @param url the book's address.
 * @returns its ReadAt.
 */
export function webReadAt(url: string): ReadAt {
  return (offset: number, length: number) => readRange(url, offset, length);
}

/**
 * A book's https address from its path in a list: an address of its own,
 * or a name beside the list (its parts URL-encoded).
 * @param path the path.
 * @param listUrl the list's address.
 * @returns the address ('' = not https: left out).
 */
function bookUrl(path: string, listUrl: string): string {
  if (path.includes('://')) {
    return /^https:\/\//i.test(path) ? path : '';
  }
  const folder = listUrl.slice(0, listUrl.lastIndexOf('/') + 1);
  return folder + path.split('/').map(encode).join('/');
}

/**
 * A web book's size: one byte asked, the whole from Content-Range
 * ("bytes 0-0/27390464").
 * @param url the book.
 * @returns the size, or -1.
 */
async function sizeOf(url: string): Promise<number> {
  try {
    const answer = await http({method: 'GET', url, headers: {Range: 'bytes=0-0'}, binary: true, timeoutMs: WEB_TIMEOUT_MS});
    const range = answer.header('Content-Range');
    const size = answer.status === 206 ? Number(range.slice(range.lastIndexOf('/') + 1).trim()) : NaN;
    return Number.isFinite(size) && size > 0 ? size : -1;
  } catch {
    return -1;
  }
}

/**
 * The web libraries' lists, as ReaderTVOS's StreamLibrary does them: a
 * library's list (library.json) is asked for only while that library is
 * shown - nothing goes to the web for one never chosen - again every minute
 * until it answers; the list is kept between runs, its books faint until
 * it has answered this run. A book without a size in the list is asked for
 * one byte once (its size kept with the list).
 */
export class WebLibraries {
  /** Each library's list, by id. */
  private state: Record<string, WebState> = {};
  /** Who is told. */
  private listeners = new Set<(state: Record<string, WebState>) => void>();
  /** A list is being asked for, by id. */
  private asking = new Set<string>();
  /** When each list was last asked for (ms), by id. */
  private askedAt = new Map<string, number>();
  /** The kept lists have been read back. */
  private loaded = false;

  /**
   * Listens; returns the call that stops listening. Told the state at once.
   * @param listener told at every change.
   * @returns a function that removes it.
   */
  listen(listener: (state: Record<string, WebState>) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** The state now. */
  get current(): Record<string, WebState> {
    return this.state;
  }

  /**
   * The lists of the last run read back (once, at the start): shown faint
   * until their library answers.
   */
  async load(): Promise<void> {
    if (this.loaded) {
      return;
    }
    this.loaded = true;
    try {
      const text = await Storage.getItem(KEY_WEB_LISTS);
      const kept = text ? JSON.parse(text) : null;
      if (kept && typeof kept === 'object') {
        const next: Record<string, WebState> = {};
        let count = 0;
        for (const id of Object.keys(kept)) {
          if (Array.isArray(kept[id])) {
            next[id] = {books: kept[id], answered: false, why: ''};
            count += kept[id].length;
          }
        }
        this.set(next);
        log(`library: ${Object.keys(next).length} web list(s) kept, ${count} book(s) - faint until they answer`);
      }
    } catch (e) {
      log('library: the kept web lists not read - ' + errorText(e));
    }
  }

  /**
   * The library shown is asked for its list, unless it answered this run or
   * was asked less than a minute ago (the library screen calls this while
   * it is shown).
   * @param id the library shown.
   */
  look(id: string): void {
    const info = libraryInfo(id);
    if (!info.listUrl || this.asking.has(id)) {
      return;
    }
    const now = this.state[id];
    if (now && now.answered) {
      return;
    }
    const at = this.askedAt.get(id);
    if (at !== undefined && Date.now() - at < LOOK_AGAIN_MS) {
      return;
    }
    this.askedAt.set(id, Date.now());
    this.asking.add(id);
    this.readList(info).finally(() => this.asking.delete(id));
  }

  /**
   * Asks a library for its list.
   * @param info the library.
   */
  private async readList(info: LibraryInfo): Promise<void> {
    const started = Date.now();
    const before = this.state[info.id];
    try {
      const answer = await http({method: 'GET', url: info.listUrl, timeoutMs: WEB_TIMEOUT_MS});
      if (answer.status !== 200) {
        throw new Error(`HTTP ${answer.status}`);
      }
      let json: any;
      try {
        json = JSON.parse(answer.text);
      } catch {
        throw new Error('its answer is not a list');
      }
      if (!json || !Array.isArray(json.books)) {
        throw new Error('its answer is not a list');
      }
      const known = new Map((before ? before.books : []).map((b) => [b.path, b]));
      const books: WebBook[] = [];
      for (const item of json.books) {
        const path = item && typeof item.path === 'string' ? item.path : '';
        if (!path) {
          continue;
        }
        const url = bookUrl(path, info.listUrl);
        if (!url) {
          log(`library: ${path} left out - not an https address`);
          continue;
        }
        let size = typeof item.size === 'number' && item.size > 0 ? item.size : -1;
        if (size < 0) {
          const kept = known.get(path);
          size = kept && kept.url === url && kept.size > 0 ? kept.size : await sizeOf(url);
          if (!kept || kept.size !== size) {
            log(`library: ${path} - ${size > 0 ? `its size asked: ${size} bytes` : 'no size (cannot be read)'}`);
          }
        }
        books.push({path, url, size});
      }
      this.set({...this.state, [info.id]: {books, answered: true, why: ''}});
      log(`library: ${info.name}'s list - ${books.length} book(s) in ${Date.now() - started} ms`);
      const lists: Record<string, WebBook[]> = {};
      for (const id of Object.keys(this.state)) {
        lists[id] = this.state[id].books;
      }
      Storage.setItem(KEY_WEB_LISTS, JSON.stringify(lists)).catch((e) =>
        log('library: the web lists not kept - ' + errorText(e)),
      );
    } catch (e) {
      const why = errorText(e);
      this.set({...this.state, [info.id]: {books: before ? before.books : [], answered: false, why}});
      log(`library: ${info.name} did not answer - ${why} (asked again in a minute)`);
    }
  }

  /**
   * Tells the listeners.
   * @param next the new state.
   */
  private set(next: Record<string, WebState>): void {
    this.state = next;
    this.listeners.forEach((listener) => listener(next));
  }
}
