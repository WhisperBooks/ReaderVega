// ReaderVega - epubunum's reader for Vega Fire TV.

/**
 * A small XML reader (no library on Vega's list): elements, attributes and
 * text handed on in order, as Foundation's XMLParser does for ReaderTVOS.
 * Comments, processing instructions and the DOCTYPE are passed over; CDATA
 * is text. Lenient: a book's slip (an unknown entity, a stray "&") is kept
 * as written rather than stopping the read.
 */

import {Slicer} from './Slice';

/** Told what the reader finds. */
export interface XmlHandler {
  /**
   * An element starts (a self-closing one is followed by its end at once).
   * @param name its name as written ("dc:title").
   * @param attrs its attributes, by name as written.
   */
  start?(name: string, attrs: Record<string, string>): void;
  /**
   * An element ends.
   * @param name its name as written.
   */
  end?(name: string): void;
  /**
   * Text (entities already replaced).
   * @param text the text.
   */
  text?(text: string): void;
}

/** The named entities: XML's own and those HTML books use. */
const ENTITIES: Record<string, number> = {
  amp: 38, lt: 60, gt: 62, quot: 34, apos: 39,
  nbsp: 160, ensp: 8194, emsp: 8195, thinsp: 8201, mdash: 8212, ndash: 8211, lsquo: 8216, rsquo: 8217,
  ldquo: 8220, rdquo: 8221, sbquo: 8218, bdquo: 8222, hellip: 8230, copy: 169, reg: 174, trade: 8482,
  deg: 176, middot: 183, laquo: 171, raquo: 187, eacute: 233, Eacute: 201, egrave: 232, agrave: 224,
  aacute: 225, iacute: 237, oacute: 243, uacute: 250, ntilde: 241, ccedil: 231, ouml: 246, uuml: 252,
  auml: 228, Ouml: 214, Uuml: 220, Auml: 196, szlig: 223, times: 215, bull: 8226, dagger: 8224,
  Dagger: 8225, sect: 167, para: 182, shy: 173, zwj: 8205, zwnj: 8204, pound: 163, euro: 8364,
  frac12: 189, frac14: 188, frac34: 190, iexcl: 161, iquest: 191, prime: 8242, Prime: 8243,
  acirc: 226, ecirc: 234, icirc: 238, ocirc: 244, ucirc: 251, euml: 235, iuml: 239, oslash: 248,
  aring: 229, aelig: 230, AElig: 198, oelig: 339, OElig: 338,
};

/**
 * Text with its entities replaced (an unknown one kept as written).
 * @param s the text as written.
 * @returns the text.
 */
export function decodeEntities(s: string): string {
  if (s.indexOf('&') < 0) {
    return s;
  }
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (whole, name: string) => {
    let code: number | undefined;
    if (name[0] === '#') {
      code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    } else {
      code = ENTITIES[name];
    }
    if (code === undefined || !(code > 0) || code > 0x10ffff) {
      return whole;
    }
    return String.fromCodePoint(code);
  });
}

/** White space in a tag. */
function isSpace(c: number): boolean {
  return c === 32 || c === 9 || c === 10 || c === 13;
}

/**
 * Reads a document, telling the handler what it finds; with a slicer the
 * thread is given back as it goes (a chapter, a SMIL - zip 44).
 * @param xml the document's text.
 * @param handler told of elements and text.
 * @param slicer the work's clock (none: in one go - a small file).
 */
export async function readXml(xml: string, handler: XmlHandler, slicer: Slicer | null = null): Promise<void> {
  const n = xml.length;
  let at = 0;
  while (at < n) {
    if (slicer && slicer.due()) {
      await slicer.pause();
    }
    const lt = xml.indexOf('<', at);
    if (lt < 0) {
      if (handler.text) {
        handler.text(decodeEntities(xml.slice(at)));
      }
      break;
    }
    if (lt > at && handler.text) {
      handler.text(decodeEntities(xml.slice(at, lt)));
    }
    if (xml.startsWith('<!--', lt)) {
      const close = xml.indexOf('-->', lt + 4);
      at = close < 0 ? n : close + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const close = xml.indexOf(']]>', lt + 9);
      const end = close < 0 ? n : close;
      if (handler.text) {
        handler.text(xml.slice(lt + 9, end));
      }
      at = close < 0 ? n : close + 3;
      continue;
    }
    if (xml[lt + 1] === '?') {
      const close = xml.indexOf('?>', lt + 2);
      at = close < 0 ? n : close + 2;
      continue;
    }
    if (xml[lt + 1] === '!') {
      // a DOCTYPE: to its ">" (an internal subset's "[...]" passed over)
      let i = lt + 2;
      let depth = 0;
      while (i < n) {
        const c = xml[i];
        if (c === '[') {
          depth++;
        } else if (c === ']') {
          depth--;
        } else if (c === '>' && depth <= 0) {
          break;
        }
        i++;
      }
      at = i + 1;
      continue;
    }
    if (xml[lt + 1] === '/') {
      const close = xml.indexOf('>', lt + 2);
      const name = xml.slice(lt + 2, close < 0 ? n : close).trim();
      if (handler.end) {
        handler.end(name);
      }
      at = close < 0 ? n : close + 1;
      continue;
    }
    // a start tag: its name, its attributes (quoted values may hold ">")
    let i = lt + 1;
    while (i < n && !isSpace(xml.charCodeAt(i)) && xml[i] !== '>' && xml[i] !== '/') {
      i++;
    }
    const name = xml.slice(lt + 1, i);
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    while (i < n) {
      while (i < n && isSpace(xml.charCodeAt(i))) {
        i++;
      }
      if (i >= n) {
        break;
      }
      if (xml[i] === '>') {
        i++;
        break;
      }
      if (xml[i] === '/') {
        selfClosing = true;
        i++;
        continue;
      }
      const nameStart = i;
      while (i < n && !isSpace(xml.charCodeAt(i)) && xml[i] !== '=' && xml[i] !== '>' && xml[i] !== '/') {
        i++;
      }
      const attr = xml.slice(nameStart, i);
      while (i < n && isSpace(xml.charCodeAt(i))) {
        i++;
      }
      let value = '';
      if (xml[i] === '=') {
        i++;
        while (i < n && isSpace(xml.charCodeAt(i))) {
          i++;
        }
        const q = xml[i];
        if (q === '"' || q === "'") {
          const close = xml.indexOf(q, i + 1);
          value = xml.slice(i + 1, close < 0 ? n : close);
          i = close < 0 ? n : close + 1;
        } else {
          const start = i;
          while (i < n && !isSpace(xml.charCodeAt(i)) && xml[i] !== '>') {
            i++;
          }
          value = xml.slice(start, i);
        }
      }
      if (attr) {
        attrs[attr] = decodeEntities(value);
      }
    }
    if (name) {
      if (handler.start) {
        handler.start(name, attrs);
      }
      if (selfClosing && handler.end) {
        handler.end(name);
      }
    }
    at = i;
  }
}

/**
 * The local name of an element, lower case ("title" of "dc:title").
 * @param name as written.
 * @returns the local name.
 */
export function localName(name: string): string {
  const colon = name.lastIndexOf(':');
  return (colon < 0 ? name : name.slice(colon + 1)).toLowerCase();
}
