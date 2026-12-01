// ReaderVega - epubunum's reader for Vega Fire TV.

import {
  audioType,
  Block,
  Chapter,
  chapterBlocks,
  Clip,
  EpubArchive,
  folderOf,
  lastClipsWay,
  overlayClipsFromBytes,
  readContents,
  readPackage,
} from './Epub';
import {errorText, log} from './Log';
import {Sound, SoundState} from './Sound';
import {Slicer} from './Slice';
import {Storage} from './Storage';
import {ReadAt} from './Zip';

/** An entry of the book's contents, placed in its chapters. */
export interface ContentsItem {
  /** Its title. */
  title: string;
  /** Its depth (0 = the top). */
  level: number;
  /** The chapter (spine document) it is in. */
  chapter: number;
  /** The element it points at ('' = the chapter's start). */
  fragment: string;
}

/** What the page shows. */
export interface BookState {
  /** A book is open (or opening). */
  open: boolean;
  /** Its title. */
  title: string;
  /** Its author. */
  author: string;
  /** What it is doing ('' = nothing: "Opening Foundation", "Reading chapter 3 of 60" - no dots: they read as a cut-off line). */
  busy: string;
  /** Why it cannot be read ('' = it can). */
  problem: string;
  /** The chapter shown (0 = the first spine document - NOT the book's chapter number). */
  chapter: number;
  /** Its name from the book's contents ('' = none known). */
  chapterTitle: string;
  /** The book's contents ([] = none). */
  contents: ContentsItem[];
  /** How many chapters. */
  chapters: number;
  /** The chapter's blocks. */
  blocks: Block[];
  /** The block in the middle of the screen. */
  cursor: number;
  /** The id of the text being read ('' = none lit). */
  litId: string;
  /** The block the lit text is in (-1 = none). */
  litBlock: number;
  /** The ids of the sentence around the lit text, space-separated ('' = none). */
  litUnit: string;
  /** The sound plays (the book's wish - the player may still be loading). */
  playing: boolean;
  /** How far through the book the cursor is, 0 - 1 (by the spine files' sizes, and the text before the cursor in the file shown). */
  progress: number;
}

/** Told at every change. */
export type BookListener = (state: BookState) => void;

/** Makes the /slice address of part of the book ('' = none: the book's sound cannot be played). */
export type SliceFor = (offset: number, length: number, type: string) => string;

/** The state with no book. */
const CLOSED: BookState = {
  open: false,
  title: '',
  author: '',
  busy: '',
  problem: '',
  chapter: 0,
  chapterTitle: '',
  progress: 0,
  contents: [],
  chapters: 0,
  blocks: [],
  cursor: 0,
  litId: '',
  litBlock: -1,
  litUnit: '',
  playing: false,
};

/** Within this of a clip's start counts as its start (the timeupdate's step is 0.25 s). */
const EARLY = 0.02;
/** Sentence back within this many seconds of a sentence's start goes to the one before. */
const BACK_GRACE = 1.5;
/** Storage key of the places: a JSON object, a book's identity -> its Place. */
const KEY_PLACES = 'places';
/** Storage key of when each book was last opened here: a JSON object, a book's identity -> ms since 1970 (the library's Recent). */
const KEY_OPENED = 'opened';
/** A place is kept at most this often while reading, ms (and at once at a pause, a move, a close). */
const SAVE_EVERY_MS = 2000;

/** Where a book was left. */
interface Place {
  /** The chapter (its index in the spine's XHTML documents). */
  chapter: number;
  /** The id of the text lit or at the cursor ('' = the chapter's start). */
  id: string;
}

/**
 * A book's identity, as the other readers keep it: its dc:identifier and its
 * title (some books share a made-up identifier); the file's name when it has
 * neither.
 * @param identifier dc:identifier.
 * @param title dc:title.
 * @param name the file's name.
 * @returns the identity.
 */
export function identityOf(identifier: string, title: string, name: string): string {
  return identifier || title ? identifier + '|' + title : name;
}

/**
 * An open book, as ReaderTVOS's BookModel: its chapters read when shown
 * (the XHTML as blocks, the SMIL's clips), the sound played where it lies in
 * the book, the clip being read lit and the page following it. Within one
 * audio file the sound plays straight through; only a clip in another file,
 * or earlier in the file, is sought. Past a chapter's last clip the sound
 * plays on and the next chapter is read.
 */
export class Book {
  /** The sound. */
  private readonly sound: Sound;
  /** Who is told. */
  private listeners = new Set<BookListener>();
  /** The state. */
  private state: BookState = CLOSED;
  /** The book's ZIP. */
  private zip: EpubArchive | null = null;
  /** Its /slice addresses. */
  private sliceFor: SliceFor | null = null;
  /** Its chapters. */
  private chapterList: Chapter[] = [];
  /** A book plays as soon as it opens, from its kept place (the menu's Autoplay - zip 30). */
  autoplay = true;
  /** Each spine file's start in the book's text, bytes (its uncompressed size summed); the last = the whole. */
  private chapterStarts: number[] = [0];
  /** Each block's start in the chapter shown, characters; the last = the whole. */
  private blockStarts: number[] = [0];
  /** The chapter's clips. */
  private clips: Clip[] = [];
  /** Each audio file's /slice address. */
  private audioUrls = new Map<string, string>();
  /** Each audio file that cannot be played, why. */
  private audioWhy = new Map<string, string>();
  /** The block each element id is in. */
  private blockOf = new Map<string, number>();
  /** Each clip's sentence: its first and last clip. */
  private sentenceOf: [number, number][] = [];
  /** The clip being played. */
  private clipIndex = 0;
  /** The clip lit (-1 = none). */
  private litIndex = -1;
  /** The sound's last time. */
  private lastTime = 0;
  /** Play when the chapter being read is shown. */
  private playWhenShown = false;
  /** The sound plays on into the chapter being read. */
  private playingOn = false;
  /** Light the next chapter's last sentence when shown (sentence back). */
  private pendingLastSentence = false;
  /** The speed. */
  private rate = 1;
  /** Counts opens and closes: late answers of an earlier one are dropped. */
  private generation = 0;
  /** The open book's identity ('' = none). */
  private identity = '';
  /** Every book's place, read at the first open. */
  private places: Record<string, Place> | null = null;
  /** When each book was last opened, by identity (read at the start - loadOpened). */
  private opened: Record<string, number> = {};
  /** The id to go to when the chapter being read is shown ('' = its start). */
  private pendingAt = '';
  /** When the place was last kept, ms. */
  private savedAt = 0;
  /** The chapter's contents entries, by the block each starts at. */
  private sections: {block: number; title: string}[] = [];
  /** The last contents entry before the chapter ('' = none). */
  private titleBefore = '';
  /** Show the chapter being read at its last block (Up past a chapter's top). */
  private pendingEnd = false;
  /** The player played at its last report (its own state, not the reader's wish). */
  private playerPlaying = false;

  /**
   * A book model over the app's sound.
   * @param sound the sound.
   */
  constructor(sound: Sound) {
    this.sound = sound;
    sound.listen((s) => this.tick(s));
  }

  /**
   * Listens; returns the call that stops listening.
   * @param listener told at every change.
   * @returns a function that removes it.
   */
  listen(listener: BookListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** The state now. */
  get current(): BookState {
    return this.state;
  }

  /**
   * Changes the state and tells the listeners.
   * @param change what changes.
   */
  private set(change: Partial<BookState>): void {
    this.state = {...this.state, ...change};
    if ('blocks' in change) {
      this.blockStarts = [0];
      for (const b of this.state.blocks) {
        const n = b.segments.reduce((sum, g) => sum + g.text.length, 0);
        this.blockStarts.push(this.blockStarts[this.blockStarts.length - 1] + n);
      }
    }
    if ('cursor' in change || 'blocks' in change || 'chapter' in change) {
      const progress = this.progressAt();
      if (Math.abs(progress - this.state.progress) > 0.0001) {
        this.state = {...this.state, progress};
      }
    }
    if ('cursor' in change || 'blocks' in change) {
      // the name follows the reading (a book with its chapters in one file)
      const title = this.titleAt(this.state.cursor);
      if (title !== this.state.chapterTitle) {
        this.state = {...this.state, chapterTitle: title};
      }
    }
    this.listeners.forEach((l) => l(this.state));
  }

  /**
   * How far through the book the cursor is: the spine files before the one
   * shown by their sizes, and in it the text before the cursor's block.
   * @returns 0 - 1.
   */
  private progressAt(): number {
    const starts = this.chapterStarts;
    const whole = starts[starts.length - 1];
    const c = this.state.chapter;
    if (whole <= 0 || c < 0 || c + 1 >= starts.length) {
      return 0;
    }
    const text = this.blockStarts[this.blockStarts.length - 1];
    const cursor = Math.min(Math.max(this.state.cursor, 0), this.blockStarts.length - 1);
    const within = text > 0 ? this.blockStarts[cursor] / text : 0;
    return Math.min(1, (starts[c] + (starts[c + 1] - starts[c]) * within) / whole);
  }

  /**
   * Opens a book: its directory and package read, the first chapter with a
   * media overlay shown.
   * @param name its name (shown until the title is read).
   * @param size its size.
   * @param readAt reads its bytes.
   * @param sliceFor makes the /slice address of a part of it.
   */
  async open(name: string, size: number, readAt: ReadAt, sliceFor: SliceFor): Promise<void> {
    await this.close();
    const mine = ++this.generation;
    this.set({...CLOSED, open: true, title: name, busy: `Opening ${name}`});
    const started = Date.now();
    try {
      const zip = await EpubArchive.open(size, readAt);
      const pkg = await readPackage(zip);
      if (mine !== this.generation) {
        return;
      }
      this.zip = zip;
      this.sliceFor = sliceFor;
      this.chapterList = pkg.chapters;
      this.chapterStarts = [0];
      for (const c of pkg.chapters) {
        const entry = zip.entries.get(c.path);
        this.chapterStarts.push(this.chapterStarts[this.chapterStarts.length - 1] + (entry ? entry.size : 0));
      }
      const read = pkg.chapters.filter((c) => c.overlay).length;
      log(
        `book: "${pkg.title}" - ${zip.entries.size} entries, ${pkg.chapters.length} chapters ` +
          `(${read} with a media overlay), ${Date.now() - started} ms`,
      );
      const toc = await readContents(zip, pkg);
      const contents: ContentsItem[] = [];
      for (const entry of toc) {
        const chapter = pkg.chapters.findIndex((c) => c.path === entry.path);
        if (chapter >= 0) {
          contents.push({title: entry.title, level: entry.level, chapter, fragment: entry.fragment});
        }
      }
      log(`book: ${contents.length} in the contents (${toc.length} read)`);
      this.set({title: pkg.title || name, author: pkg.author, chapters: pkg.chapters.length, contents});
      if (!pkg.chapters.length) {
        this.set({busy: '', problem: 'This book has no chapters to read.'});
        return;
      }
      this.identity = identityOf(pkg.identifier, pkg.title, name);
      this.opened = {...this.opened, [this.identity]: Date.now()};
      Storage.setItem(KEY_OPENED, JSON.stringify(this.opened)).catch((e) =>
        log('book: the opened time not kept - ' + errorText(e)),
      );
      const places = await this.loadPlaces();
      if (mine !== this.generation) {
        return;
      }
      const kept = places[this.identity];
      if (kept && kept.chapter >= 0 && kept.chapter < pkg.chapters.length) {
        log(`book: its place kept - chapter ${kept.chapter + 1}${kept.id ? ', at ' + kept.id : ''}`);
        this.pendingAt = kept.id;
        await this.show(kept.chapter, 1);
      } else {
        const first = Math.max(0, pkg.chapters.findIndex((c) => c.overlay !== ''));
        await this.show(first, 1);
      }
      if (this.autoplay && mine === this.generation && !this.state.problem && !this.state.playing) {
        log('sound: autoplay');
        this.play();
      }
    } catch (e) {
      if (mine === this.generation) {
        log('book: ' + errorText(e));
        this.set({busy: '', problem: errorText(e)});
      }
    }
  }

  /** Closes the book: its place kept, the sound stopped. */
  async close(): Promise<void> {
    this.savePlace(true);
    this.sections = [];
    this.titleBefore = '';
    this.pendingEnd = false;
    this.identity = '';
    this.pendingAt = '';
    this.generation++;
    this.zip = null;
    this.sliceFor = null;
    this.chapterList = [];
    this.clips = [];
    this.audioUrls.clear();
    this.audioWhy.clear();
    this.blockOf.clear();
    this.playWhenShown = false;
    this.playingOn = false;
    this.pendingLastSentence = false;
    this.litIndex = -1;
    if (this.state.open) {
      this.set(CLOSED);
    }
    await this.sound.stop();
  }

  /**
   * Reads and shows a chapter (an empty one passed, the way it was going).
   * @param index the chapter.
   * @param step 1 or -1.
   */
  private async show(index: number, step: number): Promise<void> {
    const zip = this.zip;
    const sliceFor = this.sliceFor;
    if (!zip || !sliceFor || index < 0 || index >= this.chapterList.length) {
      return;
    }
    const mine = this.generation;
    const item = this.chapterList[index];
    const title = this.titleOf(index);
    this.set({busy: `Reading ${title || this.state.title}`});
    const started = Date.now();
    let blocks: Block[] = [];
    let clips: Clip[] = [];
    try {
      // each step timed, the thread given back every 40 ms (zip 44 - zip 43's crash)
      const slicer = new Slicer();
      const kb = (path: string) => {
        const e = zip.entries.get(path);
        return e ? `${Math.round(e.size / 1024)} KB${e.method === 8 ? ` (${Math.round(e.compressedSize / 1024)} KB deflated)` : ''}` : '?';
      };
      const xhtml = await zip.text(item.path, slicer);
      const tx = zip.lastTimes;
      let t = Date.now();
      blocks = await chapterBlocks(xhtml, slicer);
      let timed = `XHTML ${kb(item.path)} read ${tx.read} ms, inflated ${tx.inflate}, text ${tx.decode}, ${blocks.length} blocks ${Date.now() - t}`;
      if (item.overlay) {
        // the SMIL read from its bytes (zip 45), the quick way when it is plain (zip 46)
        const smil = await zip.data(item.overlay, slicer);
        const ts = zip.lastTimes;
        t = Date.now();
        clips = await overlayClipsFromBytes(smil, folderOf(item.overlay), slicer);
        timed += `; SMIL ${kb(item.overlay)} read ${ts.read} ms, inflated ${ts.inflate}, ${clips.length} clips (${lastClipsWay}) ${Date.now() - t}`;
      }
      log(`book: chapter ${index + 1} timed - ${timed}; the thread given back ${slicer.pauses} times`);
      // where each audio file lies in the book: played from there
      for (const audio of new Set(clips.map((c) => c.audio))) {
        if (this.audioUrls.has(audio) || this.audioWhy.has(audio)) {
          continue;
        }
        const entry = zip.entries.get(audio);
        if (!entry) {
          this.audioWhy.set(audio, 'not in the book');
        } else if (entry.method !== 0) {
          this.audioWhy.set(audio, 'compressed in the book (only stored audio is played where it lies)');
        } else {
          const offset = await zip.dataOffset(audio);
          const url = sliceFor(offset, entry.size, audioType(audio) || 'audio/mp4');
          if (url) {
            this.audioUrls.set(audio, url);
            log(`sound: ${audio} at ${offset}, ${(entry.size / 1048576).toFixed(1)} MB`);
          } else {
            this.audioWhy.set(audio, 'its library has no /slice for this book');
          }
        }
      }
    } catch (e) {
      log(`book: chapter ${index + 1} not read - ${errorText(e)}`);
    }
    if (mine !== this.generation) {
      return;
    }
    if (!blocks.length && index + step >= 0 && index + step < this.chapterList.length) {
      await this.show(index + step, step);
      return;
    }
    this.clips = clips;
    this.blockOf.clear();
    const clipIds = new Set(clips.map((c) => c.textId));
    const textOf = new Map<string, string>();
    for (const block of blocks) {
      let lastClip = '';
      for (const seg of block.segments) {
        for (const id of seg.ids) {
          if (!this.blockOf.has(id)) {
            this.blockOf.set(id, block.id);
          }
        }
        const clip = seg.ids.find((id) => clipIds.has(id));
        if (clip) {
          lastClip = clip;
          textOf.set(clip, (textOf.get(clip) || '') + seg.text);
        } else if (lastClip) {
          // the comma or full stop after a word ends its sentence
          textOf.set(lastClip, (textOf.get(lastClip) || '') + seg.text);
        }
      }
    }
    this.makeSentences(clips.map((c) => textOf.get(c.textId) || ''));
    this.litIndex = -1;
    this.clipIndex = 0;
    const found = clips.filter((c) => this.blockOf.has(c.textId)).length;
    log(
      `book: chapter ${index + 1} of ${this.chapterList.length} - ${blocks.length} blocks, ${clips.length} clips` +
        (clips.length ? ` (${found} found in the text)` : '') +
        `, ${Date.now() - started} ms`,
    );
    for (const [audio, why] of this.audioWhy) {
      if (clips.some((c) => c.audio === audio)) {
        log(`sound: ${audio} cannot be played - ${why}`);
      }
    }
    // where the contents' entries for this chapter start in it
    this.titleBefore = '';
    this.sections = [];
    for (const item of this.state.contents) {
      if (item.chapter < index) {
        this.titleBefore = item.title;
      } else if (item.chapter === index) {
        const block = item.fragment ? this.blockOf.get(item.fragment) : 0;
        if (block !== undefined) {
          this.sections.push({block, title: item.title});
        }
      }
    }
    this.sections.sort((a, b) => a.block - b.block);
    this.set({
      busy: '',
      chapter: index,
      blocks,
      cursor: 0,
      litId: '',
      litBlock: -1,
      litUnit: '',
    });
    const at = this.pendingAt;
    this.pendingAt = '';
    if (this.pendingEnd) {
      this.pendingEnd = false;
      this.set({cursor: Math.max(blocks.length - 1, 0)});
    }
    if (this.pendingLastSentence && clips.length) {
      this.pendingLastSentence = false;
      const start = this.sentenceStart(clips.length - 1);
      this.clipIndex = start;
      this.light(start);
    } else if (at) {
      // the place kept: its word lit (Play starts there), else its block
      const clip = clips.findIndex((c) => c.textId === at);
      if (clip >= 0) {
        this.clipIndex = clip;
        this.light(clip);
      } else if (this.blockOf.has(at)) {
        this.set({cursor: this.blockOf.get(at) ?? 0});
      }
    }
    this.pendingLastSentence = false;
    this.savePlace(true);
    this.prepareSound();
    if (this.playingOn) {
      this.carryOn();
    } else if (this.playWhenShown) {
      this.playWhenShown = false;
      this.play();
    }
  }

  /**
   * The name of the part of the chapter a block is in: the last contents
   * entry starting at or before it in this chapter, else the last one
   * before the chapter.
   * @param block the block.
   * @returns the name ('' = none).
   */
  private titleAt(block: number): string {
    let title = this.titleBefore;
    for (const section of this.sections) {
      if (section.block > block) {
        break;
      }
      title = section.title;
    }
    return title;
  }

  /**
   * A chapter's name from the contents: its own first entry, else the last
   * entry before it (a chapter split into several documents).
   * @param index the chapter (spine document).
   * @returns the name ('' = none).
   */
  private titleOf(index: number): string {
    let before = '';
    for (const item of this.state.contents) {
      if (item.chapter === index) {
        return item.title;
      }
      if (item.chapter < index) {
        before = item.title;
      }
    }
    return before;
  }

  /**
   * Each clip's sentence: a sentence ends after ".", "!" or "?" (quotes and
   * brackets after it allowed), or at its block's end.
   * @param texts each clip's text and what follows it up to the next clip.
   */
  private makeSentences(texts: string[]): void {
    this.sentenceOf = [];
    let start = 0;
    for (let i = 0; i < this.clips.length; i++) {
      const trimmed = texts[i].replace(/[\s"'\u2019\u201d)\]]+$/, '');
      const last = trimmed.slice(-1);
      const blockEnds =
        i + 1 >= this.clips.length ||
        this.blockOf.get(this.clips[i + 1].textId) !== this.blockOf.get(this.clips[i].textId);
      if (blockEnds || (last !== '' && '.!?'.includes(last))) {
        for (let k = start; k <= i; k++) {
          this.sentenceOf[k] = [start, i];
        }
        start = i + 1;
      }
    }
  }

  /**
   * A clip's sentence's first clip.
   * @param index the clip.
   * @returns its sentence's first clip.
   */
  private sentenceStart(index: number): number {
    const s = this.sentenceOf[index];
    return s ? s[0] : index;
  }

  /**
   * The next chapter (1) or the one before (-1); the sound goes on there
   * when it was playing.
   * @param step 1 or -1.
   */
  async go(step: number): Promise<void> {
    if (this.state.busy || !this.chapterList.length) {
      return;
    }
    const next = this.state.chapter + step;
    if (next < 0 || next >= this.chapterList.length) {
      return;
    }
    const wasPlaying = this.state.playing;
    this.sound.pause();
    this.playingOn = false;
    this.playWhenShown = wasPlaying;
    this.set({playing: false});
    await this.show(next, step);
  }

  /**
   * Moves the page a block up (-1) or down (1); while playing, the sound
   * goes on from there - unless it would start at the clip already lit.
   * @param step -1 or 1.
   */
  move(step: number): void {
    const s = this.state;
    if (s.busy) {
      return;
    }
    const raw = s.cursor + step;
    // past the chapter's top or foot: the file before (at its end) or the
    // next - every page can be reached, the ones without a voice included
    if (raw < 0 && s.chapter > 0) {
      this.pendingEnd = true;
      this.go(-1);
      return;
    }
    if (raw > s.blocks.length - 1 && s.chapter + 1 < this.chapterList.length) {
      this.go(1);
      return;
    }
    const next = Math.min(Math.max(raw, 0), Math.max(s.blocks.length - 1, 0));
    if (next === s.cursor) {
      return;
    }
    this.set({cursor: next});
    if (s.playing) {
      if (this.clips.length && this.startIndex() === this.litIndex) {
        return;
      }
      this.play();
    } else {
      // paused: the block's first word lit (Play starts there, the place
      // kept there); a block without a voice - the cursor's bar only
      const first = this.clips.findIndex((c) => this.blockOf.get(c.textId) === next);
      if (first >= 0) {
        this.light(first);
      } else {
        this.litIndex = -1;
        this.set({litId: '', litBlock: -1, litUnit: ''});
      }
      this.savePlace(true);
    }
  }

  /**
   * The sentence before (-1) or after (1) the one being read (ReaderTVOS's
   * Left / Right): on = the next sentence's start; back = this sentence's
   * start, or the one before when at its start. Past the chapter's ends =
   * the next / the one before.
   * @param step -1 or 1.
   */
  sentence(step: number): void {
    if (this.state.busy || !this.chapterList.length) {
      return;
    }
    const clips = this.clips;
    if (!clips.length) {
      this.go(step);
      return;
    }
    if (this.litIndex < 0 || this.litIndex >= clips.length) {
      const first = clips.findIndex((c) => (this.blockOf.get(c.textId) ?? -1) >= this.state.cursor);
      this.goClip(first < 0 ? clips.length - 1 : first);
      return;
    }
    const current = this.litIndex;
    const start = this.sentenceStart(current);
    if (step > 0) {
      const end = this.sentenceOf[current] ? this.sentenceOf[current][1] : current;
      if (end + 1 < clips.length) {
        this.goClip(end + 1);
      } else if (this.state.chapter + 1 < this.chapterList.length) {
        this.go(1);
      }
      return;
    }
    const atStart =
      this.state.playing && this.audioUrls.get(clips[start].audio) === this.sound.url
        ? this.lastTime - clips[start].begin < BACK_GRACE
        : current <= start;
    if (!atStart) {
      this.goClip(start);
    } else if (start > 0) {
      this.goClip(this.sentenceStart(start - 1));
    } else if (this.state.chapter > 0) {
      this.pendingLastSentence = true;
      this.go(-1);
    }
  }

  /**
   * Goes to a clip by hand: playing, it plays from there; paused, it is lit
   * (Play starts there).
   * @param index the clip.
   */
  private goClip(index: number): void {
    if (this.state.playing) {
      this.startClip(index);
    } else {
      this.clipIndex = index;
      this.light(index);
    }
  }

  /** Play / pause. */
  togglePlay(): void {
    if (this.state.busy) {
      return;
    }
    if (this.state.playing) {
      this.sound.pause();
      this.set({playing: false});
      this.savePlace(true);
      log('sound: paused (the reader)');
    } else {
      this.play();
    }
  }

  /** Plays from the word lit on the cursor's block, else the first clip at or after it. */
  private play(): void {
    if (!this.clips.length) {
      // a page without a voice (a title page, an epigraph): the next
      // chapter that has one, from its start
      const next = this.chapterList.findIndex((c, i) => i > this.state.chapter && c.overlay !== '');
      if (next < 0) {
        log(`sound: chapter ${this.state.chapter + 1} has no media overlay, nor any after it`);
        return;
      }
      log(`sound: chapter ${this.state.chapter + 1} has no media overlay - playing from chapter ${next + 1}`);
      this.playWhenShown = true;
      this.show(next, 1);
      return;
    }
    this.startClip(this.startIndex());
  }

  /**
   * Paused on a chapter: the player loaded and sought to where Play will
   * start, so that Play is at once (the file already loaded: nothing).
   */
  private prepareSound(): void {
    if (this.state.playing || this.playingOn || this.playWhenShown || !this.clips.length) {
      return;
    }
    const clip = this.clips[this.startIndex()];
    const url = this.audioUrls.get(clip.audio);
    if (url && url !== this.sound.url) {
      this.sound.prepare(url, clip.begin, this.rate);
    }
  }

  /**
   * The clip Play starts at.
   * @returns its index.
   */
  private startIndex(): number {
    const s = this.state;
    if (this.litIndex >= 0 && this.litIndex < this.clips.length && s.litBlock === s.cursor) {
      return this.litIndex;
    }
    const i = this.clips.findIndex((c) => (this.blockOf.get(c.textId) ?? -1) >= s.cursor);
    return i < 0 ? 0 : i;
  }

  /**
   * Plays from a clip (a seek in the file loaded, else its file loaded).
   * @param index the clip.
   */
  private startClip(index: number): void {
    const clip = this.clips[index];
    const url = this.audioUrls.get(clip.audio);
    if (!url) {
      log(`sound: ${clip.audio} cannot be played - ${this.audioWhy.get(clip.audio) || 'not found'}`);
      this.set({playing: false});
      return;
    }
    this.clipIndex = index;
    this.litIndex = -1;
    this.light(index);
    this.set({playing: true});
    log(`sound: from clip ${index + 1} of ${this.clips.length} (${clip.textId}, ${clip.begin.toFixed(2)} s)`);
    this.sound.playFrom(url, clip.begin, this.rate);
  }

  /**
   * The contents entry the reading is in: the last one starting at or
   * before the cursor (0 when there are none).
   * @returns its index in state.contents.
   */
  entryNow(): number {
    const s = this.state;
    let best = 0;
    s.contents.forEach((item, i) => {
      if (item.chapter < s.chapter) {
        best = i;
      } else if (item.chapter === s.chapter) {
        const block = item.fragment ? this.blockOf.get(item.fragment) : 0;
        if (block !== undefined && block <= s.cursor) {
          best = i;
        }
      }
    });
    return best;
  }

  /**
   * Goes to a contents entry (the page's menu); the sound goes on there
   * when it was playing.
   * @param item the entry.
   */
  async goTo(item: ContentsItem): Promise<void> {
    if (this.state.busy || item.chapter < 0 || item.chapter >= this.chapterList.length) {
      return;
    }
    log(`book: contents - "${item.title}" (chapter ${item.chapter + 1}${item.fragment ? ', ' + item.fragment : ''})`);
    if (item.chapter === this.state.chapter) {
      // in the file shown: the cursor moved there
      const block = item.fragment ? this.blockOf.get(item.fragment) ?? 0 : 0;
      this.litIndex = -1;
      this.set({cursor: block, litId: '', litBlock: -1, litUnit: ''});
      if (this.state.playing) {
        this.play();
      } else {
        this.savePlace(true);
        this.prepareSound();
      }
      return;
    }
    const wasPlaying = this.state.playing;
    this.sound.pause();
    this.playingOn = false;
    this.playWhenShown = wasPlaying;
    this.pendingAt = item.fragment;
    this.set({playing: false});
    await this.show(item.chapter, 1);
  }

  /**
   * The speed.
   * @param rate the speed.
   */
  setRate(rate: number): void {
    this.rate = rate;
    this.sound.setRate(rate);
  }

  /**
   * The player played or paused WITHOUT the reader asking - Vega's media
   * session acts on the remote's Play/Pause button itself (zip 24's log:
   * "Player Session is performing pause operation"): the reader follows,
   * so its wish, the lit word and the place match the sound (zip 25).
   * @param s the sound's state.
   */
  private followPlayer(s: SoundState): void {
    if (!s.loaded) {
      this.playerPlaying = false;
      return;
    }
    if (s.playing === this.playerPlaying) {
      return;
    }
    const was = this.playerPlaying;
    this.playerPlaying = s.playing;
    if (s.playing && !this.state.playing && this.clips.length && !this.state.busy) {
      // played by the system: the reading goes on from the word lit
      const start = this.startIndex();
      log(`sound: played by the system at ${s.time.toFixed(2)} s - the reader follows`);
      this.clipIndex = start;
      this.set({playing: true});
      const clip = this.clips[start];
      if (this.audioUrls.get(clip.audio) !== this.sound.url || Math.abs(s.time - clip.begin) > 1) {
        this.startClip(start);
      }
    } else if (!s.playing && was && this.state.playing && s.settled && !s.ended) {
      log(`sound: paused by the system at ${s.time.toFixed(2)} s - the reader follows`);
      this.set({playing: false});
      this.savePlace(true);
    }
  }

  /**
   * The sound's time: the clip being read lit, the page following it.
   * @param s the sound's state.
   */
  private tick(s: SoundState): void {
    this.followPlayer(s);
    if (!this.state.playing || !s.loaded || !s.settled) {
      return;
    }
    const clips = this.clips;
    const time = s.time;
    this.lastTime = time;
    if (s.ended) {
      this.set({playing: false});
      log('sound: the end of the file');
      return;
    }
    if (this.clipIndex >= clips.length || this.playingOn || this.state.busy) {
      return;
    }
    let index = this.clipIndex;
    while (
      index + 1 < clips.length &&
      clips[index + 1].audio === clips[index].audio &&
      clips[index + 1].begin >= clips[index].begin &&
      time >= clips[index + 1].begin - EARLY
    ) {
      index++;
    }
    if (time >= clips[index].begin - EARLY && index !== this.litIndex) {
      this.clipIndex = index;
      this.light(index);
    }
    const clip = clips[index];
    if (time < clip.end - EARLY || index !== this.litIndex) {
      return;
    }
    if (index + 1 < clips.length) {
      const next = clips[index + 1];
      if (next.audio !== clip.audio || next.begin < clip.begin) {
        this.startClip(index + 1);
      }
      return;
    }
    // the chapter's last clip read: the sound plays on, the next chapter read
    if (this.state.chapter + 1 < this.chapterList.length) {
      log(`sound: chapter ${this.state.chapter + 1}'s end - the next read while the sound plays on`);
      this.playingOn = true;
      this.show(this.state.chapter + 1, 1);
    } else {
      this.sound.pause();
      this.set({playing: false});
      log("sound: the book's end");
    }
  }

  /** The next chapter came while the sound played on: lit where the sound is, sought only when it must be. */
  private carryOn(): void {
    this.playingOn = false;
    const first = this.clips[0];
    if (!this.state.playing || !first) {
      return;
    }
    const sameFile = this.audioUrls.get(first.audio) === this.sound.url && this.sound.url !== '';
    if (sameFile && first.begin >= this.lastTime - 1) {
      this.clipIndex = 0;
      this.litIndex = -1;
      log(`sound: chapter ${this.state.chapter + 1} - read on without a seek`);
    } else {
      this.startClip(0);
    }
  }

  /**
   * When each book was last opened, read back (once, at the start).
   */
  async loadOpened(): Promise<void> {
    try {
      const text = await Storage.getItem(KEY_OPENED);
      const read = text ? JSON.parse(text) : {};
      this.opened = read && typeof read === 'object' ? read : {};
    } catch (e) {
      log('book: the opened times not read - ' + errorText(e));
      this.opened = {};
    }
  }

  /**
   * When a book was last opened here.
   * @param identity its identity (identityOf).
   * @returns ms since 1970 (0 = never).
   */
  openedAt(identity: string): number {
    return this.opened[identity] || 0;
  }

  /**
   * Every book's place, read once.
   * @returns the places by identity.
   */
  private async loadPlaces(): Promise<Record<string, Place>> {
    if (!this.places) {
      try {
        const text = await Storage.getItem(KEY_PLACES);
        const read = text ? JSON.parse(text) : {};
        this.places = read && typeof read === 'object' ? read : {};
      } catch (e) {
        log('book: the places not read - ' + errorText(e));
        this.places = {};
      }
    }
    return this.places as Record<string, Place>;
  }

  /**
   * Keeps the open book's place: its chapter and the text lit, else the
   * first clip on the cursor's block, else that block's first id.
   * @param force now (else at most every SAVE_EVERY_MS).
   */
  private savePlace(force: boolean): void {
    const s = this.state;
    if (!this.identity || !this.places || !this.chapterList.length || s.busy || !s.blocks.length) {
      return;
    }
    const now = Date.now();
    if (!force && now - this.savedAt < SAVE_EVERY_MS) {
      return;
    }
    this.savedAt = now;
    let id = s.litId;
    if (!id) {
      const clip = this.clips.find((c) => this.blockOf.get(c.textId) === s.cursor);
      if (clip) {
        id = clip.textId;
      } else {
        const block = s.blocks[s.cursor];
        id = block?.segments.find((g) => g.ids.length)?.ids[0] ?? '';
      }
    }
    const before = this.places[this.identity];
    if (before && before.chapter === s.chapter && before.id === id) {
      return;
    }
    this.places[this.identity] = {chapter: s.chapter, id};
    Storage.setItem(KEY_PLACES, JSON.stringify(this.places)).catch((e) =>
      log('book: the place not kept - ' + errorText(e)),
    );
  }

  /**
   * Lights a clip's text and its sentence; the page follows it.
   * @param index the clip.
   */
  private light(index: number): void {
    this.litIndex = index;
    const id = this.clips[index].textId;
    const block = this.blockOf.get(id) ?? -1;
    const sentence = this.sentenceOf[index] || [index, index];
    const unit = this.clips
      .slice(sentence[0], sentence[1] + 1)
      .map((c) => c.textId)
      .join(' ');
    this.set({litId: id, litBlock: block, litUnit: unit, cursor: block >= 0 ? block : this.state.cursor});
    this.savePlace(false);
  }
}
