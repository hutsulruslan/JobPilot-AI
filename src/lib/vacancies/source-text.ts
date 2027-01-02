// Text from strangers, made readable without hiding anything that Claude may have read.

const tag = (names: string) => `</?(?:${names})[ \\t\\r\\n]*/?>`;

// Tags that a reader does not miss. Crossed-out text is not among them: without its tag it would mean the opposite.
const blocks = new RegExp(
  `((?:${tag("p|div|section|article|h[1-6]|ul|ol|li|dl|dt|dd|br|hr|blockquote|pre|table|thead|tbody|tr|td|th")}[ \\t\\r\\n]*)+)`,
  "i",
);
const inlineOrEntity = new RegExp(
  `${tag("b|strong|i|em|u|span|small|code|sub|sup|mark|font")}|&(#\\d{1,7}|#x[\\da-f]{1,6}|[a-z][a-z\\d]{1,9});`,
  "gi",
);

// The names of the characters 160 to 255 in their order, then the others that texts use.
const latin =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";
const entities = new Map([
  ...latin.split(" ").map((name, index) => [name, String.fromCharCode(160 + index)] as const),
  ...Object.entries({
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "–", mdash: "—", hellip: "…", bull: "•",
    lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", euro: "€", trade: "™", rarr: "→",
  }),
]);

function decode(entity: string) {
  const name = entity.slice(1, -1);
  if (!name.startsWith("#")) return entities.get(name);
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : undefined;
}

/** Entities that are unknown, or stand for something invisible, stay as they are written. */
const inline = (text: string) =>
  text.replace(inlineOrEntity, (found) => {
    if (found.startsWith("<")) return "";
    const character = decode(found);
    return character === undefined || countInvisible(character) > 0 ? found : character;
  });

/** How lines are separated where a group of block tags stood. */
function separator(tags: string) {
  if (/<li/i.test(tags)) return "\n• ";
  return /<\/?(p|div|section|article|h[1-6]|ul|ol|dl|blockquote|pre|table)\b/i.test(tags) || /<br[^>]*>\s*<br/i.test(tags) ? "\n\n" : "\n";
}

/**
 * Plain text without the formatting tags that have no attributes. Comments, other tags and tags with
 * attributes stay, because they can carry words that Claude reads. The result is text, never HTML.
 */
export function readableText(source: string) {
  const parts = source.split(blocks);
  if (parts.length === 1) return inline(source);
  const text = parts.map((part, index) => (index % 2 ? separator(part) : inline(part.trimEnd()))).join("");
  // Sources also make gaps with empty paragraphs. One empty line is enough.
  return text.replace(/\n(?:[^\S\n]*\n)+/g, "\n\n").trim();
}

// Everything that a browser shows as nothing: direction controls, zero-width and tag characters, variation
// selectors, fillers and control characters.
const invisible = /[\p{Default_Ignorable_Code_Point}\uFFF9-\uFFFB]|[^\P{Cc}\t\n\r]/gu;

const joining =
  "\\p{sc=Arabic}\\p{sc=Syriac}\\p{sc=Mongolian}\\p{sc=Devanagari}\\p{sc=Bengali}\\p{sc=Gurmukhi}\\p{sc=Gujarati}\\p{sc=Oriya}\\p{sc=Tamil}\\p{sc=Telugu}\\p{sc=Kannada}\\p{sc=Malayalam}\\p{sc=Sinhala}\\p{sc=Khmer}\\p{sc=Myanmar}";

// Where ordinary text needs them. Each place allows one, so that a row of them is still noticed.
const ordinary = new RegExp(
  [
    // The flags of England, Scotland and Wales are written with tag characters.
    ...["gbeng", "gbsct", "gbwls"].map((region) => `\u{1F3F4}${[...region].map((letter) => String.fromCodePoint(0xe0000 + letter.charCodeAt(0))).join("")}\u{E007F}`),
    "(?<=\\p{Emoji})[\\uFE0E\\uFE0F]",
    "(?<=\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]?)\\u200D(?=\\p{Extended_Pictographic})",
    `(?<=[${joining}]\\p{M}?)[\\u200C\\u200D]`,
    // Scripts without spaces mark the end of a word with it.
    "(?<=[\\p{sc=Thai}\\p{sc=Lao}\\p{sc=Khmer}\\p{sc=Myanmar}])\\u200B",
    "(?<=\\p{L})\\u00AD(?=\\p{L})",
    "(?<=\\p{sc=Han})[\\uFE00-\\uFE02\\u{E0100}-\\u{E01EF}]",
    "(?<=\\p{sc=Mongolian})[\\u180B-\\u180F]",
  ].join("|"),
  "gu",
);

const rightToLeft = /[\p{sc=Arabic}\p{sc=Hebrew}\p{sc=Syriac}\p{sc=Thaana}]/u;
/** Texts that mix directions put one mark beside a name or a number. */
const singleMark = /(?<![\u200E\u200F\u061C])[\u200E\u200F\u061C](?![\u200E\u200F\u061C])/g;

/** How many characters a reader cannot see and ordinary text does not need. */
export function countInvisible(text: string) {
  const suspicious = (rightToLeft.test(text) ? text.replace(singleMark, "") : text).replace(ordinary, "");
  return suspicious.match(invisible)?.length ?? 0;
}
