/**
 * Makes an uploaded SVG safe to keep: a picture only, nothing that runs or loads anything.
 *
 * The file is read tag by tag and written again from scratch with only what is on the lists below, so whatever we don't
 * know (scripts, event handlers, animations, links, foreign content) never gets into the saved file. Don't go back to
 * removing bad parts with search-and-replace: a clever file always finds a way around that.
 */

const SHAPES = "svg g defs symbol use title desc switch path rect circle ellipse line polyline polygon text tspan textPath image marker style";
const PAINT = "linearGradient radialGradient stop pattern clipPath mask filter";
const FILTERS =
  "feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence";
const TAGS = new Set(`${SHAPES} ${PAINT} ${FILTERS}`.split(" "));
/** links: the tag goes, the drawing inside it stays */
const UNWRAP = new Set(["a"]);
const TEXT_TAGS = new Set(["text", "tspan", "textPath", "title", "desc"]);
const MAX_DEPTH = 256;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
/** characters XML doesn't allow (a file with them would not open) */
// eslint-disable-next-line no-control-regex
const BAD_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

const point = (n: number) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "");
function decode(s: string) {
  if (s.includes("&")) {
    s = s.replace(/&(?:#x([0-9a-f]{1,8})|#(\d{1,8})|([a-z][\w.-]{0,60}));/gi, (_, hex, dec, name) =>
      hex ? point(parseInt(hex, 16)) : dec ? point(parseInt(dec, 10)) : Object.hasOwn(NAMED, name) ? NAMED[name] : "",
    );
  }
  return s.replace(BAD_CHARS, "");
}
const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;").replace(/\n/g, "&#10;").replace(/\t/g, "&#9;").replace(/\r/g, "");

const EMBEDDED_IMAGE = /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i;
const LOCAL_ID = /^#[^\s"'()<>\\]+$/;

/** CSS without anything that loads from elsewhere. */
export function cleanCss(css: string): string {
  // hidden spellings first (\75rl → url), so what is checked is what the browser would read
  let s = css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, " ");
  if (s.includes("\\")) s = s.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => point(parseInt(h, 16))).replace(/\\/g, "").replace(BAD_CHARS, "").replace(/\/\*[\s\S]*?(?:\*\/|$)/g, " ");
  s = s.replace(/@(import|charset|namespace)\b[^;]*(;|$)/gi, "");
  if (/@(import|namespace)|image-set|\bsrc\s*\(|expression\s*\(|javascript:|-moz-binding|behavior\s*:/i.test(s)) return "";
  // only url(#something in this file) and embedded pictures or fonts
  const parts = s.split(/url\s*\(/i);
  for (const p of parts.slice(1)) if (!/^\s*["']?\s*(#|data:(image\/(png|jpe?g|gif|webp)|font\/|application\/(x-)?font))/i.test(p)) return "";
  return s;
}

function cleanAttr(tag: string, name: string, raw: string): string | null {
  if (!/^[A-Za-z_][\w.-]*$/.test(name)) return name === "xml:space" && /^(preserve|default)$/.test(raw) ? raw : name === "xlink:href" ? cleanHref(tag, raw) : null;
  const low = name.toLowerCase();
  if (low.startsWith("on") || low === "xmlns" || low === "base" || low === "src" || low === "target" || low === "ping") return null;
  if (low === "href") return name === "href" ? cleanHref(tag, raw) : null;
  if (low === "style" || /url|\\|image-set|javascript/i.test(raw)) {
    const css = cleanCss(raw);
    return css.trim() ? css : null;
  }
  return raw;
}

function cleanHref(tag: string, raw: string): string | null {
  const v = raw.replace(/[\s\u0000-\u0020]+/g, "");
  if (tag === "image") return EMBEDDED_IMAGE.test(v) ? v : null;
  return LOCAL_ID.test(v) ? v : null;
}

const isSpace = (c: number) => c === 32 || c === 9 || c === 10 || c === 13;

/** Gives the safe SVG, or null when the file isn't a well-formed SVG drawing. */
export function cleanSvg(source: string): string | null {
  const s = source.replace(/^\ufeff/, "");
  const out: string[] = [];
  /** open tags; `out` false = its tag was left out but its contents are kept */
  const stack: { name: string; out: boolean }[] = [];
  let skip = 0; // inside something we don't keep: how many of its tags are open
  let css: string[] | null = null; // the text of the <style> we are in
  let i = 0;
  let started = false;

  const addText = (text: string) => {
    if (skip) return;
    if (css) return void css.push(text);
    if (stack.length && TEXT_TAGS.has(stack[stack.length - 1].name)) out.push(escapeText(text));
    else if (stack.some((t) => TEXT_TAGS.has(t.name))) out.push(escapeText(text));
  };

  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) break;
    if (lt > i) addText(decode(s.slice(i, lt)));

    if (s.startsWith("<!--", lt)) {
      const end = s.indexOf("-->", lt + 4);
      if (end < 0) return null;
      i = end + 3;
      continue;
    }
    if (s.startsWith("<![CDATA[", lt)) {
      const end = s.indexOf("]]>", lt + 9);
      if (end < 0) return null;
      addText(s.slice(lt + 9, end).replace(BAD_CHARS, ""));
      i = end + 3;
      continue;
    }
    if (s[lt + 1] === "?") {
      const end = s.indexOf("?>", lt + 2);
      if (end < 0) return null;
      i = end + 2;
      continue;
    }
    if (s[lt + 1] === "!") {
      // <!DOCTYPE …>, maybe with its own list of entities in [ ]
      if (started) return null;
      const gt = s.indexOf(">", lt), open = s.indexOf("[", lt);
      let end = gt;
      if (open >= 0 && open < gt) {
        const close = s.indexOf("]", open);
        end = close < 0 ? -1 : s.indexOf(">", close);
      }
      if (end < 0) return null;
      i = end + 1;
      continue;
    }

    // ---- a tag: read its name and its attributes one by one ----
    let p = lt + 1;
    const closing = s[p] === "/";
    if (closing) p++;
    const nameStart = p;
    while (p < s.length && !isSpace(s.charCodeAt(p)) && s[p] !== ">" && s[p] !== "/" && s[p] !== "<") p++;
    const name = s.slice(nameStart, p).replace(/^svg:/, "");
    if (!name || s[p] === "<") return null;

    if (closing) {
      while (isSpace(s.charCodeAt(p))) p++;
      if (s[p] !== ">") return null;
      i = p + 1;
      if (skip) {
        skip--;
        continue;
      }
      const top = stack.pop();
      if (!top || top.name !== name) return null; // not well-formed
      if (name === "style" && css) {
        out.push(escapeText(cleanCss(css.join(""))));
        css = null;
      }
      if (top.out) out.push(`</${name}>`);
      if (!stack.length) break; // the drawing is complete; anything after it is ignored
      continue;
    }

    const attrs: [string, string][] = [];
    let selfClosing = false;
    for (;;) {
      while (isSpace(s.charCodeAt(p))) p++;
      if (p >= s.length) return null;
      if (s[p] === ">") {
        p++;
        break;
      }
      if (s[p] === "/" && s[p + 1] === ">") {
        selfClosing = true;
        p += 2;
        break;
      }
      const a = p;
      while (p < s.length && !isSpace(s.charCodeAt(p)) && !"=>/<\"'".includes(s[p])) p++;
      if (p === a) return null;
      const attr = s.slice(a, p);
      while (isSpace(s.charCodeAt(p))) p++;
      if (s[p] !== "=") return null;
      p++;
      while (isSpace(s.charCodeAt(p))) p++;
      const quote = s[p];
      if (quote !== '"' && quote !== "'") return null;
      const end = s.indexOf(quote, p + 1);
      if (end < 0) return null;
      if (!skip) attrs.push([attr, s.slice(p + 1, end)]);
      p = end + 1;
    }
    i = p;

    if (skip) {
      if (!selfClosing) skip++;
      continue;
    }
    if (!started) {
      if (name !== "svg") return null;
      started = true;
    }
    const keep = TAGS.has(name) && !css;
    if (!keep && !UNWRAP.has(name)) {
      if (!selfClosing) skip = 1;
      continue;
    }
    if (stack.length >= MAX_DEPTH) return null;
    if (keep) {
      const seen = new Set<string>();
      let tag = `<${name}`;
      if (!stack.length) tag += ' xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"';
      for (const [k, raw] of attrs) {
        if (seen.has(k)) continue;
        const v = cleanAttr(name, k, decode(raw));
        if (v === null) continue;
        seen.add(k);
        tag += ` ${k}="${escapeAttr(v)}"`;
      }
      out.push(tag, selfClosing ? "/>" : ">");
    }
    if (selfClosing) {
      if (!stack.length) break;
      continue;
    }
    stack.push({ name, out: keep });
    if (name === "style") css = [];
  }
  return started && !stack.length && !skip ? out.join("") : null;
}
