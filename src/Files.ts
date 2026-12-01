// ReaderVega - epubunum's reader for Vega Fire TV.

import * as FileSystem from '@amazon-devices/expo-file-system';
import {errorText, log} from './Log';

/**
 * Files on the stick (Amazon's @amazon-devices/expo-file-system, upstream
 * 15.8.0 - the legacy API), as zips 36 - 37's probe found it on Vega 2.0:
 * paths have no scheme ("/cache/..."); an Image shows a file only as
 * "file:///cache/..." (the bare path: "URL rejected: No host part");
 * getInfoAsync's size is a STRING; deleteAsync deletes files, not folders
 * ("resource is not a regular file"); makeDirectoryAsync may throw
 * "message: Success" - its result is checked with getInfoAsync instead;
 * downloadAsync is native (libcurl) and takes headers (a Range: 206 and
 * exactly those bytes); getFreeDiskStorageAsync works (total: always 0).
 * writeAsStringAsync with encoding "base64" does NOT decode: it writes the
 * text base64-encoded again (zip 38: 4/3 of the text) - bytes made in
 * JavaScript cannot be written, so nothing here writes them.
 * Nothing is written that would leave less than KEEP_FREE.
 */

/** Never left free on the stick by a write of ours: 1 GiB (the readers' STREAM_KEEP_FREE). */
export const KEEP_FREE = 1073741824;

/**
 * The cache folder ("/cache/"), with its "/" ('' = none).
 * @returns the folder.
 */
export function cacheFolder(): string {
  const c = FileSystem.cacheDirectory || '';
  return c && !c.endsWith('/') ? c + '/' : c;
}

/**
 * A file's address for an Image.
 * @param path the file's path (no scheme).
 * @returns "file://" + the path.
 */
export function fileUri(path: string): string {
  return 'file://' + path.replace(/^file:\/\//, '');
}

/**
 * A file's size.
 * @param path its path.
 * @returns its size in bytes, or -1 when it is not there (or is a folder).
 */
export async function fileSize(path: string): Promise<number> {
  try {
    const info: any = await (FileSystem.getInfoAsync as any)(path, {size: true});
    if (!info || !info.exists || info.isDirectory) {
      return -1;
    }
    const size = Number(info.size);
    return Number.isFinite(size) ? size : -1;
  } catch {
    return -1;
  }
}

/**
 * Makes a folder (and those above it) unless it is there.
 * @param folder the folder, with its "/".
 * @returns it is there now.
 */
export async function ensureFolder(folder: string): Promise<boolean> {
  try {
    const before: any = await FileSystem.getInfoAsync(folder);
    if (before && before.exists) {
      return true;
    }
  } catch {
    // asked again below
  }
  try {
    await FileSystem.makeDirectoryAsync(folder.replace(/\/$/, ''), {intermediates: true});
  } catch (e) {
    // zip 36: it threw "directory creation failed, message: Success" - the folder decides
    log(`files: makeDirectoryAsync(${folder}) - ${errorText(e)}`);
  }
  try {
    const after: any = await FileSystem.getInfoAsync(folder);
    return !!(after && after.exists);
  } catch {
    return false;
  }
}

/**
 * The free space on the stick.
 * @returns bytes free, or -1 when not known (then nothing is written).
 */
export async function freeBytes(): Promise<number> {
  try {
    const free = Number(await FileSystem.getFreeDiskStorageAsync());
    return Number.isFinite(free) ? free : -1;
  } catch {
    return -1;
  }
}

/**
 * Room for a file of this size with KEEP_FREE left after it.
 * @param bytes the file's size.
 * @returns there is.
 */
export async function roomFor(bytes: number): Promise<boolean> {
  const free = await freeBytes();
  if (free < 0 || free - bytes < KEEP_FREE) {
    log(`files: no room for ${bytes} bytes (${free} free, ${KEEP_FREE} always kept free)`);
    return false;
  }
  return true;
}

/**
 * Downloads an address to a file natively (the bytes never pass through
 * JavaScript); a file of the wrong size is deleted.
 * @param url the address.
 * @param headers request headers (a Range for part of a web book).
 * @param path the file.
 * @param expected the size it must have.
 * @returns it is there with that size.
 */
export async function downloadTo(
  url: string,
  headers: Record<string, string>,
  path: string,
  expected: number,
): Promise<boolean> {
  if (!(await roomFor(expected))) {
    return false;
  }
  try {
    const answer: any = await FileSystem.downloadAsync(url, path, {headers});
    const status = answer ? Number(answer.status) : 0;
    const size = await fileSize(path);
    if (status >= 200 && status < 300 && size === expected) {
      return true;
    }
    log(`files: download gave HTTP ${status}, ${size} bytes (expected ${expected})`);
  } catch (e) {
    log('files: download - ' + errorText(e));
  }
  await removeFile(path);
  return false;
}

/**
 * Deletes a file (no error when it is not there).
 * @param path the file.
 */
export async function removeFile(path: string): Promise<void> {
  try {
    await FileSystem.deleteAsync(path, {idempotent: true});
  } catch {
    // not there, or not a file
  }
}

/**
 * Empties a folder of its files (Vega deletes no folders).
 * @param folder the folder, with its "/".
 */
export async function emptyFolder(folder: string): Promise<void> {
  try {
    const names: string[] = await (FileSystem as any).readDirectoryAsync(folder);
    for (const name of names) {
      await removeFile(folder + name);
    }
  } catch {
    // not there
  }
}
