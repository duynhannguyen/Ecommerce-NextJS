const ACCENTED =
  "Agrave Aacute Acirc Atilde Auml Egrave Eacute Ecirc Euml Igrave Iacute Icirc Ograve Oacute Ocirc Otilde Ouml Ugrave Uacute Ucirc Uuml Yacute".split(
    " ",
  );

const NAMED = new Map<string, string>([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
  ["copy", "©"],
  ["reg", "®"],
  ["trade", "™"],
  ["hellip", "…"],
  ["mdash", "—"],
  ["ndash", "–"],
  ["lsquo", "‘"],
  ["rsquo", "’"],
  ["ldquo", "“"],
  ["rdquo", "”"],
  ["laquo", "«"],
  ["raquo", "»"],
  ["bull", "•"],
  ["middot", "·"],
  ["deg", "°"],
  ["times", "×"],
  ["divide", "÷"],
  ["plusmn", "±"],
  ["frac12", "½"],
  ...ACCENTED.flatMap((name): [string, string][] => {
    // "Agrave" is "A" with the grave accent.
    const mark = { grave: "\u0300", acute: "\u0301", circ: "\u0302" }[
      name.slice(1)
    ];
    const letter = (
      name[0] + (mark ?? (name.slice(1) === "tilde" ? "\u0303" : "\u0308"))
    ).normalize("NFC");
    return [
      [name, letter],
      [name[0].toLowerCase() + name.slice(1), letter.toLowerCase()],
    ];
  }),
]);

function decodeEntity(entity: string, body: string): string {
  if (body[0] !== "#") return NAMED.get(body) ?? entity;
  const hex = body[1] === "x" || body[1] === "X";
  const code = parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
  const isCharacter = code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
  return isCharacter ? String.fromCodePoint(code) : entity;
}

// Content that is not text. An element that never closes runs to the end.
const HIDDEN = /<!--[\s\S]*?(?:-->|$)|<(script|style)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
// Quoted attribute values can contain ">".
const TAG = /<\/?([a-z][a-z0-9-]*)(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const BLOCK = new Set(
  "address article aside blockquote br caption dd div dl dt figcaption figure footer h1 h2 h3 h4 h5 h6 header hr img li main nav ol p pre section table tbody td tfoot th thead tr ul".split(
    " ",
  ),
);

/** The text of admin HTML on one line, for meta tags and JSON-LD. */
export function htmlToText(html: string): string {
  return (
    html
      .replace(HIDDEN, " ")
      .replace(TAG, (_tag, name: string) =>
        BLOCK.has(name.toLowerCase()) ? " " : "",
      )
      // After the tags: "&lt;b&gt;" is text, not a tag.
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, decodeEntity)
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** At most `max` characters, cut between words. */
export function excerpt(text: string, max = 155): string {
  if (text.length <= max) return text;
  // One character stays free for "…".
  const space = text.lastIndexOf(" ", max - 1);
  const cut =
    space > 0
      ? text.slice(0, space)
      : // Do not split a surrogate pair.
        text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, "");
  return `${cut.replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** A page has one h1, its title. The editor can make one in a description. */
export function demoteH1(html: string): string {
  return html.replace(/<(\/?)h1(?=[\s/>])/gi, "<$1h2");
}
