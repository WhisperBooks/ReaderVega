// ReaderVega - epubunum's reader for Vega Fire TV.

/** An HTTP answer. */
export interface HttpAnswer {
  /** The status (0 = no answer). */
  status: number;
  /** The body as text ('' when bytes were asked for). */
  text: string;
  /** The body as bytes (empty when text was asked for). */
  bytes: Uint8Array;
  /** A response header's value ('' when absent). */
  header: (name: string) => string;
  /** How long the call took, ms. */
  ms: number;
}

/** What a call asks for. */
export interface HttpCall {
  /** GET or POST. */
  method: 'GET' | 'POST';
  /** The address. */
  url: string;
  /** Request headers. */
  headers?: Record<string, string>;
  /** The body as bytes (an ArrayBuffer) instead of text. */
  binary?: boolean;
  /** Gives up after this many ms (default 10000). */
  timeoutMs?: number;
}

/**
 * One HTTP call by XMLHttpRequest (React Native's own; fetch's body as
 * bytes is not documented on Vega). Never throws for a status: a refused
 * or timed-out call rejects with the reason.
 * @param call what to ask.
 * @returns the answer.
 */
export function http(call: HttpCall): Promise<HttpAnswer> {
  return new Promise<HttpAnswer>((resolve, reject) => {
    const started = Date.now();
    const xhr = new XMLHttpRequest();
    xhr.open(call.method, call.url);
    xhr.timeout = call.timeoutMs ?? 10000;
    if (call.binary) {
      xhr.responseType = 'arraybuffer';
    }
    const headers = call.headers ?? {};
    Object.keys(headers).forEach((name) => xhr.setRequestHeader(name, headers[name]));
    xhr.onload = () => {
      let text = '';
      let bytes = new Uint8Array(0);
      if (call.binary) {
        const body = xhr.response as ArrayBuffer | null;
        if (body) {
          bytes = new Uint8Array(body);
        }
      } else {
        text = xhr.responseText ?? '';
      }
      resolve({
        status: xhr.status,
        text,
        bytes,
        header: (name: string) => xhr.getResponseHeader(name) ?? '',
        ms: Date.now() - started,
      });
    };
    xhr.onerror = () => reject(new Error(`no answer from ${call.url}`));
    xhr.ontimeout = () => reject(new Error(`no answer in ${xhr.timeout} ms from ${call.url}`));
    xhr.send();
  });
}

/**
 * A value made safe for a query (as the other readers' encode:
 * letters, digits and -._~ kept).
 * @param text the value.
 * @returns it URL-encoded.
 */
export function encode(text: string): string {
  return encodeURIComponent(text).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
