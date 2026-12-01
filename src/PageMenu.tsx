// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {useEffect, useRef} from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {ContentsItem} from './Book';

/** The menu's rows, in order (ReaderTVOS's PageMenu: the highlight's rows come later). */
export const MENU_ROWS = ['play', 'resume', 'contents', 'speed', 'textSize', 'autoplay', 'library'] as const;

/** One of the menu's rows. */
export type MenuRow = (typeof MENU_ROWS)[number];

/** The speeds offered (Left / Right on Speed). */
export const SPEEDS = [0.75, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0];

/** The paragraph's size at a scale of 1, pt (Page's SIZE_PARA) - the text size is shown as the paragraph's pt. */
export const PARA_PT = 32;

/** The paragraph sizes offered, pt (Left / Right on Text size); headings and notes keep their proportion. */
export const TEXT_PTS = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];

/** The text sizes offered, as a scale of the page's own (TEXT_PTS / PARA_PT). */
export const TEXT_SIZES = TEXT_PTS.map((pt) => pt / PARA_PT);

/** What the menu shows. */
export interface MenuState {
  /** It is open. */
  open: boolean;
  /** The row chosen. */
  row: number;
  /** The contents are shown instead of the rows. */
  inContents: boolean;
  /** The contents entry chosen. */
  entry: number;
}

/** The menu closed. */
export const MENU_CLOSED: MenuState = {open: false, row: 0, inContents: false, entry: 0};

/** The menu's props. */
interface PageMenuProps {
  /** Its state. */
  menu: MenuState;
  /** The sound plays (the first row says Pause). */
  playing: boolean;
  /** The speed. */
  speed: number;
  /** The text size's scale. */
  textSize: number;
  /** The book's contents. */
  contents: ContentsItem[];
  /** Autoplay is on. */
  autoplay: boolean;
}

/**
 * A row's name.
 * @param row the row.
 * @param playing the sound plays.
 * @returns the name.
 */
function rowName(row: MenuRow, playing: boolean): string {
  switch (row) {
    case 'play':
      return playing ? 'Pause' : 'Play';
    case 'resume':
      return 'Back to the book';
    case 'contents':
      return 'Contents';
    case 'speed':
      return 'Speed';
    case 'textSize':
      return 'Text size';
    case 'autoplay':
      return 'Autoplay';
    case 'library':
      return 'Library';
  }
}

/**
 * The page's menu (ReaderTVOS's PageMenu): a panel on the right of the
 * page - the rows, or the book's contents. Nothing in it takes the focus:
 * the app's key handler moves the choice (Up / Down), changes a value
 * (Left / Right), chooses (OK) and closes (Back).
 * @param props the menu's state and the values it shows.
 * @returns the panel, or nothing when closed.
 */
export const PageMenu = ({menu, playing, speed, textSize, contents, autoplay}: PageMenuProps) => {
  const list = useRef<FlatList<ContentsItem> | null>(null);

  // the chosen entry kept in view
  useEffect(() => {
    if (menu.open && menu.inContents && contents.length && list.current) {
      try {
        list.current.scrollToIndex({index: Math.min(menu.entry, contents.length - 1), viewPosition: 0.4});
      } catch {
        // laid out later: onScrollToIndexFailed
      }
    }
  }, [menu.open, menu.inContents, menu.entry, contents.length]);

  if (!menu.open) {
    return null;
  }
  if (menu.inContents) {
    return (
      <View style={styles.panel}>
        <Text style={styles.heading}>Contents</Text>
        {contents.length === 0 ? (
          <Text style={styles.empty}>This book has no contents.</Text>
        ) : (
          <FlatList
            ref={list}
            data={contents}
            extraData={menu.entry}
            keyExtractor={(_: ContentsItem, i: number) => String(i)}
            scrollEnabled={false}
            focusable={false}
            initialNumToRender={40}
            onScrollToIndexFailed={(info: {index: number; averageItemLength: number}) => {
              list.current?.scrollToOffset({offset: info.averageItemLength * info.index, animated: false});
            }}
            renderItem={({item, index}: {item: ContentsItem; index: number}) => (
              <View style={[styles.row, index === menu.entry && styles.chosen]}>
                <Text
                  style={[styles.rowText, {paddingLeft: Math.min(item.level, 4) * 24}]}
                  numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
            )}
          />
        )}
        <Text style={styles.keys}>Up / Down choose - OK go there - Back the menu</Text>
      </View>
    );
  }
  return (
    <View style={styles.panel}>
      {MENU_ROWS.map((row, i) => {
        const value =
          row === 'speed'
            ? `< ${speed.toFixed(2)}x >`
            : row === 'textSize'
              ? `< ${Math.round(textSize * PARA_PT)} pt >`
              : row === 'autoplay'
                ? `< ${autoplay ? 'On' : 'Off'} >`
                : '';
        return (
          <View key={row} style={[styles.row, i === menu.row && styles.chosen]}>
            <Text style={styles.rowText}>{rowName(row, playing)}</Text>
            {value !== '' && <Text style={styles.value}>{value}</Text>}
          </View>
        );
      })}
      <Text style={styles.keys}>Up / Down choose - Left / Right change - OK - Back closes</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 640,
    backgroundColor: 'rgba(16, 18, 28, 0.96)',
    paddingHorizontal: 32,
    paddingTop: 48,
    paddingBottom: 24,
    borderLeftWidth: 2,
    borderLeftColor: '#3A4260',
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  chosen: {
    borderColor: '#FFD700',
    backgroundColor: '#24304A',
  },
  rowText: {
    flex: 1,
    color: '#E0E0E0',
    fontSize: 26,
  },
  value: {
    color: '#FFD700',
    fontSize: 24,
    marginLeft: 16,
  },
  empty: {
    color: '#C0C0C0',
    fontSize: 22,
  },
  keys: {
    color: '#707070',
    fontSize: 16,
    marginTop: 12,
  },
});
