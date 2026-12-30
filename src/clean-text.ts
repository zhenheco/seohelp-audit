import { stripVTControlCharacters } from "node:util";

// C0, DEL, C1, and the marks that reorder text on screen.
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/** Makes text from a web page safe to print, on one line and not too long. */
export function cleanText(value: string, maxLength = 300): string {
  // A page can hold megabytes in one attribute; the rest is cut below anyway.
  const text = stripVTControlCharacters(value.slice(0, maxLength * 10))
    .replace(/[\t\n\r\u2028\u2029]+/g, " ")
    .replace(INVISIBLE, "")
    .trim();
  const characters = Array.from(text);
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength).join("")}...`
    : text;
}
