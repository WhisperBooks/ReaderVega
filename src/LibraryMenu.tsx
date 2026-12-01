// ReaderVega - epubunum's reader for Vega Fire TV.

import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

/**
 * The library's menu, as ReaderTVOS's LibraryMenu (Epubunum zip 447): OK
 * held on a cover = that book's menu (its title as the menu's title -
 * "... - unavailable" when it cannot be opened now; Open book first, only
 * when it can be; Select Library); the remote's Menu key or the Menu button
 * = the library's own rows (Library order, Autoplay, Book storage, About,
 * Select Library - Text size and Speed are the book's menu's only: the
 * owner 2026-12-01 19:44). No faded rows: a row that can do nothing
 * is left out. The rows take the focus (Up / Down move it); Left / Right
 * change a row's value, OK chooses, Back or Menu closes - App drives it.
 */

/** A row of the library's menu. */
export type LibRow = 'open' | 'selectLibrary' | 'sort' | 'autoplay' | 'storage' | 'about';

/** The library's orders (the Apple TV's LibrarySort). */
export const LIBRARY_SORTS = ['recent', 'title', 'author'] as const;

/** One of the library's orders. */
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

/** An order's name. */
export const SORT_NAMES: Record<LibrarySort, string> = {recent: 'Recent', title: 'Title', author: 'Author'};

/** The library's own rows, in order. */
export const LIBRARY_ROWS: LibRow[] = ['sort', 'autoplay', 'storage', 'about', 'selectLibrary'];

/** What the menu is. */
export interface LibMenuState {
  /** It is open. */
  open: boolean;
  /** The book it is for ('' = the library's own menu). */
  bookKey: string;
  /** Its title. */
  title: string;
  /** Its rows. */
  rows: LibRow[];
  /** When it opened (ms) - a press just after is the one that opened it. */
  since: number;
}

/** The menu closed. */
export const LIB_MENU_CLOSED: LibMenuState = {open: false, bookKey: '', title: '', rows: [], since: 0};

/**
 * A row's name.
 * @param row the row.
 * @returns its name.
 */
export function libRowName(row: LibRow): string {
  switch (row) {
    case 'open':
      return 'Open book';
    case 'selectLibrary':
      return 'Select Library';
    case 'sort':
      return 'Library order';
    case 'autoplay':
      return 'Autoplay';
    case 'storage':
      return 'Book storage';
    case 'about':
      return 'About';
  }
}

/**
 * Left / Right change the row's value.
 * @param row the row.
 * @returns they do.
 */
export function libRowStepped(row: LibRow): boolean {
  return row === 'sort' || row === 'autoplay';
}

/** A row's props. */
interface RowProps {
  /** Its name. */
  name: string;
  /** Its value ('' = none). */
  value: string;
  /** Left / Right change it ("< value >"). */
  stepped: boolean;
  /** It takes the focus first. */
  first: boolean;
  /** Told when it takes the focus. */
  onFocused: () => void;
  /** OK on it. */
  onPress: () => void;
}

/**
 * One row: its name at the left, its value at the right, a yellow frame
 * when focused.
 * @param props the row.
 * @returns the row.
 */
const Row = ({name, value, stepped, first, onFocused, onPress}: RowProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      hasTVPreferredFocus={first}
      onFocus={() => {
        setFocused(true);
        onFocused();
      }}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.row, focused && styles.focused]}>
      <Text style={styles.name}>{name}</Text>
      {value ? <Text style={styles.value}>{stepped ? `<  ${value}  >` : value}</Text> : null}
    </Pressable>
  );
};

/** The menu's props. */
interface LibraryMenuProps {
  /** Its state. */
  menu: LibMenuState;
  /** A row's value ('' = none). */
  valueOf: (row: LibRow) => string;
  /** A row takes the focus. */
  onFocusRow: (row: LibRow) => void;
  /** OK on a row. */
  onChoose: (row: LibRow) => void;
}

/**
 * The library's menu: a panel with its title and rows, the keys' help at
 * its foot.
 * @param props the menu, the rows' values, the focus and choice callbacks.
 * @returns the panel.
 */
export const LibraryMenu = ({menu, valueOf, onFocusRow, onChoose}: LibraryMenuProps) => (
  <View style={styles.panel}>
    <Text style={styles.title} numberOfLines={2}>
      {menu.title}
    </Text>
    {menu.rows.map((row, i) => (
      <Row
        key={row}
        name={libRowName(row)}
        value={valueOf(row)}
        stepped={libRowStepped(row)}
        first={i === 0}
        onFocused={() => onFocusRow(row)}
        onPress={() => onChoose(row)}
      />
    ))}
    <Text style={styles.foot}>Up / Down choose - Left / Right change - OK - Back closes</Text>
  </View>
);

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'center',
    width: 460,
    borderWidth: 3,
    borderColor: '#FFD700',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
    backgroundColor: '#1A2036',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginBottom: 4,
    backgroundColor: '#24304A',
  },
  focused: {
    borderColor: '#FFD700',
  },
  name: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 17,
  },
  value: {
    color: '#FFD700',
    fontSize: 17,
  },
  foot: {
    color: '#9AA0B0',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
});
