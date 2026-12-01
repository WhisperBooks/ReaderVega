// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {useEffect, useRef, useState} from 'react';
import {
  BackHandler,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {VERSION_TEXT} from './Version';
import {errorText, log, onLog} from './Log';
import {askPair, confirmPair, keepToken, readBook, readerId, sliceUrl} from './Link';
import {LinkState, LinkWatcher} from './LinkWatcher';
import {Sound} from './Sound';
import {Book, BookState, identityOf} from './Book';
import {Page} from './Page';
import {
  cleanHost,
  keepAutoplay,
  keepManagerHost,
  keepSpeed,
  keepLibrary,
  keepLibrarySort,
  keepTextSize,
  keptAutoplay,
  keptLibrary,
  keptLibrarySort,
  keptSpeed,
  keptTextSize,
  managerHost,
} from './Settings';
import {MENU_CLOSED, MENU_ROWS, MenuState, PageMenu, SPEEDS, TEXT_SIZES} from './PageMenu';
import {
  LIB_MENU_CLOSED,
  LibMenuState,
  LibRow,
  LIBRARY_ROWS,
  LIBRARY_SORTS,
  LibraryMenu,
  LibrarySort,
  libRowStepped,
  SORT_NAMES,
} from './LibraryMenu';
import {freeBytes} from './Files';
import {Storage} from './Storage';
import {CoverState, CoverStore} from './Covers';
import {
  BOOKMANAGER_ID,
  LIBRARIES,
  libraryInfo,
  PUBLIC_ID,
  WebLibraries,
  webReadAt,
  webSliceUrl,
  WebState,
} from './Libraries';
import {ReadAt} from './Zip';

/** Log lines shown at the foot of the screen. */
const LOG_SHOWN = 8;
/**
 * The remote's Play/Pause button: Vega's remote sends "play" for it (zip
 * 23's log, 2026-12-01 16:39 - every press, playing or not); the others in
 * case another remote names it so.
 */
const PLAY_KEYS = ['play', 'pause', 'playpause', 'play_pause'];
/** How long the system is given to act on the Play/Pause button before the reader does, ms. */
const PLAY_KEY_WAIT_MS = 400;
/** The page takes a new text size once Left / Right have rested this long, ms. */
const PAGE_SIZE_WAIT_MS = 600;

/** OK held this long on a cover opens that book's menu (the Apple TV's 0.5 s), ms. */
const HOLD_MS = 500;

/** OK is not taken on the page this soon after it opened (the press that chose the book), ms. */
const SELECT_GRACE_MS = 600;

/** The one watcher, for the app's life. */
const watcher = new LinkWatcher();
/** The book's sound, for the app's life. */
const sound = new Sound();
/** The open book, for the app's life. */
const book = new Book(sound);
/** The library's covers and titles, for the app's life. */
const covers = new CoverStore();
/** The web libraries' lists, for the app's life. */
const web = new WebLibraries();

/** A book in the library shown, whichever library it is from. */
interface LibraryItem {
  /** Its key: BookManager's path, or a web book's address (the covers' key too). */
  key: string;
  /** Its file name. */
  name: string;
  /** Its size. */
  size: number;
  /** It can be read now (its BookManager answers, its web list has answered). */
  available: boolean;
  /** Reads its bytes. */
  readAt: ReadAt;
  /** A /slice address of part of it ('' = none: a web book). */
  sliceFor: (offset: number, length: number, type: string) => string;
  /** Where part of it is downloaded from to a file (the covers): /slice, or its address with a Range. */
  downloadFor: (offset: number, length: number, type: string) => {url: string; headers: Record<string, string>};
}

/**
 * Covers a row in the library (the Apple TV's five, one more: the stick's screen keeps a log at the
 * foot). The stick lays out on 960 x 540 (zip 33's screenshot): a cover ~120 x 180.
 */
const COVER_COLUMNS = 6;
/** The space between covers, px. */
const COVER_GAP = 16;
/** The ways a cover was shown that have been logged once (slice, data). */
const coverShownLogged = new Set<string>();

/** What fills the screen. */
type Mode = 'library' | 'address' | 'code' | 'book' | 'chooser' | 'libmenu';

/** A focusable button. */
interface ButtonProps {
  /** Its text. */
  label: string;
  /** What it does. */
  onPress: () => void;
  /** It takes the focus first. */
  first?: boolean;
  /** Told when it takes the focus. */
  onFocused?: () => void;
}

/**
 * A focusable button: a yellow frame when focused.
 * @param props text, action, first focus, told of the focus.
 * @returns the button.
 */
const Button = ({label, onPress, first, onFocused}: ButtonProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => {
        setFocused(true);
        if (onFocused) {
          onFocused();
        }
      }}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.button, focused && styles.focused]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
};

/** One book in the library. */
interface CoverTileProps {
  /** The title shown (dc:title, else the file name). */
  title: string;
  /** dc:creator ('' = none known). */
  author: string;
  /** Its cover picture's uri ('' = none yet: the title on a plain cover). */
  uri: string;
  /** Its BookManager answers. */
  available: boolean;
  /** Why it cannot be read ('' = it can). */
  problem: string;
  /** It is the book opened last. */
  current: boolean;
  /** It takes the focus first. */
  first: boolean;
  /** The cover's width, px (its height 3 : 2 of it). */
  width: number;
  /** Chosen. */
  onPress: () => void;
  /** Told when it takes the focus. */
  onFocused: () => void;
}

/**
 * One book in the library, as ReaderTVOS's LibraryCover: its cover picture
 * (the book's own, once read), else its title on a plain cover; faint with
 * "Unavailable" while BookManager is away; "Cannot be read here" when the
 * book says so. The title and author under it; a yellow frame when focused.
 * @param props the book as shown, the action, first focus, the width.
 * @returns the tile.
 */
const CoverTile = ({title, author, uri, available, problem, current, first, width, onPress, onFocused}: CoverTileProps) => {
  const [focused, setFocused] = useState(false);
  const [failed, setFailed] = useState('');
  const height = Math.round(width * 1.5);
  const kind = uri.startsWith('data:') ? 'data:' : uri.startsWith('file:') ? 'file://' : '/slice';
  const picture = uri && failed !== uri;
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => {
        setFocused(true);
        onFocused();
      }}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.tile, {width: width + 10}, focused && styles.focused]}>
      <View style={[styles.cover, {width, height}, !available && styles.faint]}>
        {picture ? (
          <Image
            source={{uri}}
            style={{width, height}}
            resizeMode="cover"
            onLoad={() => {
              if (!coverShownLogged.has(kind)) {
                coverShownLogged.add(kind);
                log(`cover: the first picture by ${kind} shown ("${title}")`);
              }
            }}
            onError={(e: any) => {
              setFailed(uri);
              const why = e && e.nativeEvent && e.nativeEvent.error ? String(e.nativeEvent.error) : 'no reason given';
              log(`cover: "${title}" by ${kind} NOT shown - ${why}`);
            }}
          />
        ) : (
          <Text style={styles.coverTitle} numberOfLines={6}>
            {title}
          </Text>
        )}
        {problem ? (
          <View style={styles.coverOver}>
            <Text style={styles.coverOverText}>Cannot be read here</Text>
          </View>
        ) : !available ? (
          <View style={styles.coverOver}>
            <Text style={styles.coverOverText}>Unavailable</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.tileTitle, current && styles.current]} numberOfLines={1}>
        {title}
      </Text>
      {author ? (
        <Text style={styles.tileAuthor} numberOfLines={1}>
          {author}
        </Text>
      ) : null}
    </Pressable>
  );
};

/**
 * The reader: BookManager by a typed address, pairing, the library's list,
 * a book opened on its page (zip 07) - its sound played with the words lit.
 * @returns the screen.
 */
export const App = () => {
  const [mode, setMode] = useState<Mode>('library');
  const [link, setLink] = useState<LinkState>(watcher.current);
  const [bk, setBk] = useState<BookState>(book.current);
  const [cv, setCv] = useState<CoverState>(covers.current);
  const [webState, setWebState] = useState<Record<string, WebState>>(web.current);
  // the library shown ('' until the start has read the kept choice)
  const [shown, setShown] = useState('');
  // the library shown, for the key handler (it may hold an older render's values)
  const shownRef = useRef('');
  shownRef.current = shown;
  // the cover the focus goes back to after its menu closed ('' = the book opened last's)
  const [returnKey, setReturnKey] = useState('');
  // the library's menu, its focused row, the order, the free space shown in it
  const [libMenu, setLibMenu] = useState<LibMenuState>(LIB_MENU_CLOSED);
  const libMenuRef = useRef<LibMenuState>(LIB_MENU_CLOSED);
  const libRowRef = useRef<LibRow>('sort');
  const [librarySort, setLibrarySort] = useState<LibrarySort>('recent');
  const [free, setFree] = useState(-1);
  // the cover with the focus (OK held opens its menu); OK down's timer; the menu opened by a hold
  // (OK's release is not a choice in it)
  const focusedKey = useRef('');
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByHold = useRef(false);
  // Select Library's row with the focus (its description shown)
  const [chooserRow, setChooserRow] = useState(0);
  const {width: screenWidth, height: screenHeight} = useWindowDimensions();
  const [soundStarted, setSoundStarted] = useState(false);
  const [rate, setRate] = useState(1);
  const [textSize, setTextSize] = useState(1);
  const [menu, setMenu] = useState<MenuState>(MENU_CLOSED);
  const menuRef = useRef<MenuState>(MENU_CLOSED);
  const textSizeRef = useRef(1);
  const librarySortRef = useRef<LibrarySort>('recent');
  const [autoplay, setAutoplay] = useState(true);
  // the size the page is drawn at: follows textSize once Left / Right rest
  // for PAGE_SIZE_WAIT_MS (a new size draws every word again - zip 28)
  const [pageSize, setPageSize] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => setPageSize(textSize), PAGE_SIZE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [textSize]);
  const [lines, setLines] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [digits, setDigits] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [digitAt, setDigitAt] = useState(0);
  const [lastKey, setLastKey] = useState('');

  // what the key handler reads (a handler sees refs, not stale state)
  const modeRef = useRef<Mode>('library');
  const digitsRef = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const digitAtRef = useRef(0);
  const idRef = useRef('');
  const rateRef = useRef(1);
  const pageSince = useRef(0);
  // a press on the library's rows this soon after it came back is the OK
  // that left the book (its release presses the focused row) - zip 23
  const librarySince = useRef(0);
  // Select Library's rows: a press this soon after it opened is the OK that opened it
  const chooserSince = useRef(0);
  const keysDown = useRef(new Set<string>());

  /**
   * Changes what fills the screen.
   * @param m the mode.
   */
  const go = (m: Mode) => {
    if (m === 'library' && modeRef.current !== 'library') {
      librarySince.current = Date.now();
    }
    if (m === 'chooser' && modeRef.current !== 'chooser') {
      chooserSince.current = Date.now();
    }
    modeRef.current = m;
    setMode(m);
  };

  useEffect(() => onLog((l) => setLines(l.slice(-LOG_SHOWN))), []);
  useEffect(() => watcher.listen(setLink), []);
  useEffect(() => book.listen(setBk), []);
  useEffect(() => covers.listen(setCv), []);
  useEffect(() => web.listen(setWebState), []);
  // the covers read for the books of the library shown that can be read now
  useEffect(() => {
    covers.want(
      itemsOf(shown, link, webState)
        .filter((i) => i.available)
        .map((i) => ({path: i.key, name: i.name, size: i.size, readAt: i.readAt, downloadFor: i.downloadFor})),
    );
  }, [link, webState, shown]);
  // a web library shown: its list asked for (again every minute until it comes - WebLibraries.look)
  useEffect(() => {
    if (!libraryInfo(shown).listUrl) {
      return;
    }
    web.look(shown);
    const timer = setInterval(() => web.look(shown), 10000);
    return () => clearInterval(timer);
  }, [shown]);
  // the voice is heard: the player plays and its time is where it was asked
  // (a state change only when this changes - not at every timeupdate)
  useEffect(
    () => sound.listen((s) => setSoundStarted(s.loaded && s.playing && s.settled && s.time > 0)),
    [],
  );

  // the start: the reader id (kept or made - the storage test), the typed address
  useEffect(() => {
    log(`ReaderVega ${VERSION_TEXT}`);
    log(`screen: ${Math.round(screenWidth)} x ${Math.round(screenHeight)}`);
    (async () => {
      try {
        await covers.load();
        await web.load();
        await book.loadOpened();
        const sort = await keptLibrarySort();
        if ((LIBRARY_SORTS as readonly string[]).includes(sort)) {
          librarySortRef.current = sort as LibrarySort;
          setLibrarySort(sort as LibrarySort);
        }
        const had = await Storage.getItem('readerId');
        idRef.current = await readerId();
        log(`storage: reader id ${had ? 'KEPT from before' : 'made new'} (${idRef.current.slice(0, 8)}...)`);
        rateRef.current = await keptSpeed();
        book.setRate(rateRef.current);
        setRate(rateRef.current);
        textSizeRef.current = await keptTextSize();
        setTextSize(textSizeRef.current);
        book.autoplay = await keptAutoplay();
        setAutoplay(book.autoplay);
        const host = await managerHost();
        // the library shown: as chosen; never chosen - BookManager when one has been typed, else Public
        let library = await keptLibrary();
        if (!LIBRARIES.some((l) => l.id === library)) {
          library = host ? BOOKMANAGER_ID : PUBLIC_ID;
        }
        setShown(library);
        log(`library: ${libraryInfo(library).name} shown`);
        if (host) {
          watcher.start(host);
        } else if (library === BOOKMANAGER_ID) {
          log('link: no BookManager address yet - type it');
          setTyped('');
          go('address');
        } else {
          log('link: no BookManager address yet (Select Library > BookManager to type one)');
        }
      } catch (e) {
        log('start: ' + errorText(e));
      }
    })();
  }, []);

  // Back: never leaves the app; it closes the book or a panel
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // the page's menu first: the contents back to the rows, the rows closed
      const m = menuRef.current;
      if (modeRef.current === 'book' && m.open) {
        showMenu(m.inContents ? {...m, inContents: false} : MENU_CLOSED);
        return true;
      }
      if (modeRef.current === 'book') {
        book.close();
        log('book: closed');
      }
      if (modeRef.current === 'libmenu') {
        closeLibMenu();
        return true;
      }
      if (modeRef.current !== 'library') {
        go('library');
      }
      return true;
    });
    return () => sub.remove();
  }, []);

  // the remote: the page's keys; the code's digits. A held key is one
  // press (Up / Down repeat if Vega repeats them)
  useTVEventHandler((evt: any) => {
    if (!evt) {
      return;
    }
    const type = String(evt.eventType);
    if (evt.eventKeyAction === 1) {
      keysDown.current.delete(type);
      if (type === 'select') {
        // OK let go: no hold; after a hold, its release (which may press the
        // menu's first row) is let pass for a moment, then OK chooses again
        if (holdTimer.current) {
          clearTimeout(holdTimer.current);
          holdTimer.current = null;
        }
        if (openedByHold.current) {
          setTimeout(() => {
            openedByHold.current = false;
          }, 300);
        }
      }
      return;
    }
    if (evt.eventKeyAction !== 0) {
      return;
    }
    const repeat = keysDown.current.has(type);
    keysDown.current.add(type);
    if (repeat && type !== 'up' && type !== 'down') {
      return;
    }
    if (modeRef.current === 'code') {
      const d = digitsRef.current.slice();
      const at = digitAtRef.current;
      if (type === 'up') {
        d[at] = (d[at] + 1) % 10;
      } else if (type === 'down') {
        d[at] = (d[at] + 9) % 10;
      } else if (type === 'left') {
        digitAtRef.current = Math.max(0, at - 1);
      } else if (type === 'right') {
        digitAtRef.current = Math.min(5, at + 1);
      }
      digitsRef.current = d;
      setDigits(d);
      setDigitAt(digitAtRef.current);
      return;
    }
    if (modeRef.current === 'library') {
      if (type === 'select' && !repeat) {
        // OK held on a cover: that book's menu
        const key = focusedKey.current;
        if (holdTimer.current) {
          clearTimeout(holdTimer.current);
        }
        holdTimer.current = setTimeout(() => {
          holdTimer.current = null;
          if (modeRef.current === 'library' && key && keysDown.current.has('select')) {
            openedByHold.current = true;
            openBookMenu(key);
          }
        }, HOLD_MS);
      } else if (type === 'menu') {
        openLibraryMenu();
      }
      return;
    }
    if (modeRef.current === 'libmenu') {
      if (type === 'left' || type === 'right') {
        const row = libRowRef.current;
        if (libRowStepped(row)) {
          stepLibRow(row, type === 'right' ? 1 : -1);
        }
      } else if (type === 'menu' || PLAY_KEYS.includes(type)) {
        closeLibMenu();
      }
      return;
    }
    if (modeRef.current !== 'book') {
      return;
    }
    if (type !== 'up' && type !== 'down') {
      log(`key: ${type}${menuRef.current.open ? ' (menu)' : ''}`);
    }
    if (menuRef.current.open) {
      menuKey(type);
      return;
    }
    if (type === 'up') {
      book.move(-1);
    } else if (type === 'down') {
      book.move(1);
    } else if (type === 'left') {
      book.sentence(-1);
    } else if (type === 'right') {
      book.sentence(1);
    } else if (PLAY_KEYS.includes(type)) {
      playKey();
    } else if (type === 'select' || type === 'menu') {
      if (Date.now() - pageSince.current > SELECT_GRACE_MS) {
        showMenu({...MENU_CLOSED, open: true});
      }
    } else if (type === 'skip_forward' || type === 'fastforward') {
      book.go(1);
    } else if (type === 'skip_backward' || type === 'rewind') {
      book.go(-1);
    }
  });

  /**
   * The books of a library as the library shows them: BookManager's (while
   * paired - faint while it is away), or a web library's list (faint until
   * it answers this run; a book of no known size cannot be read).
   * @param id the library.
   * @param l the link's state.
   * @param w the web lists.
   * @returns the books.
   */
  const itemsOf = (id: string, l: LinkState, w: Record<string, WebState>): LibraryItem[] => {
    if (!id) {
      return [];
    }
    if (id === BOOKMANAGER_ID) {
      if (!l.paired) {
        return [];
      }
      return l.books.map((b) => ({
        key: b.path,
        name: b.name,
        size: b.size,
        available: l.up,
        readAt: (offset: number, length: number) => {
          const s = watcher.current;
          return readBook(s.host, s.port, s.token, b.path, offset, length);
        },
        sliceFor: (offset: number, length: number, type: string) => {
          const s = watcher.current;
          return sliceUrl(s.host, s.port, s.token, b.path, offset, length, type);
        },
        downloadFor: (offset: number, length: number, type: string) => {
          const s = watcher.current;
          return {url: sliceUrl(s.host, s.port, s.token, b.path, offset, length, type), headers: {}};
        },
      }));
    }
    const list = w[id];
    if (!list) {
      return [];
    }
    return list.books.map((b) => ({
      key: b.url,
      name: decodeURIComponent(b.path.slice(b.path.lastIndexOf('/') + 1)),
      size: b.size,
      available: list.answered && b.size > 0,
      readAt: webReadAt(b.url),
      // the book's audio by its library's /slice (Public: EpubUnum zip 544's Worker)
      sliceFor: (offset: number, length: number, type: string) =>
        webSliceUrl(libraryInfo(id), b, offset, length, type),
      downloadFor: (offset: number, length: number) => ({
        url: b.url,
        headers: {Range: `bytes=${offset}-${offset + length - 1}`},
      }),
    }));
  };

  /**
   * The books in the library's order, as the Apple TV's: RECENT - the books
   * opened here last first (any library's copy - by the book's identity),
   * the others after by title; TITLE; AUTHOR (then title; a book with no
   * author known after the others). A book not read yet (no title known)
   * counts as never opened.
   * @param list the books.
   * @param c the covers' titles and authors.
   * @param sort the order.
   * @returns the books in that order.
   */
  const ordered = (list: LibraryItem[], c: CoverState, sort: LibrarySort): LibraryItem[] => {
    const byText = (a: string, b: string) => a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'});
    const keyed = list.map((item) => {
      const meta = c.meta[item.key];
      const title = covers.titleOf(item.key, item.name);
      const at =
        sort === 'recent' && meta && !meta.problem
          ? book.openedAt(identityOf(meta.identifier, meta.title, title))
          : 0;
      return {item, title, author: meta ? meta.author : '', at};
    });
    keyed.sort((a, b) => {
      if (sort === 'recent' && a.at !== b.at) {
        return b.at - a.at;
      }
      if (sort === 'author' && a.author !== b.author) {
        if (!a.author || !b.author) {
          return a.author ? -1 : 1;
        }
        return byText(a.author, b.author);
      }
      return byText(a.title, b.title);
    });
    return keyed.map((k) => k.item);
  };

  /**
   * Shows the library's menu (a ref for the key handler, a state to draw).
   * @param m the menu.
   */
  const showLibMenu = (m: LibMenuState) => {
    libMenuRef.current = m;
    setLibMenu(m);
  };

  /**
   * A book's menu (OK held on its cover): Open book when it can be opened,
   * Select Library.
   * @param key the book's key.
   */
  const openBookMenu = (key: string) => {
    const item = itemsOf(shownRef.current, watcher.current, web.current).find((i) => i.key === key);
    if (!item) {
      return;
    }
    const meta = covers.current.meta[key];
    const can = item.available && !(meta && meta.problem);
    libRowRef.current = can ? 'open' : 'selectLibrary';
    showLibMenu({
      open: true,
      bookKey: key,
      title: covers.titleOf(key, item.name) + (can ? '' : ' - unavailable'),
      rows: can ? ['open', 'selectLibrary'] : ['selectLibrary'],
      since: Date.now(),
    });
    log(`library: the menu of ${item.name}${can ? '' : ' (unavailable)'}`);
    go('libmenu');
  };

  /** The library's own menu (the Menu key or button). */
  const openLibraryMenu = () => {
    libRowRef.current = LIBRARY_ROWS[0];
    showLibMenu({open: true, bookKey: '', title: 'Library', rows: LIBRARY_ROWS, since: Date.now()});
    freeBytes().then(setFree);
    log('library: its menu');
    go('libmenu');
  };

  /** Closes the library's menu: back to the library. */
  const closeLibMenu = () => {
    setReturnKey(libMenuRef.current.bookKey);
    showLibMenu(LIB_MENU_CLOSED);
    if (modeRef.current === 'libmenu') {
      go('library');
    }
  };

  /**
   * A row's value as the library's menu shows it.
   * @param row the row.
   * @returns the value ('' = none).
   */
  const libRowValue = (row: LibRow): string => {
    switch (row) {
      case 'sort':
        return SORT_NAMES[librarySort];
      case 'autoplay':
        return autoplay ? 'On' : 'Off';
      case 'storage':
        return free < 0 ? '' : `${(free / 1e9).toFixed(2)} GB free`;
      case 'about':
        return `epubunum ${VERSION_TEXT}`;
      default:
        return '';
    }
  };

  /**
   * Left / Right on a row of the library's menu (OK on a row with a value: the next one).
   * @param row the row.
   * @param step 1 or -1.
   */
  const stepLibRow = (row: LibRow, step: number) => {
    if (row === 'sort') {
      const i = LIBRARY_SORTS.indexOf(librarySortRef.current);
      const next = LIBRARY_SORTS[(i + step + LIBRARY_SORTS.length) % LIBRARY_SORTS.length];
      librarySortRef.current = next;
      setLibrarySort(next);
      keepLibrarySort(next);
      log(`library: order ${SORT_NAMES[next]}`);
    } else if (row === 'autoplay') {
      flipAutoplay();
    }
  };

  /**
   * OK on a row of the library's menu.
   * @param row the row.
   */
  const chooseLibRow = (row: LibRow) => {
    const m = libMenuRef.current;
    if (openedByHold.current) {
      openedByHold.current = false;
      log("library: OK's release after the hold - not a choice");
      return;
    }
    if (Date.now() - m.since < SELECT_GRACE_MS) {
      log('library: a press on the menu just after it opened - not taken');
      return;
    }
    if (row === 'open') {
      const item = itemsOf(shownRef.current, watcher.current, web.current).find((i) => i.key === m.bookKey);
      showLibMenu(LIB_MENU_CLOSED);
      if (item) {
        log(`library: Open book - ${item.name}`);
        librarySince.current = 0;
        open(item);
      }
    } else if (row === 'selectLibrary') {
      showLibMenu(LIB_MENU_CLOSED);
      openChooser();
    } else if (libRowStepped(row)) {
      stepLibRow(row, 1);
    }
  };

  /** Select Library: its rows, the library shown focused. */  /** Select Library: its rows, the library shown focused. */
  const openChooser = () => {
    setChooserRow(Math.max(0, LIBRARIES.findIndex((l) => l.id === shown)));
    log(`library: Select Library - ${libraryInfo(shown).name} shown`);
    go('chooser');
  };

  /**
   * A library chosen in Select Library: shown from now on (kept).
   * BookManager with no address typed: the address panel.
   * @param id the library.
   */
  const chooseLibrary = async (id: string) => {
    if (Date.now() - chooserSince.current < SELECT_GRACE_MS) {
      log('library: a press on Select Library just after it opened - not taken');
      return;
    }
    setShown(id);
    keepLibrary(id);
    log(`library: ${libraryInfo(id).name} chosen`);
    if (id === BOOKMANAGER_ID && !watcher.current.host) {
      setTyped('');
      go('address');
      return;
    }
    go('library');
  };

  /** The address panel's OK: kept, watched. */
  const saveAddress = async () => {
    const host = cleanHost(typed);
    if (!host) {
      log("address: type BookManager's address (as its window shows it)");
      return;
    }
    await keepManagerHost(host);
    watcher.start(host);
    go('library');
  };

  /** Pair: BookManager shows a code (notes/Link-protocol.md 6a). */
  const pair = async () => {
    const s = watcher.current;
    if (!s.up) {
      log('pair: BookManager is not answering');
      return;
    }
    try {
      await askPair(s.host, s.port, idRef.current);
      log('pair: type the code BookManager shows - Up / Down change, Left / Right move, OK sends');
      digitsRef.current = [0, 0, 0, 0, 0, 0];
      digitAtRef.current = 0;
      setDigits(digitsRef.current);
      setDigitAt(0);
      go('code');
    } catch (e) {
      log('pair: ' + errorText(e));
    }
  };

  /** OK on the code: the token kept by BookManager's name. */
  const sendCode = async () => {
    const s = watcher.current;
    const code = digitsRef.current.join('');
    try {
      const token = await confirmPair(s.host, s.port, idRef.current, code);
      await keepToken(s.name, token);
      watcher.paired(token);
      log(`pair: paired with "${s.name}"`);
      go('library');
    } catch (e) {
      log(`pair: ${code} - ${errorText(e)}`);
    }
  };

  /**
   * A book chosen: opened on its page, streamed (BookManager's /book and
   * /slice; a web library's HTTPS ranges - no sound yet: no /slice there).
   * @param chosen the book.
   */
  const open = (chosen: LibraryItem) => {
    if (libMenuRef.current.open || openedByHold.current) {
      return;
    }
    if (Date.now() - librarySince.current < SELECT_GRACE_MS) {
      log('book: a press on the library just after it came back - not taken');
      return;
    }
    const meta = covers.current.meta[chosen.key];
    if (meta && meta.problem) {
      log(`library: chose ${chosen.name} - ${meta.problem}`);
      return;
    }
    if (!chosen.available) {
      log(
        `library: chose ${chosen.name} - unavailable (` +
          (shown === BOOKMANAGER_ID ? 'its BookManager is away' : "its library's list has not come") +
          ')',
      );
      return;
    }
    setLastKey(chosen.key);
    setReturnKey('');
    pageSince.current = Date.now();
    showMenu(MENU_CLOSED);
    go('book');
    book.open(covers.titleOf(chosen.key, chosen.name), chosen.size, chosen.readAt, chosen.sliceFor);
  };

  /**
   * The remote's Play/Pause button. Vega's media session may play / pause
   * the player itself at this button (zip 24's log) - or may not (zip 23's):
   * the reader acts only when the player has not changed within
   * PLAY_KEY_WAIT_MS, so there is never a second toggle undoing the first
   * (the Book follows the player's own changes - zip 25).
   */
  const playKey = () => {
    const before = sound.current;
    if (!before.loaded) {
      book.togglePlay();
      return;
    }
    setTimeout(() => {
      const now = sound.current;
      if (now.loaded && now.playing === before.playing) {
        book.togglePlay();
      } else {
        log('key: play - done by the system');
      }
    }, PLAY_KEY_WAIT_MS);
  };

  /**
   * The page's menu changed (a ref for the key handler, a state to draw).
   * @param m the menu's state.
   */
  const showMenu = (m: MenuState) => {
    menuRef.current = m;
    setMenu(m);
  };

  /**
   * The speed, kept and heard at once.
   * @param speed the speed.
   */
  const changeSpeed = (speed: number) => {
    rateRef.current = speed;
    book.setRate(speed);
    setRate(speed);
    keepSpeed(speed);
    log(`sound: speed ${speed.toFixed(2)}`);
  };

  /**
   * The next value in a list, or the one before (none past the ends).
   * @param list the values.
   * @param now the value now.
   * @param step 1 or -1.
   * @returns the value.
   */
  const stepIn = (list: number[], now: number, step: number) => {
    let i = list.findIndex((v) => Math.abs(v - now) < 0.001);
    if (i < 0) {
      i = list.findIndex((v) => v > now) - (step > 0 ? 1 : 0);
    }
    return list[Math.min(Math.max(i + step, 0), list.length - 1)];
  };

  /**
   * A key while the page's menu is open (ReaderTVOS's PageMenu): Up / Down
   * choose, Left / Right change a value, OK chooses, Menu closes, Play/Pause
   * plays or pauses.
   * @param type the key.
   */
  const menuKey = (type: string) => {
    const m = menuRef.current;
    const contents = book.current.contents;
    if (PLAY_KEYS.includes(type)) {
      playKey();
      return;
    }
    if (m.inContents) {
      if (type === 'up' || type === 'down') {
        const entry = Math.min(Math.max(m.entry + (type === 'up' ? -1 : 1), 0), Math.max(contents.length - 1, 0));
        showMenu({...m, entry});
      } else if (type === 'select') {
        const item = contents[m.entry];
        showMenu(MENU_CLOSED);
        if (item) {
          book.goTo(item);
        }
      } else if (type === 'left' || type === 'menu') {
        showMenu({...m, inContents: false});
      }
      return;
    }
    const row = MENU_ROWS[m.row];
    if (type === 'up' || type === 'down') {
      const next = Math.min(Math.max(m.row + (type === 'up' ? -1 : 1), 0), MENU_ROWS.length - 1);
      showMenu({...m, row: next});
    } else if (type === 'left' || type === 'right') {
      const step = type === 'right' ? 1 : -1;
      if (row === 'speed') {
        changeSpeed(stepIn(SPEEDS, rateRef.current, step));
      } else if (row === 'textSize') {
        textSizeRef.current = stepIn(TEXT_SIZES, textSizeRef.current, step);
        setTextSize(textSizeRef.current);
        keepTextSize(textSizeRef.current);
      } else if (row === 'autoplay') {
        flipAutoplay();
      }
    } else if (type === 'menu') {
      showMenu(MENU_CLOSED);
    } else if (type === 'select') {
      if (row === 'play') {
        showMenu(MENU_CLOSED);
        book.togglePlay();
      } else if (row === 'resume') {
        showMenu(MENU_CLOSED);
      } else if (row === 'contents') {
        showMenu({...m, inContents: true, entry: book.entryNow()});
      } else if (row === 'speed') {
        changeSpeed(stepIn(SPEEDS, rateRef.current, 1));
      } else if (row === 'textSize') {
        textSizeRef.current = stepIn(TEXT_SIZES, textSizeRef.current, 1);
        setTextSize(textSizeRef.current);
        keepTextSize(textSizeRef.current);
      } else if (row === 'autoplay') {
        flipAutoplay();
      } else if (row === 'library') {
        showMenu(MENU_CLOSED);
        book.close();
        log('book: closed');
        go('library');
      }
    }
  };

  /** Autoplay on / off, kept. */
  const flipAutoplay = () => {
    book.autoplay = !book.autoplay;
    setAutoplay(book.autoplay);
    keepAutoplay(book.autoplay);
    log(`book: autoplay ${book.autoplay ? 'on' : 'off'}`);
  };

  const shownWeb = shown && shown !== BOOKMANAGER_ID ? webState[shown] : undefined;
  const shownName = libraryInfo(shown).name;
  const items = ordered(itemsOf(shown, link, webState), cv, librarySort);
  const status = !shown
    ? ''
    : shown !== BOOKMANAGER_ID
    ? shownWeb && shownWeb.answered
      ? `${shownName} - ${items.length} book${items.length === 1 ? '' : 's'}`
      : shownWeb && shownWeb.why
      ? `${shownName} - not reached (${shownWeb.why})`
      : `${shownName} - asking for its books...`
    : !link.host
    ? 'No BookManager address'
    : !link.up && !link.books.length
    ? `Looking for BookManager at ${link.host}...`
    : !link.up
    ? `${link.name || 'BookManager'} - away, looking at ${link.host}...`
    : !link.paired
    ? `${link.name} - not paired with this TV`
    : `${link.name} - ${link.books.length} book${link.books.length === 1 ? '' : 's'}`;
  const emptyText =
    shown === BOOKMANAGER_ID
      ? link.up && !link.paired
        ? 'Pair with BookManager to see its books.'
        : 'No books to show yet.'
      : shownWeb && shownWeb.why
      ? `The ${shownName} library could not be reached (${shownWeb.why}). It is asked again every minute.`
      : shownWeb && shownWeb.answered
      ? `The ${shownName} library has no books yet.`
      : `Asking the ${shownName} library for its books...`;
  const coverWidth = Math.floor(
    (screenWidth - 96 - COVER_GAP * (COVER_COLUMNS - 1)) / COVER_COLUMNS - 10,
  );

  return (
    <View style={[styles.screen, mode === 'book' && styles.screenBook]}>
      {mode !== 'book' && (
        <View style={styles.header}>
          <Text style={styles.title}>epubunum</Text>
          <Text style={styles.status} numberOfLines={1}>
            {status}
          </Text>
          {mode === 'library' && (
            <View style={styles.headerButtons}>
              <Button first={!items.length} label="Select Library" onPress={openChooser} />
              <Button label="Menu" onPress={openLibraryMenu} />
              {shown === BOOKMANAGER_ID && link.up && !link.paired && (
                <Button first label="Pair with BookManager" onPress={pair} />
              )}
              {shown === BOOKMANAGER_ID && (
                <Button
                  label="BookManager's address"
                  onPress={async () => {
                    setTyped(await managerHost());
                    go('address');
                  }}
                />
              )}
            </View>
          )}
        </View>
      )}

      {mode === 'address' && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>BookManager's address</Text>
          <Text style={styles.hint}>As BookManager's window shows it, e.g. 192.168.1.63</Text>
          <TextInput
            style={styles.input}
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={saveAddress}
            placeholder="192.168.1.x"
            placeholderTextColor="#777777"
            autoCorrect={false}
            autoCapitalize="none"
            {...({auxOptions: "title:BookManager's address"} as any)}
            hasTVPreferredFocus
          />
          <View style={styles.buttons}>
            <Button label="OK" onPress={saveAddress} />
            <Button label="Cancel" onPress={() => go('library')} />
          </View>
        </View>
      )}

      {mode === 'libmenu' && (
        <LibraryMenu
          menu={libMenu}
          valueOf={libRowValue}
          onFocusRow={(row) => {
            libRowRef.current = row;
          }}
          onChoose={chooseLibRow}
        />
      )}

      {mode === 'chooser' && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Select Library</Text>
          {LIBRARIES.map((l, i) => (
            <Button
              key={l.id}
              first={l.id === shown || (!shown && i === 0)}
              label={l.id === shown ? `${l.name}  (shown)` : l.name}
              onPress={() => chooseLibrary(l.id)}
              onFocused={() => setChooserRow(i)}
            />
          ))}
          <Text style={styles.hint}>{LIBRARIES[chooserRow] ? LIBRARIES[chooserRow].about : ''}</Text>
          <Text style={styles.hint}>OK chooses, Back closes.</Text>
        </View>
      )}

      {mode === 'code' && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>The code BookManager shows</Text>
          <Button first label={digits.map((d, i) => (i === digitAt ? `[${d}]` : ` ${d} `)).join('')} onPress={sendCode} />
          <Text style={styles.hint}>Up / Down change a digit, Left / Right move, OK sends, Back cancels.</Text>
        </View>
      )}

      {mode === 'book' && (
        <Page book={bk} starting={bk.playing && !soundStarted} textSize={pageSize}>
          <PageMenu menu={menu} playing={bk.playing} speed={rate} textSize={textSize} contents={bk.contents} autoplay={autoplay} />
        </Page>
      )}

      {mode === 'library' && (
        <FlatList
          key={`grid${COVER_COLUMNS}`}
          style={styles.grid}
          data={items}
          numColumns={COVER_COLUMNS}
          columnWrapperStyle={styles.gridRow}
          // drawn at the start up to the book opened last (it takes the focus), two rows at least
          initialNumToRender={
            Math.max(0, items.findIndex((b: LibraryItem) => b.key === (returnKey || lastKey))) + COVER_COLUMNS * 2
          }
          windowSize={3}
          keyExtractor={(b: LibraryItem) => b.key}
          renderItem={({item, index}: {item: LibraryItem; index: number}) => {
            const meta = cv.meta[item.key];
            return (
              <CoverTile
                title={covers.titleOf(item.key, item.name)}
                author={meta ? meta.author : ''}
                uri={cv.images[item.key] || ''}
                available={item.available}
                problem={meta ? meta.problem : item.size > 0 ? '' : 'no size'}
                current={item.key === lastKey}
                first={(returnKey || lastKey) ? item.key === (returnKey || lastKey) : index === 0}
                width={coverWidth}
                onPress={() => open(item)}
                onFocused={() => {
                  focusedKey.current = item.key;
                }}
              />
            );
          }}
          ListEmptyComponent={<Text style={styles.hint}>{emptyText}</Text>}
        />
      )}

      {mode !== 'book' && (
        <View style={styles.log}>
          {lines.map((line, i) => (
            <Text key={i} style={styles.logLine} numberOfLines={1}>
              {line}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screenBook: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  screen: {
    flex: 1,
    backgroundColor: '#14182A',
    paddingHorizontal: 48,
    paddingTop: 24,
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '600',
    marginRight: 24,
  },
  status: {
    flex: 1,
    flexShrink: 1,
    color: '#C8C8C8',
    fontSize: 22,
  },
  headerButtons: {
    flexDirection: 'row',
    flexShrink: 0,
    marginLeft: 16,
  },
  grid: {
    flex: 1,
  },
  gridRow: {
    justifyContent: 'flex-start',
    marginBottom: 8,
  },
  tile: {
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    padding: 2,
    marginRight: COVER_GAP - 10,
  },
  cover: {
    backgroundColor: '#3A3F52',
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  faint: {
    opacity: 0.45,
  },
  coverTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    padding: 6,
  },
  coverOver: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverOverText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    padding: 4,
  },
  tileTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    marginTop: 4,
  },
  tileAuthor: {
    color: '#9AA0B0',
    fontSize: 11,
  },
  current: {
    color: '#FFD700',
  },
  panel: {
    flex: 1,
    alignSelf: 'center',
    width: '60%',
    borderWidth: 3,
    borderColor: '#FFD700',
    borderRadius: 12,
    padding: 24,
    marginVertical: 24,
  },
  panelTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    textAlign: 'center',
    marginBottom: 12,
  },
  hint: {
    color: '#C8C8C8',
    fontSize: 20,
    marginVertical: 8,
  },
  input: {
    color: '#FFFFFF',
    fontSize: 28,
    borderWidth: 2,
    borderColor: '#9AA0B0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 12,
  },
  buttons: {
    flexDirection: 'row',
  },
  button: {
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginBottom: 6,
    marginRight: 8,
    backgroundColor: '#24304A',
  },
  focused: {
    borderColor: '#FFD700',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 20,
  },
  log: {
    height: LOG_SHOWN * 17 + 8,
    backgroundColor: '#0C0F1C',
    padding: 4,
    marginTop: 8,
  },
  logLine: {
    color: '#B8E0B8',
    fontSize: 13,
    lineHeight: 17,
  },
});
