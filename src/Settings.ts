// ReaderVega - epubunum's reader for Vega Fire TV.

import {Storage as AsyncStorage} from './Storage';

/** Storage key of BookManager's typed address (the other readers' "managerHost"). */
const KEY_MANAGER_HOST = 'managerHost';

/**
 * BookManager's typed address ('' = none typed yet).
 * @returns the address.
 */
export async function managerHost(): Promise<string> {
  return (await AsyncStorage.getItem(KEY_MANAGER_HOST)) ?? '';
}

/**
 * Keeps BookManager's typed address.
 * @param host the address ('' forgets it).
 */
export async function keepManagerHost(host: string): Promise<void> {
  await AsyncStorage.setItem(KEY_MANAGER_HOST, host.trim());
}

/**
 * A typed address made tidy: spaces out, a scheme or a path dropped, the
 * port dropped too (the ten link ports are tried).
 * @param text what was typed.
 * @returns the host ('' when nothing usable).
 */
export function cleanHost(text: string): string {
  let host = text.trim().replace(/^[a-z]+:\/\//i, '');
  host = host.split('/')[0];
  host = host.split(':')[0];
  return host.replace(/\s+/g, '');
}

/** Storage key of the reading speed. */
const KEY_SPEED = 'speed';
/** Storage key of the page's text size (a scale of its own sizes). */
const KEY_TEXT_SIZE = 'textSize';
/** Storage key of autoplay ('1' / '0'). */
const KEY_AUTOPLAY = 'autoplay';

/**
 * A kept number, or a default.
 * @param key its key.
 * @param fallback the default.
 * @returns the number.
 */
async function keptNumber(key: string, fallback: number): Promise<number> {
  const text = await AsyncStorage.getItem(key);
  const value = text ? Number(text) : NaN;
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * The reading speed (1 = as recorded).
 * @returns the speed.
 */
export function keptSpeed(): Promise<number> {
  return keptNumber(KEY_SPEED, 1);
}

/**
 * Keeps the reading speed.
 * @param speed the speed.
 */
export async function keepSpeed(speed: number): Promise<void> {
  await AsyncStorage.setItem(KEY_SPEED, String(speed));
}

/**
 * The page's text size (1 = its own sizes).
 * @returns the scale.
 */
export function keptTextSize(): Promise<number> {
  return keptNumber(KEY_TEXT_SIZE, 1);
}

/**
 * Autoplay: a book plays as soon as it opens (on when never set).
 * @returns on or off.
 */
export async function keptAutoplay(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY_AUTOPLAY)) !== '0';
}

/**
 * Keeps autoplay.
 * @param on on or off.
 */
export async function keepAutoplay(on: boolean): Promise<void> {
  await AsyncStorage.setItem(KEY_AUTOPLAY, on ? '1' : '0');
}

/**
 * Keeps the page's text size.
 * @param scale the scale.
 */
export async function keepTextSize(scale: number): Promise<void> {
  await AsyncStorage.setItem(KEY_TEXT_SIZE, String(scale));
}

/** Storage key of the library shown ("bookmanager", "public"). */
const KEY_LIBRARY = 'library';

/**
 * The library shown, as chosen in Select Library ('' = never chosen).
 * @returns its id.
 */
export async function keptLibrary(): Promise<string> {
  return (await AsyncStorage.getItem(KEY_LIBRARY)) ?? '';
}

/**
 * Keeps the library shown.
 * @param id its id.
 */
export async function keepLibrary(id: string): Promise<void> {
  await AsyncStorage.setItem(KEY_LIBRARY, id);
}

/** Storage key of the library's order ("recent", "title", "author"). */
const KEY_LIBRARY_SORT = 'librarySort';

/**
 * The library's order ('' = never chosen: Recent).
 * @returns its name.
 */
export async function keptLibrarySort(): Promise<string> {
  return (await AsyncStorage.getItem(KEY_LIBRARY_SORT)) ?? '';
}

/**
 * Keeps the library's order.
 * @param sort its name.
 */
export async function keepLibrarySort(sort: string): Promise<void> {
  await AsyncStorage.setItem(KEY_LIBRARY_SORT, sort);
}
