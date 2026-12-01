// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {memo, ReactNode, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, FlatList, StyleSheet, Text, View} from 'react-native';
import {BookState} from './Book';
import {Block} from './Epub';

/**
 * The page's colours: ReaderTVOS's dark page (Epubunum's DARK_PAGE, DARK_TEXT, DARK_HIGHLIGHT,
 * DARK_UNIT_HIGHLIGHT, DARK_NOTE). The word lit is also gold text: Vega draws a nested span's colour
 * but not its background (zip 09 on the stick), so the backgrounds are drawn on top-level Text (one per
 * word) - gold text keeps the word plain to see if they are not.
 */
const COLORS = {
  page: '#1E1E1E',
  text: '#D8D8D8',
  word: '#6B5310',
  wordText: '#FFD700',
  unit: '#2A3850',
  note: '#2C2C34',
  cursor: '#6B5310',
  dim: '#9A9A9A',
};

/** A piece of a word: its text and the ids around it. */
interface Part {
  /** The text. */
  text: string;
  /** The ids of the elements around it, the nearest first. */
  ids: string[];
}

/** A word as drawn: its parts (a word's span, the comma after it) up to and with the space after it. */
type Word = Part[] | 'break';

/**
 * A block's text as words: each a top-level Text on the page (its background drawn); a line
 * break (br) as 'break'.
 * @param block the block.
 * @returns the words.
 */
function wordsOf(block: Block): Word[] {
  const words: Word[] = [];
  let current: Part[] = [];
  const close = () => {
    if (current.length) {
      words.push(current);
      current = [];
    }
  };
  for (const seg of block.segments) {
    // a br's line break may have been joined to the text around it: every
    // "\n" is a break of its own, never inside a word (a word with a "\n"
    // is two lines tall - its whole row with it)
    const lines = seg.text.split('\n');
    for (let n = 0; n < lines.length; n++) {
      if (n > 0) {
        close();
        words.push('break');
      }
      addPieces(lines[n], seg.ids);
    }
  }
  close();
  return words;

  /**
   * A piece of text added as words.
   * @param text the text (no line break in it).
   * @param ids the ids around it.
   */
  function addPieces(text: string, ids: string[]): void {
    const pieces = text.match(/[^ ]+ *| +/g) || [];
    for (const piece of pieces) {
      if (piece[0] === ' ' && current.length) {
        // a space alone: it ends the word before
        current.push({text: piece, ids});
        close();
        continue;
      }
      current.push({text: piece, ids});
      if (piece.endsWith(' ')) {
        close();
      }
    }
  }
}

/**
 * The ids a word's parts are in.
 * @param word the word.
 * @returns the ids.
 */
function idsOf(word: Part[]): string[] {
  const ids: string[] = [];
  for (const p of word) {
    for (const id of p.ids) {
      if (!ids.includes(id)) {
        ids.push(id);
      }
    }
  }
  return ids;
}

/** The spinner shows after this much waiting, ms. */
const WAIT_SHOWN_MS = 400;

/** Where the lit word's line is kept on the screen: this far down it. */
const READ_LINE = 0.35;

/** Words made once per block (a block's text never changes). */
const wordCache = new WeakMap<Block, Word[]>();

/** A heading's font size and line height at scale 1. */
const SIZE_HEADING = [40, 52];
/** A smaller heading's (h3 - h6). */
const SIZE_SUBHEADING = [34, 44];
/** The space under a block at scale 1, px (scaled with the text - zip 28). */
const BLOCK_GAP = 18;
/** A paragraph's. */
const SIZE_PARA = [32, 46];
/** A note's. */
const SIZE_NOTE = [26, 38];

/** One block's props. */
interface BlockProps {
  /** The block. */
  block: Block;
  /** The id lit in it ('' = none in this block). */
  lit: string;
  /** The ids of the lit sentence, space-separated ('' = none in this block). */
  unit: string;
  /** It is the cursor's block. */
  atCursor: boolean;
  /** Told where each word's line is in the block (its ids, y in px) - the page scrolls by the lit word. */
  onWordY: (ids: string[], y: number) => void;
  /** The text size: a scale of the page's own sizes. */
  scale: number;
}

/**
 * A block of the page: its words wrapped as a paragraph, each a Text of its own so that the lit
 * word's and the sentence's backgrounds are drawn. Memoized - only the blocks the highlight enters
 * or leaves are drawn again (ReaderTVOS zip 39: a chapter can be 659 paragraphs).
 * @param props the block, its lit id and sentence, the cursor.
 * @returns the block.
 */
const BlockView = memo(({block, lit, unit, atCursor, onWordY, scale}: BlockProps) => {
  let words = wordCache.get(block);
  if (!words) {
    words = wordsOf(block);
    wordCache.set(block, words);
  }
  const unitIds = unit ? new Set(unit.split(' ')) : null;
  const size = block.kind === 'h' ? (block.level > 2 ? SIZE_SUBHEADING : SIZE_HEADING) : block.kind === 'n' ? SIZE_NOTE : SIZE_PARA;
  const gap = {marginBottom: Math.max(2, Math.round(BLOCK_GAP * scale))};
  const textStyle = [
    block.kind === 'h' ? styles.heading : styles.para,
    {fontSize: Math.round(size[0] * scale), lineHeight: Math.round(size[1] * scale)},
  ];
  return (
    <View style={[styles.block, gap, block.kind === 'n' && styles.note, atCursor && styles.cursor]}>
      <View style={styles.words}>
        {words.map((word, i) => {
          if (word === 'break') {
            return <View key={i} style={styles.lineBreak} />;
          }
          const isLit = lit !== '' && word.some((p) => p.ids.includes(lit));
          const inUnit = unitIds !== null && word.some((p) => p.ids.some((id) => unitIds.has(id)));
          const onLayout = (e: any) => onWordY(idsOf(word), e.nativeEvent.layout.y);
          if (isLit) {
            // the lit word: its own Text on amber; the comma after it and the
            // space are not lit (Vega draws no nested span's background)
            return (
              <View key={i} onLayout={onLayout} style={[styles.wordRow, inUnit && styles.litUnit]}>
                {word.map((p, k) => {
                  if (!p.ids.includes(lit)) {
                    return (
                      <Text key={k} numberOfLines={1} style={textStyle}>
                        {p.text}
                      </Text>
                    );
                  }
                  const m = /^(.*?)( *)$/.exec(p.text);
                  const core = m ? m[1] : p.text;
                  const space = m ? m[2] : '';
                  return (
                    <React.Fragment key={k}>
                      <Text numberOfLines={1} style={[textStyle, styles.litWord, styles.litText]}>
                        {core}
                      </Text>
                      {space !== '' && (
                        <Text numberOfLines={1} style={textStyle}>
                          {space}
                        </Text>
                      )}
                    </React.Fragment>
                  );
                })}
              </View>
            );
          }
          return (
            <Text
              key={i}
              numberOfLines={1}
              onLayout={onLayout}
              style={[textStyle, inUnit ? styles.litUnit : undefined]}>
              {word.map((p, k) => (
                <Text key={k}>{p.text}</Text>
              ))}
            </Text>
          );
        })}
      </View>
    </View>
  );
});

/** The page's props. */
interface PageProps {
  /** The book's state. */
  book: BookState;
  /** Play was asked and the voice is not heard yet. */
  starting: boolean;
  /** The text size: a scale of the page's own sizes. */
  textSize: number;
  /** Drawn over the page (the page's menu). */
  children?: ReactNode;
}

/**
 * The book's page: its title, the chapter's blocks scrolled so the cursor's
 * block sits a little above the middle; nothing on it takes the focus (the
 * remote's keys come by the app's useTVEventHandler).
 * @param props the book's state.
 * @returns the page.
 */
export const Page = ({book, starting, textSize, children}: PageProps) => {
  // the spinner: shown only after WAIT_SHOWN_MS of waiting (a seek in the
  // file playing takes ~0.1 - 0.2 s - no flash for it)
  const waiting = (book.busy !== '' || starting) && !book.problem;
  const [showWait, setShowWait] = useState(false);
  useEffect(() => {
    if (!waiting) {
      setShowWait(false);
      return;
    }
    const timer = setTimeout(() => setShowWait(true), WAIT_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const list = useRef<FlatList<Block> | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const now = useRef(book);
  now.current = book;
  // each word's line in its block, by id (cleared with each chapter)
  const ys = useRef(new Map<string, number>());
  const shownBlocks = useRef<Block[]>([]);
  const shownSize = useRef(textSize);
  const lastScroll = useRef('');
  const [height, setHeight] = useState(0);
  const heightRef = useRef(0);
  heightRef.current = height;
  if (shownBlocks.current !== book.blocks || shownSize.current !== textSize) {
    // a new chapter or a new text size: every line moves - measured again
    shownBlocks.current = book.blocks;
    shownSize.current = textSize;
    ys.current = new Map();
    lastScroll.current = '';
  }

  /**
   * Scrolls so the lit word's line sits READ_LINE down the screen (only when its line changed).
   * @returns false when its line is not known yet.
   */
  const scrollToWord = (): boolean => {
    const b = now.current;
    const y = ys.current.get(b.litId);
    if (b.litBlock < 0 || y === undefined || !list.current || heightRef.current <= 0) {
      return false;
    }
    const key = `w:${b.litBlock}:${y}`;
    if (key !== lastScroll.current) {
      lastScroll.current = key;
      try {
        list.current.scrollToIndex({
          index: b.litBlock,
          viewPosition: 0,
          viewOffset: heightRef.current * READ_LINE - y,
          animated: true,
        });
      } catch {
        // not laid out yet: onScrollToIndexFailed
      }
    }
    return true;
  };

  /** A word's line known: kept; the page scrolls when it is the lit word's. */
  const onWordY = useRef((ids: string[], y: number) => {
    for (const id of ids) {
      ys.current.set(id, y);
    }
    if (ids.includes(now.current.litId)) {
      scrollToWord();
    }
  }).current;

  // the lit word's line kept in view; else the cursor's block
  useEffect(() => {
    if (!book.blocks.length || !list.current) {
      return;
    }
    if (book.litBlock >= 0 && book.litBlock === book.cursor && scrollToWord()) {
      return;
    }
    const index = Math.min(book.cursor, book.blocks.length - 1);
    const key = `b:${index}`;
    if (key === lastScroll.current) {
      return;
    }
    lastScroll.current = key;
    try {
      list.current.scrollToIndex({index, viewPosition: 0, viewOffset: heightRef.current * 0.2, animated: true});
    } catch {
      // not laid out yet: onScrollToIndexFailed
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.cursor, book.blocks, book.litId, book.litBlock, height, textSize]);

  useEffect(
    () => () => {
      if (retry.current) {
        clearTimeout(retry.current);
      }
    },
    [],
  );

  return (
    <View style={styles.page}>
      <View style={styles.top}>
        <Text style={styles.title} numberOfLines={1}>
          {book.title}
          {book.author ? <Text style={styles.author}>{'  ' + book.author}</Text> : null}
        </Text>
        <Text style={styles.where} numberOfLines={1}>
          {book.busy || book.chapterTitle}
        </Text>
      </View>
      {book.problem ? (
        <Text style={styles.problem}>{book.problem}</Text>
      ) : (
        <FlatList
          ref={list}
          style={styles.list}
          onLayout={(e: any) => setHeight(e.nativeEvent.layout.height)}
          data={book.blocks}
          keyExtractor={(b: Block) => String(b.id)}
          renderItem={({item}: {item: Block}) => (
            <BlockView
              block={item}
              lit={item.id === book.litBlock ? book.litId : ''}
              unit={item.id === book.litBlock ? book.litUnit : ''}
              atCursor={item.id === book.cursor && !book.playing}
              onWordY={onWordY}
              scale={textSize}
            />
          )}
          extraData={`${book.litBlock}:${book.litId}:${book.litUnit}:${book.cursor}:${book.playing}:${textSize}`}
          scrollEnabled={false}
          focusable={false}
          initialNumToRender={30}
          windowSize={9}
          onScrollToIndexFailed={(info: {index: number; averageItemLength: number}) => {
            list.current?.scrollToOffset({offset: info.averageItemLength * info.index, animated: false});
            if (retry.current) {
              clearTimeout(retry.current);
            }
            retry.current = setTimeout(() => {
              lastScroll.current = '';
              if (!scrollToWord()) {
                try {
                  list.current?.scrollToIndex({index: info.index, viewPosition: 0, animated: false});
                } catch {
                  // left where it is
                }
              }
            }, 120);
          }}
          ListFooterComponent={<View style={{height: Math.max(height * 0.7, 300)}} />}
        />
      )}
      {waiting && showWait && (
        <View style={styles.waitBox} pointerEvents="none">
          <ActivityIndicator size="large" color={COLORS.wordText} />
          <Text style={styles.waitText}>{book.busy || 'Starting the sound'}</Text>
        </View>
      )}
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, {width: `${(book.progress * 100).toFixed(2)}%`}]} />
        </View>
        <Text style={styles.progressText} numberOfLines={1}>
          {`${Math.floor(book.progress * 100)}%`}
        </Text>
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: COLORS.page,
    paddingHorizontal: 72,
    paddingTop: 16,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  title: {
    flex: 1,
    color: COLORS.dim,
    fontSize: 20,
    fontWeight: '600',
  },
  author: {
    color: COLORS.dim,
    fontWeight: '400',
  },
  where: {
    color: COLORS.dim,
    fontSize: 18,
    maxWidth: '50%',
    marginLeft: 24,
  },
  list: {
    flex: 1,
  },
  block: {
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    paddingLeft: 16,
  },
  cursor: {
    borderLeftColor: COLORS.cursor,
  },
  heading: {
    color: COLORS.text,
    fontWeight: '600',
  },
  para: {
    color: COLORS.text,
  },
  note: {
    backgroundColor: COLORS.note,
  },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  wordRow: {
    flexDirection: 'row',
  },
  lineBreak: {
    width: '100%',
    height: 0,
  },
  litWord: {
    backgroundColor: COLORS.word,
  },
  litUnit: {
    backgroundColor: COLORS.unit,
  },
  litText: {
    color: COLORS.wordText,
  },
  problem: {
    color: '#FF9A9A',
    fontSize: 26,
    marginTop: 40,
  },
  waitBox: {
    position: 'absolute',
    alignSelf: 'center',
    top: '38%',
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingVertical: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
  },
  waitText: {
    color: COLORS.text,
    fontSize: 22,
    marginTop: 12,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: '#303038',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: COLORS.cursor,
  },
  progressText: {
    color: COLORS.dim,
    fontSize: 16,
    width: 64,
    textAlign: 'right',
  },
});
