// ReaderVega - epubunum's reader for Vega Fire TV.

/** A listener told of every new line. */
export type LogListener = (lines: string[]) => void;

/** Lines kept for the screen. */
const KEEP = 200;

/** The lines, the newest last. */
const lines: string[] = [];
/** Who is told of new lines. */
const listeners = new Set<LogListener>();
/** When the log started (ms), for the times on each line. */
const started = Date.now();

/**
 * Adds a line: on the screen's log and to console.log with the prefix
 * "epubunum:" (what the Mac's log reader is to be filtered by).
 * @param text the line.
 */
export function log(text: string): void {
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const line = `${seconds} ${text}`;
  lines.push(line);
  if (lines.length > KEEP) {
    lines.splice(0, lines.length - KEEP);
  }
  console.log('epubunum: ' + line);
  const copy = lines.slice();
  listeners.forEach((listener) => listener(copy));
}

/**
 * Listens for new lines; returns the call that stops listening.
 * @param listener told of the lines after every new one.
 * @returns a function that removes the listener.
 */
export function onLog(listener: LogListener): () => void {
  listeners.add(listener);
  listener(lines.slice());
  return () => {
    listeners.delete(listener);
  };
}

/**
 * An error's text for the log.
 * @param error what was thrown.
 * @returns its message, or its text.
 */
export function errorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  // a native module's error object (zip 36: "[object Object]"): its message and code, or all of it
  if (error && typeof error === 'object') {
    const e = error as {message?: unknown; code?: unknown};
    if (e.message) {
      return String(e.message) + (e.code ? ` (${String(e.code)})` : '');
    }
    try {
      return JSON.stringify(error);
    } catch {
      return Object.prototype.toString.call(error);
    }
  }
  return String(error);
}
