// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, FlatList, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {VERSION_TEXT} from './Version';
import {errorText, log, onLog} from './Log';
import {askPair, confirmPair, keepToken, LinkBook, readBook, readerId, sliceUrl} from './Link';
import {LinkState, LinkWatcher} from './LinkWatcher';
import {Sound} from './Sound';
import {Book, BookState} from './Book';
import {Page} from './Page';
import {
  cleanHost,
  keepAutoplay,
  keepManagerHost,
  keepSpeed,
  keepTextSize,
  keptAutoplay,
  keptSpeed,
  keptTextSize,
  managerHost,
} from './Settings';
import {MENU_CLOSED, MENU_ROWS, MenuState, PageMenu, SPEEDS, TEXT_SIZES} from './PageMenu';
import {Storage} from './Storage';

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

/** OK is not taken on the page this soon after it opened (the press that chose the book), ms. */
const SELECT_GRACE_MS = 600;

/** The one watcher, for the app's life. */
const watcher = new LinkWatcher();
/** The book's sound, for the app's life. */
const sound = new Sound();
/** The open book, for the app's life. */
const book = new Book(sound);

/** What fills the screen. */
type Mode = 'library' | 'address' | 'code' | 'book';

/** A focusable button. */
interface ButtonProps {
  /** Its text. */
  label: string;
  /** What it does. */
  onPress: () => void;
  /** It takes the focus first. */
  first?: boolean;
}

/**
 * A focusable button: a yellow frame when focused.
 * @param props text, action, first focus.
 * @returns the button.
 */
const Button = ({label, onPress, first}: ButtonProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.button, focused && styles.focused]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
};

/** A row of the library. */
interface BookRowProps {
  /** The book. */
  book: LinkBook;
  /** It is the one playing. */
  current: boolean;
  /** Chosen. */
  onPress: () => void;
  /** It takes the focus first. */
  first: boolean;
}

/**
 * One book in the library list: its file name without ".epub", its size.
 * @param props the book, playing or not, the action, first focus.
 * @returns the row.
 */
const BookRow = ({book, current, onPress, first}: BookRowProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.row, focused && styles.focused]}>
      <Text style={[styles.rowText, current && styles.current]} numberOfLines={1}>
        {book.name.replace(/\.epub$/i, '')}
      </Text>
      <Text style={styles.rowSize}>{(book.size / 1048576).toFixed(0)} MB</Text>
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
  const [soundStarted, setSoundStarted] = useState(false);
  const [rate, setRate] = useState(1);
  const [textSize, setTextSize] = useState(1);
  const [menu, setMenu] = useState<MenuState>(MENU_CLOSED);
  const menuRef = useRef<MenuState>(MENU_CLOSED);
  const textSizeRef = useRef(1);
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
  const [lastPath, setLastPath] = useState('');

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
  const keysDown = useRef(new Set<string>());

  /**
   * Changes what fills the screen.
   * @param m the mode.
   */
  const go = (m: Mode) => {
    if (m === 'library' && modeRef.current !== 'library') {
      librarySince.current = Date.now();
    }
    modeRef.current = m;
    setMode(m);
  };

  useEffect(() => onLog((l) => setLines(l.slice(-LOG_SHOWN))), []);
  useEffect(() => watcher.listen(setLink), []);
  useEffect(() => book.listen(setBk), []);
  // the voice is heard: the player plays and its time is where it was asked
  // (a state change only when this changes - not at every timeupdate)
  useEffect(
    () => sound.listen((s) => setSoundStarted(s.loaded && s.playing && s.settled && s.time > 0)),
    [],
  );

  // the start: the reader id (kept or made - the storage test), the typed address
  useEffect(() => {
    log(`ReaderVega ${VERSION_TEXT}`);
    (async () => {
      try {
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
        if (host) {
          watcher.start(host);
        } else {
          log('link: no BookManager address yet - type it');
          setTyped('');
          go('address');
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
   * A book chosen: opened on its page, streamed from BookManager (/book for
   * its files, /slice for its sound).
   * @param chosen the book.
   */
  const open = (chosen: LinkBook) => {
    if (Date.now() - librarySince.current < SELECT_GRACE_MS) {
      log('book: a press on the library just after it came back - not taken');
      return;
    }
    const s = watcher.current;
    setLastPath(chosen.path);
    pageSince.current = Date.now();
    showMenu(MENU_CLOSED);
    go('book');
    book.open(
      chosen.name.replace(/\.epub$/i, ''),
      chosen.size,
      (offset: number, length: number) => readBook(s.host, s.port, s.token, chosen.path, offset, length),
      (offset: number, length: number, type: string) =>
        sliceUrl(s.host, s.port, s.token, chosen.path, offset, length, type),
    );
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

  /** The next speed (the library's Speed button). */
  const nextRate = () => {
    const i = SPEEDS.findIndex((v) => Math.abs(v - rateRef.current) < 0.001);
    changeSpeed(SPEEDS[(i + 1) % SPEEDS.length]);
  };

  const status = !link.host
    ? 'No BookManager address'
    : !link.up
    ? `Looking for BookManager at ${link.host}...`
    : !link.paired
    ? `${link.name} - not paired with this TV`
    : `${link.name} - ${link.books.length} books`;

  return (
    <View style={[styles.screen, mode === 'book' && styles.screenBook]}>
      {mode !== 'book' && (
        <View style={styles.header}>
          <Text style={styles.title}>epubunum</Text>
          <Text style={styles.status}>{status}</Text>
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
        <View style={styles.body}>
          <FlatList
            style={styles.list}
            data={link.paired ? link.books : []}
            keyExtractor={(b: LinkBook) => b.path}
            renderItem={({item, index}: {item: LinkBook; index: number}) => (
              <BookRow
                book={item}
                current={item.path === lastPath}
                onPress={() => open(item)}
                first={lastPath ? item.path === lastPath : index === 0}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.hint}>
                {link.up && !link.paired ? 'Pair with BookManager to see its books.' : 'No books to show yet.'}
              </Text>
            }
          />
          <View style={styles.side}>
            {link.up && !link.paired && <Button first label="Pair with BookManager" onPress={pair} />}
            <Button
              label="BookManager's address"
              onPress={async () => {
                setTyped(await managerHost());
                go('address');
              }}
            />
            <Button label={`Speed ${rate.toFixed(2)}`} onPress={nextRate} />
          </View>
        </View>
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
    alignItems: 'baseline',
    marginBottom: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '600',
    marginRight: 24,
  },
  status: {
    color: '#C8C8C8',
    fontSize: 22,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  list: {
    flex: 1,
    marginRight: 24,
  },
  side: {
    width: 420,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 4,
    backgroundColor: '#1E2740',
  },
  rowText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 22,
  },
  rowSize: {
    color: '#9AA0B0',
    fontSize: 18,
    marginLeft: 12,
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
