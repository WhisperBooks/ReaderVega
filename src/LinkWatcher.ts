// ReaderVega - epubunum's reader for Vega Fire TV.

import {errorText, log} from './Log';
import {getBooks, getInfo, LINK_HTTP_PORT, LinkBook, tokenFor} from './Link';

/** How often BookManager is asked GET /info (TLinkFinder.Watch: 2 s). */
const INFO_MS = 2000;
/** How often a paired BookManager is asked /books (20 s, as the other readers). */
const BOOKS_MS = 20000;
/** Misses in a row before BookManager counts as gone (the ten ports are tried again). */
const MISSES_GONE = 3;

/** What the watcher knows. */
export interface LinkState {
  /** The address watched ('' = none typed). */
  host: string;
  /** The port BookManager answered on (0 = not found). */
  port: number;
  /** BookManager's name (from /info). */
  name: string;
  /** The token kept for that name ('' = not paired). */
  token: string;
  /** BookManager answers now. */
  up: boolean;
  /** /info said the token is good. */
  paired: boolean;
  /** Its books (the last /books). */
  books: LinkBook[];
  /** What went wrong last ('' = nothing). */
  why: string;
}

/** Told of every change. */
export type LinkListener = (state: LinkState) => void;

/**
 * Watches one BookManager by its typed address (notes/Link-protocol.md 4):
 * GET /info every 2 s (the ten ports tried until one answers), /books every
 * 20 s while paired. One instance for the app's life; start() with a new
 * address restarts it.
 */
export class LinkWatcher {
  /** The state, replaced (never changed in place) at every change. */
  private state: LinkState = {host: '', port: 0, name: '', token: '', up: false, paired: false, books: [], why: ''};
  /** Who is told. */
  private listeners = new Set<LinkListener>();
  /** The /info timer. */
  private infoTimer: ReturnType<typeof setInterval> | null = null;
  /** When /books was last asked (ms). */
  private booksAt = 0;
  /** A call on its way (one at a time). */
  private busy = false;
  /** /info misses in a row. */
  private misses = 0;
  /** Bumped at every start(): a late answer for an older address is dropped. */
  private generation = 0;

  /**
   * Listens; returns the call that stops listening. The listener is told the
   * state at once.
   * @param listener told at every change.
   * @returns a function that removes it.
   */
  listen(listener: LinkListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** The state now. */
  get current(): LinkState {
    return this.state;
  }

  /**
   * Watches an address (stops watching the one before).
   * @param host BookManager's address ('' = watch nothing).
   */
  start(host: string): void {
    this.stop();
    this.generation++;
    this.misses = 0;
    this.booksAt = 0;
    this.set({host, port: 0, name: '', token: '', up: false, paired: false, books: [], why: ''});
    if (!host) {
      return;
    }
    log(`link: watching ${host}`);
    this.tick();
    this.infoTimer = setInterval(() => this.tick(), INFO_MS);
  }

  /** Stops watching. */
  stop(): void {
    if (this.infoTimer) {
      clearInterval(this.infoTimer);
      this.infoTimer = null;
    }
  }

  /**
   * A token was just given (pairing): kept in the state, /books asked now.
   * @param token the token.
   */
  paired(token: string): void {
    this.set({...this.state, token, paired: true});
    this.booksAt = 0;
    this.tick();
  }

  /**
   * Replaces the state and tells the listeners.
   * @param next the new state.
   */
  private set(next: LinkState): void {
    this.state = next;
    this.listeners.forEach((l) => l(next));
  }

  /** One round: /info (finding the port first), then /books when due. */
  private async tick(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    const gen = this.generation;
    const s = this.state;
    try {
      const ports = s.port ? [s.port] : Array.from({length: 10}, (_, i) => LINK_HTTP_PORT + i);
      let found = false;
      for (const port of ports) {
        try {
          const token = s.name ? s.token : '';
          const {info} = await getInfo(s.host, port, token);
          if (gen !== this.generation) {
            return;
          }
          let kept = token;
          if (info.name !== s.name) {
            kept = await tokenFor(info.name);
          }
          let paired = info.paired;
          if (kept !== token) {
            paired = (await getInfo(s.host, port, kept)).info.paired;
          }
          if (!s.up || s.name !== info.name || s.paired !== paired) {
            log(`link: ${info.app} "${info.name}" on ${s.host}:${port}, paired ${paired}`);
          }
          this.misses = 0;
          this.set({...this.state, port, name: info.name, token: kept, up: true, paired, why: ''});
          found = true;
          break;
        } catch (e) {
          if (s.port) {
            throw e;
          }
        }
      }
      if (!found && gen === this.generation) {
        this.miss('no BookManager on the ten ports');
      }
    } catch (e) {
      if (gen === this.generation) {
        this.miss(errorText(e));
      }
    }
    try {
      const now = Date.now();
      const t = this.state;
      if (gen === this.generation && t.up && t.paired && now - this.booksAt >= BOOKS_MS) {
        this.booksAt = now;
        const started = now;
        const books = await getBooks(t.host, t.port, t.token);
        if (gen === this.generation) {
          if (books.length !== t.books.length) {
            log(`link: ${books.length} books in ${Date.now() - started} ms`);
          }
          this.set({...this.state, books});
        }
      }
    } catch (e) {
      log('link: books - ' + errorText(e));
    } finally {
      this.busy = false;
    }
  }

  /**
   * A round without an answer: gone after three (the port forgotten - it
   * may have moved).
   * @param why what went wrong.
   */
  private miss(why: string): void {
    this.misses++;
    if (this.misses === MISSES_GONE) {
      log(`link: ${this.state.host} not answering - ${why}`);
    }
    if (this.misses >= MISSES_GONE) {
      this.set({...this.state, port: 0, up: false, why});
    }
  }
}
