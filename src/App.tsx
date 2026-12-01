// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {AudioPlayer} from '@amazon-devices/react-native-w3cmedia';
import {VERSION_TEXT} from './Version';
import {errorText, log, onLog} from './Log';
import {http} from './Http';
import {
  askPair,
  confirmPair,
  getBooks,
  getInfo,
  keepToken,
  LINK_HTTP_PORT,
  LinkBook,
  readBook,
  readerId,
  sliceUrl,
  tokenFor,
} from './Link';
import {readZipDirectory, zipDataOffset, ZipEntry} from './Zip';
import {PROBE_BOOKMANAGER_HOST, PUBLIC_LIST_URL} from './ProbeConfig';

/** The nested-Text probe's words (one lit at a time). */
const SAMPLE = 'To Sherlock Holmes she is always the woman. I have seldom heard him mention her under any other name.'.split(
  ' ',
);

/** A button of the probe screen. */
interface ProbeButtonProps {
  /** Its text. */
  label: string;
  /** What it does. */
  onPress: () => void;
  /** It takes the focus first. */
  first?: boolean;
}

/**
 * A focusable button: a frame when focused.
 * @param props its text, action, first focus.
 * @returns the button.
 */
const ProbeButton = ({label, onPress, first}: ProbeButtonProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.button, focused && styles.buttonFocused]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
};

/** The media type of an audio entry, by its name ('' = not audio). */
function audioType(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.m4a') || lower.endsWith('.m4b') || lower.endsWith('.mp4') || lower.endsWith('.aac')) {
    return 'audio/mp4';
  }
  if (lower.endsWith('.mp3')) {
    return 'audio/mpeg';
  }
  return '';
}

/**
 * Zip 02's probe screen: buttons down the left, the nested-Text probe and
 * the log on the right. Every result is a log line.
 * @returns the screen.
 */
export const App = () => {
  const [lines, setLines] = useState<string[]>([]);
  const [lit, setLit] = useState(0);
  const [coding, setCoding] = useState(false);
  const [digits, setDigits] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [digitAt, setDigitAt] = useState(0);

  // what the key handler and the buttons share (a handler sees refs, not stale state)
  const codingRef = useRef(false);
  const digitsRef = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const digitAtRef = useRef(0);
  const portRef = useRef(0);
  const nameRef = useRef('');
  const tokenRef = useRef('');
  const idRef = useRef('');
  const booksRef = useRef<LinkBook[]>([]);
  const bookAtRef = useRef(-1);
  const playerRef = useRef<AudioPlayer | null>(null);
  const updatesRef = useRef(0);
  const lastTimeRef = useRef(-1);

  const host = PROBE_BOOKMANAGER_HOST;

  useEffect(() => onLog(setLines), []);

  useEffect(() => {
    log(`ReaderVega ${VERSION_TEXT} - zip 02's probes`);
    readerId()
      .then((id) => {
        idRef.current = id;
        log(`reader id ${id} (kept in AsyncStorage)`);
      })
      .catch((e) => log('AsyncStorage: ' + errorText(e)));
  }, []);

  // the nested-Text probe: the next word lit every 400 ms
  useEffect(() => {
    const timer = setInterval(() => setLit((n) => (n + 1) % SAMPLE.length), 400);
    return () => clearInterval(timer);
  }, []);

  // the sound's timeupdates counted, the speed measured every 5 s
  useEffect(() => {
    const timer = setInterval(() => {
      const player = playerRef.current;
      if (!player) {
        return;
      }
      const now = Number((player as any).currentTime);
      const count = updatesRef.current;
      updatesRef.current = 0;
      const was = lastTimeRef.current;
      lastTimeRef.current = now;
      const paused = Boolean((player as any).paused);
      const speed = was >= 0 && !paused ? ((now - was) / 5).toFixed(2) : '-';
      log(`sound: ${now.toFixed(2)} s, ${count} timeupdates in 5 s, ${paused ? 'paused' : 'playing'}, speed ${speed}`);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Back: kept by the app (true) - the probe logs it; in the code it ends the code
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (codingRef.current) {
        codingRef.current = false;
        setCoding(false);
        log('back: the code dropped');
      } else {
        log('back: kept by the app (returned true)');
      }
      return true;
    });
    return () => sub.remove();
  }, []);

  // every remote key logged; in the code: up / down change the digit, left / right move
  useTVEventHandler((evt: any) => {
    if (!evt) {
      return;
    }
    log(`key: ${evt.eventType} action ${evt.eventKeyAction}`);
    if (!codingRef.current || evt.eventKeyAction !== 0) {
      return;
    }
    const d = digitsRef.current.slice();
    const at = digitAtRef.current;
    if (evt.eventType === 'up') {
      d[at] = (d[at] + 1) % 10;
    } else if (evt.eventType === 'down') {
      d[at] = (d[at] + 9) % 10;
    } else if (evt.eventType === 'left') {
      digitAtRef.current = Math.max(0, at - 1);
    } else if (evt.eventType === 'right') {
      digitAtRef.current = Math.min(5, at + 1);
    }
    digitsRef.current = d;
    setDigits(d);
    setDigitAt(digitAtRef.current);
  });

  /** 1: GET /info on the ten ports; the token kept for its name checked. */
  const find = async () => {
    for (let port = LINK_HTTP_PORT; port < LINK_HTTP_PORT + 10; port++) {
      try {
        const {info} = await getInfo(host, port, '');
        portRef.current = port;
        nameRef.current = info.name;
        tokenRef.current = await tokenFor(info.name);
        const check = await getInfo(host, port, tokenRef.current);
        log(
          `info: ${info.app} "${info.name}" on ${host}:${port} in ${check.ms} ms, link ${info.link}, ` +
            `paired ${check.info.paired} (token kept: ${tokenRef.current ? 'yes' : 'no'})`,
        );
        return;
      } catch (e) {
        log(`info: ${host}:${port} - ${errorText(e)}`);
      }
    }
    log('info: no BookManager on the ten ports');
  };

  /** 2: POST /pair - BookManager shows the code; the digits come up here. */
  const pair = async () => {
    if (!portRef.current) {
      log('pair: find BookManager first (1)');
      return;
    }
    try {
      const message = await askPair(host, portRef.current, idRef.current);
      log(`pair: asked - "${message}". Up / Down change a digit, Left / Right move, OK sends`);
      digitsRef.current = [0, 0, 0, 0, 0, 0];
      digitAtRef.current = 0;
      setDigits(digitsRef.current);
      setDigitAt(0);
      codingRef.current = true;
      setCoding(true);
    } catch (e) {
      log('pair: ' + errorText(e));
    }
  };

  /** OK on the code: POST /pair/confirm. */
  const sendCode = async () => {
    const code = digitsRef.current.join('');
    try {
      const token = await confirmPair(host, portRef.current, idRef.current, code);
      tokenRef.current = token;
      await keepToken(nameRef.current, token);
      codingRef.current = false;
      setCoding(false);
      log(`pair: PAIRED with "${nameRef.current}" (token kept)`);
    } catch (e) {
      log(`pair: ${code} - ${errorText(e)}`);
    }
  };

  /** 3: GET /books; each press chooses the next book. */
  const books = async () => {
    if (!tokenRef.current) {
      log('books: pair first (2)');
      return;
    }
    try {
      if (booksRef.current.length === 0) {
        const started = Date.now();
        booksRef.current = await getBooks(host, portRef.current, tokenRef.current);
        log(`books: ${booksRef.current.length} in ${Date.now() - started} ms`);
      }
      if (booksRef.current.length === 0) {
        return;
      }
      bookAtRef.current = (bookAtRef.current + 1) % booksRef.current.length;
      const b = booksRef.current[bookAtRef.current];
      log(`books: chosen ${bookAtRef.current + 1} - ${b.name} (${(b.size / 1048576).toFixed(1)} MB)`);
    } catch (e) {
      log('books: ' + errorText(e));
    }
  };

  /** Stops and lets go of the player. */
  const stop = async () => {
    const player = playerRef.current;
    playerRef.current = null;
    lastTimeRef.current = -1;
    if (!player) {
      return;
    }
    try {
      player.pause();
      await (player as any).deinitialize();
      log('sound: stopped');
    } catch (e) {
      log('sound: stop - ' + errorText(e));
    }
  };

  /**
   * A player on an address, every event logged.
   * @param url the address.
   */
  const playUrl = async (url: string) => {
    await stop();
    const player = new AudioPlayer();
    playerRef.current = player;
    updatesRef.current = 0;
    const p = player as any;
    for (const name of ['loadedmetadata', 'canplay', 'playing', 'pause', 'waiting', 'stalled', 'seeking', 'seeked', 'ended']) {
      p.addEventListener(name, () => {
        if (playerRef.current === player) {
          log(`sound: ${name} at ${Number(p.currentTime).toFixed(2)} s (duration ${Number(p.duration).toFixed(1)})`);
        }
      });
    }
    p.addEventListener('error', () => {
      const err = p.error;
      log(`sound: ERROR code ${err?.code ?? '?'} ${err?.message ?? ''}`);
    });
    p.addEventListener('timeupdate', () => {
      updatesRef.current++;
    });
    try {
      const started = Date.now();
      await player.initialize();
      log(`sound: initialized in ${Date.now() - started} ms`);
      p.autoplay = true;
      p.src = url;
      log('sound: src set - ' + url.replace(/token=[0-9a-f]+/, 'token=...'));
      player.play();
    } catch (e) {
      log('sound: ' + errorText(e));
    }
  };

  /** 4: the chosen book's audio by BookManager's /slice (plain http). */
  const playBook = async () => {
    const b = booksRef.current[bookAtRef.current];
    if (!b) {
      log('play: choose a book first (3)');
      return;
    }
    try {
      const started = Date.now();
      const readAt = (offset: number, length: number) =>
        readBook(host, portRef.current, tokenRef.current, b.path, offset, length);
      const entries = await readZipDirectory(b.size, readAt);
      log(`zip: ${entries.size} entries in ${Date.now() - started} ms (XHR arraybuffer over /book)`);
      let audio: ZipEntry | undefined;
      entries.forEach((e) => {
        if (audioType(e.name) && e.method === 0 && (!audio || e.size > audio.size)) {
          audio = e;
        }
      });
      if (!audio) {
        log('zip: no stored audio entry in this book - choose another (3)');
        return;
      }
      const offset = await zipDataOffset(audio, readAt);
      log(`zip: ${audio.name} at ${offset}, ${(audio.size / 1048576).toFixed(1)} MB`);
      await playUrl(
        sliceUrl(host, portRef.current, tokenRef.current, b.path, offset, audio.size, audioType(audio.name)),
      );
    } catch (e) {
      log('play: ' + errorText(e));
    }
  };

  /** 5: the Public library by https: its list, a size by Range 0-0, its ZIP directory by ranges. */
  const publicProbe = async () => {
    try {
      const list = await http({method: 'GET', url: PUBLIC_LIST_URL});
      const books = (JSON.parse(list.text).books ?? []) as any[];
      log(`public: list ${list.status} in ${list.ms} ms, ${books.length} books`);
      if (books.length === 0) {
        return;
      }
      const path = String(books[0].path);
      const url = path.startsWith('https://') ? path : PUBLIC_LIST_URL.replace(/[^/]*$/, '') + path;
      const head = await http({method: 'GET', url, headers: {Range: 'bytes=0-0'}, binary: true});
      const range = head.header('Content-Range');
      const size = Number(range.split('/')[1] ?? 0);
      log(`public: ${path} - ${head.status}, ${head.bytes.length} byte, Content-Range "${range}" in ${head.ms} ms`);
      const readAt = async (offset: number, length: number) => {
        const a = await http({
          method: 'GET',
          url,
          headers: {Range: `bytes=${offset}-${offset + length - 1}`},
          binary: true,
          timeoutMs: 30000,
        });
        if (a.status !== 206) {
          throw new Error(`range: HTTP ${a.status}`);
        }
        return a.bytes;
      };
      const started = Date.now();
      const entries = await readZipDirectory(size, readAt);
      log(`public: zip ${entries.size} entries in ${Date.now() - started} ms (https ranges)`);
    } catch (e) {
      log('public: ' + errorText(e));
    }
  };

  /** 6: 30 s on (currentTime set). */
  const seek = () => {
    const p = playerRef.current as any;
    if (!p) {
      return;
    }
    const to = Number(p.currentTime) + 30;
    log(`sound: seek to ${to.toFixed(2)}`);
    p.currentTime = to;
  };

  /** 7: playbackRate 1.25 (listed as not supported - the 5 s line's speed says). */
  const faster = () => {
    const p = playerRef.current as any;
    if (!p) {
      return;
    }
    try {
      p.playbackRate = 1.25;
      log(`sound: playbackRate set 1.25 - reads back ${p.playbackRate}`);
    } catch (e) {
      log('sound: playbackRate - ' + errorText(e));
    }
  };

  /** 8: play / pause. */
  const playPause = () => {
    const p = playerRef.current as any;
    if (!p) {
      return;
    }
    if (p.paused) {
      p.play();
    } else {
      p.pause();
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.left}>
        <Text style={styles.title}>ReaderVega {VERSION_TEXT} - probes</Text>
        {coding ? (
          <View>
            <Text style={styles.hint}>The code BookManager shows:</Text>
            <ProbeButton
              first
              label={digits.map((d, i) => (i === digitAt ? `[${d}]` : ` ${d} `)).join('')}
              onPress={sendCode}
            />
            <Text style={styles.hint}>Up / Down change, Left / Right move, OK sends, Back drops it.</Text>
          </View>
        ) : (
          <View>
            <ProbeButton first label="1 Find BookManager (/info)" onPress={find} />
            <ProbeButton label="2 Pair (code shown on BookManager)" onPress={pair} />
            <ProbeButton label="3 Books - next book" onPress={books} />
            <ProbeButton label="4 Play its audio (http /slice)" onPress={playBook} />
            <ProbeButton label="5 Public library (https ranges)" onPress={publicProbe} />
            <ProbeButton label="6 Seek +30 s" onPress={seek} />
            <ProbeButton label="7 Speed 1.25" onPress={faster} />
            <ProbeButton label="8 Play / Pause" onPress={playPause} />
            <ProbeButton label="9 Stop the sound" onPress={stop} />
          </View>
        )}
      </View>
      <View style={styles.right}>
        <Text style={styles.sample}>
          {SAMPLE.map((w, i) => (
            <Text key={i} style={i === lit ? styles.lit : undefined}>
              {w + (i < SAMPLE.length - 1 ? ' ' : '')}
            </Text>
          ))}
        </Text>
        <ScrollView style={styles.log}>
          {lines.slice(-40).map((line, i) => (
            <Text key={i} style={styles.logLine}>
              {line}
            </Text>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#14182A',
    paddingHorizontal: 48,
    paddingVertical: 32,
  },
  left: {
    width: 560,
    marginRight: 32,
  },
  right: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '600',
    marginBottom: 16,
  },
  hint: {
    color: '#C8C8C8',
    fontSize: 22,
    marginVertical: 8,
  },
  button: {
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 6,
    backgroundColor: '#24304A',
  },
  buttonFocused: {
    borderColor: '#FFD700',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 24,
  },
  sample: {
    color: '#F0F0F0',
    fontSize: 30,
    lineHeight: 44,
    marginBottom: 16,
  },
  lit: {
    backgroundColor: '#FFD700',
    color: '#000000',
  },
  log: {
    flex: 1,
    backgroundColor: '#0C0F1C',
    padding: 8,
  },
  logLine: {
    color: '#B8E0B8',
    fontSize: 18,
  },
});
