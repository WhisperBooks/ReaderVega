// ReaderVega - epubunum's reader for Vega Fire TV.

import {AsyncStorage} from '@amazon-devices/react-native-kepler';
import {encode, http, HttpAnswer} from './Http';

/** BookManager's first HTTP port (LINK_HTTP_PORT); it takes the first free of ten. */
export const LINK_HTTP_PORT = 47821;
/** The reader's name as BookManager shows it (X-Link-Client). */
export const READER_NAME = 'Fire TV (Vega)';

/** What GET /info answered. */
export interface LinkInfo {
  /** The protocol's version ("link"). */
  link: number;
  /** The program ("BookManager"). */
  app: string;
  /** Its name (the computer's). */
  name: string;
  /** Its id. */
  id: string;
  /** The token sent is good. */
  paired: boolean;
}

/** One book of /books. */
export interface LinkBook {
  /** Its path on BookManager's computer (only ever sent back). */
  path: string;
  /** Its file name. */
  name: string;
  /** Its size, bytes. */
  size: number;
}

/** Storage keys. */
const KEY_READER_ID = 'readerId';
/** Storage key of the tokens, a JSON object: BookManager's name -> token. */
const KEY_TOKENS = 'linkTokens';

/**
 * This reader's id: made once (32 hex digits) and kept.
 * @returns the id.
 */
export async function readerId(): Promise<string> {
  let id = await AsyncStorage.getItem(KEY_READER_ID);
  if (!id) {
    id = '';
    for (let i = 0; i < 32; i++) {
      id += Math.floor(Math.random() * 16).toString(16);
    }
    await AsyncStorage.setItem(KEY_READER_ID, id);
  }
  return id;
}

/**
 * The token kept for a BookManager, by its name ('' = none).
 * @param name BookManager's name (from /info).
 * @returns the token.
 */
export async function tokenFor(name: string): Promise<string> {
  const text = await AsyncStorage.getItem(KEY_TOKENS);
  const tokens = text ? (JSON.parse(text) as Record<string, string>) : {};
  return tokens[name] ?? '';
}

/**
 * Keeps the token for a BookManager's name.
 * @param name BookManager's name.
 * @param token the token.
 */
export async function keepToken(name: string, token: string): Promise<void> {
  const text = await AsyncStorage.getItem(KEY_TOKENS);
  const tokens = text ? (JSON.parse(text) as Record<string, string>) : {};
  tokens[name] = token;
  await AsyncStorage.setItem(KEY_TOKENS, JSON.stringify(tokens));
}

/**
 * The headers every call sends.
 * @param token the token ('' for /info and the pairing calls).
 * @returns the headers.
 */
function headers(token: string): Record<string, string> {
  const h: Record<string, string> = {'X-Link-Client': encode(READER_NAME)};
  if (token) {
    h['X-Link-Token'] = token;
  }
  return h;
}

/**
 * Throws the answer's "error" (or its status) when it is not 200.
 * @param answer the answer.
 * @returns its JSON.
 */
function json(answer: HttpAnswer): any {
  let body: any = {};
  try {
    body = JSON.parse(answer.text);
  } catch {
    body = {};
  }
  if (answer.status !== 200) {
    throw new Error(body.error ? `${body.error} (${answer.status})` : `HTTP ${answer.status}`);
  }
  return body;
}

/**
 * GET /info on one port.
 * @param host BookManager's address.
 * @param port the port.
 * @param token the token to check ('' = none).
 * @returns what it said and how long it took.
 */
export async function getInfo(host: string, port: number, token: string): Promise<{info: LinkInfo; ms: number}> {
  const answer = await http({
    method: 'GET',
    url: `http://${host}:${port}/info`,
    headers: headers(token),
    timeoutMs: 3000,
  });
  return {info: json(answer) as LinkInfo, ms: answer.ms};
}

/**
 * POST /pair: BookManager shows a code (notes/Link-protocol.md 6a).
 * @param host BookManager's address.
 * @param port its port.
 * @param id this reader's id.
 * @returns BookManager's message.
 */
export async function askPair(host: string, port: number, id: string): Promise<string> {
  const answer = await http({
    method: 'POST',
    url: `http://${host}:${port}/pair?client=${encode(id)}`,
    headers: headers(''),
  });
  return String(json(answer).message ?? '');
}

/**
 * POST /pair/confirm with the code typed: the token.
 * @param host BookManager's address.
 * @param port its port.
 * @param id this reader's id.
 * @param code the 6 digits.
 * @returns the token.
 */
export async function confirmPair(host: string, port: number, id: string, code: string): Promise<string> {
  const answer = await http({
    method: 'POST',
    url: `http://${host}:${port}/pair/confirm?client=${encode(id)}&code=${encode(code)}`,
    headers: headers(''),
  });
  return String(json(answer).token ?? '');
}

/**
 * GET /books.
 * @param host BookManager's address.
 * @param port its port.
 * @param token the token.
 * @returns its books.
 */
export async function getBooks(host: string, port: number, token: string): Promise<LinkBook[]> {
  const answer = await http({method: 'GET', url: `http://${host}:${port}/books`, headers: headers(token)});
  const books = (json(answer).books ?? []) as any[];
  return books.map((b) => ({path: String(b.path), name: String(b.name), size: Number(b.size)}));
}

/**
 * Bytes of a BookManager book: GET /book with offset and length.
 * @param host BookManager's address.
 * @param port its port.
 * @param token the token.
 * @param path the book's path there.
 * @param offset the first byte.
 * @param length how many.
 * @returns the bytes.
 */
export async function readBook(
  host: string,
  port: number,
  token: string,
  path: string,
  offset: number,
  length: number,
): Promise<Uint8Array> {
  const answer = await http({
    method: 'GET',
    url: `http://${host}:${port}/book?path=${encode(path)}&offset=${offset}&length=${length}`,
    headers: headers(token),
    binary: true,
    timeoutMs: 30000,
  });
  if (answer.status !== 200) {
    throw new Error(`/book: HTTP ${answer.status}`);
  }
  return answer.bytes;
}

/**
 * The address a player streams part of a book from: /slice, the token in
 * the query (a player sets no headers).
 * @param host BookManager's address.
 * @param port its port.
 * @param token the token.
 * @param path the book's path there.
 * @param offset the part's first byte.
 * @param length its length.
 * @param type its media type.
 * @returns the address.
 */
export function sliceUrl(
  host: string,
  port: number,
  token: string,
  path: string,
  offset: number,
  length: number,
  type: string,
): string {
  return (
    `http://${host}:${port}/slice?path=${encode(path)}&offset=${offset}&length=${length}` +
    `&type=${encode(type)}&token=${encode(token)}`
  );
}
