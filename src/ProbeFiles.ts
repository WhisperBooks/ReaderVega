// ReaderVega - epubunum's reader for Vega Fire TV.

import * as FileSystem from '@amazon-devices/expo-file-system';
import {errorText, log} from './Log';

/**
 * ZIP 36'S PROBE - files on the stick (Amazon's @amazon-devices/expo-file-system,
 * upstream 15.8.0): what a cover cache with no base64 needs. Logged with
 * "probe:", once a run: the folders, the free space, a cover downloaded
 * natively to a file (BookManager's /slice; Public's book with a Range
 * header), and the file shown by an Image (both address forms). To go
 * once answered.
 */

/** A picture the probe shows in the library's header. */
export interface ProbeThumb {
  /** What it tests ("file:// (slice)"). */
  label: string;
  /** The Image's uri. */
  uri: string;
}

/** The probe's folder under the cache folder (emptied at each run's start). */
const PROBE_FOLDER = 'probe/';

/**
 * The cache folder with its "/" ('' = none).
 * @returns the folder.
 */
function cacheFolder(): string {
  const c = FileSystem.cacheDirectory || '';
  return c && !c.endsWith('/') ? c + '/' : c;
}

/**
 * The run's start: the folders and the free space logged; the probe's
 * folder emptied and made again.
 */
export async function probeStart(): Promise<void> {
  try {
    log(`probe: cacheDirectory "${FileSystem.cacheDirectory}", documentDirectory "${FileSystem.documentDirectory}"`);
    const free = await FileSystem.getFreeDiskStorageAsync();
    const total = await FileSystem.getTotalDiskCapacityAsync();
    log(`probe: free ${free} bytes (${(free / 1073741824).toFixed(2)} GiB), total ${total} (Amazon: always 0)`);
    const folder = cacheFolder() + PROBE_FOLDER;
    await FileSystem.deleteAsync(folder, {idempotent: true});
    log(`probe: ${folder} after deleteAsync - ${JSON.stringify(await FileSystem.getInfoAsync(folder))}`);
    // zip 36: makeDirectoryAsync("/cache/probe/") failed "message: Success" - tried
    // without the "/" now, the answer logged either way
    const bare = folder.replace(/\/$/, '');
    try {
      await FileSystem.makeDirectoryAsync(bare, {intermediates: true});
      log(`probe: makeDirectoryAsync("${bare}") done`);
    } catch (e) {
      log(`probe: makeDirectoryAsync("${bare}") - ${errorText(e)}`);
    }
    log(`probe: ${folder} now - ${JSON.stringify(await FileSystem.getInfoAsync(folder))}`);
  } catch (e) {
    log('probe: the start - ' + errorText(e));
  }
}

/**
 * Downloads an address natively to a file in the probe's folder; logs the
 * answer, the file's size against the size expected, the time.
 * @param label what it tests ("slice", "range").
 * @param url the address.
 * @param headers request headers.
 * @param expected the bytes expected.
 * @param type the picture's media type (its file's extension).
 * @returns the file's path, or '' when it failed.
 */
export async function probeDownload(
  label: string,
  url: string,
  headers: Record<string, string>,
  expected: number,
  type: string,
): Promise<string> {
  const path = cacheFolder() + PROBE_FOLDER + label + (type.includes('png') ? '.png' : '.jpg');
  const started = Date.now();
  try {
    const answer: any = await FileSystem.downloadAsync(url, path, {headers});
    const h = answer && answer.headers ? answer.headers : {};
    const range = h['Content-Range'] || h['content-range'] || '';
    // zip 36: getInfoAsync gave no size - asked for it now ({size: true}), the whole answer logged
    const info: any = await (FileSystem.getInfoAsync as any)(path, {size: true});
    const size = info && typeof info.size === 'number' ? info.size : -1;
    log(
      `probe: ${label} downloaded in ${Date.now() - started} ms - HTTP ${answer ? answer.status : '?'}` +
        `${range ? ', ' + range : ''}; uri "${answer ? answer.uri : ''}"; getInfoAsync ${JSON.stringify(info)}` +
        (size < 0 ? ' - SIZE NOT KNOWN' : size === expected ? ` - ${size} bytes, RIGHT` : ` - ${size} bytes, expected ${expected}: WRONG`),
    );
    // shown whatever the size said (zip 36 dropped both files on a missing size)
    return answer && answer.status >= 200 && answer.status < 300 ? path : '';
  } catch (e) {
    log(`probe: ${label} not downloaded (${Date.now() - started} ms) - ${errorText(e)}`);
    return '';
  }
}

/**
 * The two forms of a file's address an Image may take.
 * @param label what was downloaded.
 * @param path the file's path (no scheme).
 * @returns the pictures to show.
 */
export function probeThumbs(label: string, path: string): ProbeThumb[] {
  const bare = path.replace(/^file:\/\//, '');
  return [
    {label: `file:// (${label})`, uri: 'file://' + bare},
    {label: `path (${label})`, uri: bare},
  ];
}
