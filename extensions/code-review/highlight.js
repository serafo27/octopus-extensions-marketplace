// A small line-by-line syntax highlighter (no dependency): enough to tell keywords, strings, comments,
// numbers, types, calls and annotations apart, in Octopus's syntax colours (--hl-*).
import { esc } from "./md.js";

const words = (s) => new Set(s.split(/\s+/).filter(Boolean));

const CLIKE_KW = words(`abstract as async await break case catch class const continue default delete do else enum export
  extends final finally for from function if implements import in instanceof interface let new of package private protected
  public return static super switch this throw throws try typeof var void while with yield true false null undefined
  val fun object companion sealed override internal lateinit when is suspend inline reified
  permits non-sealed transient volatile synchronized native assert boolean byte char short int long float double
  go defer chan map struct type func range select fallthrough nil readonly declare namespace module keyof infer satisfies
  using unsafe fixed`);
const PY_KW = words(`and as assert async await break class continue def del elif else except False finally for from global if
  import in is lambda None nonlocal not or pass raise return True try while with yield self match case`);
const SH_KW = words(`if then else elif fi for while do done case esac in function return export local readonly echo exit set unset source`);
const SQL_KW = words(`select from where and or not insert into values update set delete create table alter drop index on join left right
  inner outer full group by order having limit offset as distinct union all null is in exists between like primary key foreign
  references default constraint unique view case when then else end begin commit rollback with returning cascade if`);

const LANGS = {
  clike: { kw: CLIKE_KW, line: ["//"], block: ["/*", "*/"], quotes: `"'\``, anno: true },
  py: { kw: PY_KW, line: ["#"], block: null, quotes: `"'`, anno: true },
  sh: { kw: SH_KW, line: ["#"], block: null, quotes: `"'`, vars: true },
  yaml: { kw: words("true false null yes no on off"), line: ["#"], block: null, quotes: `"'`, keys: true },
  sql: { kw: SQL_KW, line: ["--"], block: ["/*", "*/"], quotes: `'"`, ci: true },
  json: { kw: words("true false null"), line: [], block: null, quotes: `"`, keys: true },
  xml: { markup: true },
  css: { kw: words("important"), line: [], block: ["/*", "*/"], quotes: `"'`, css: true },
};

const EXT = {
  java: "clike", kt: "clike", kts: "clike", js: "clike", mjs: "clike", cjs: "clike", jsx: "clike", ts: "clike", tsx: "clike",
  go: "clike", c: "clike", h: "clike", cpp: "clike", hpp: "clike", cs: "clike", scala: "clike", groovy: "clike", gradle: "clike",
  swift: "clike", rs: "clike", dart: "clike", php: "clike", proto: "clike",
  py: "py", rb: "py", sh: "sh", bash: "sh", zsh: "sh", env: "sh", properties: "sh", tf: "sh", toml: "sh",
  yml: "yaml", yaml: "yaml", sql: "sql", json: "json", xml: "xml", html: "xml", htm: "xml", svg: "xml", vue: "xml",
  css: "css", scss: "css", less: "css",
};

export function langFor(path) {
  const base = path.split("/").pop().toLowerCase();
  if (base === "dockerfile" || base === "makefile" || base.startsWith(".env")) return LANGS.sh;
  if (base === "jenkinsfile") return LANGS.clike;
  return LANGS[EXT[base.split(".").pop()]] || null;
}

// Tokens of one line: [{ s, e, c }] (c: "kw" | "str" | "num" | "com" | "fn" | "type" | "attr"), and the state
// the next line starts in (inside a block comment or not).
export function tokenize(line, lang, state = {}) {
  const toks = [];
  if (!lang || line.length > 1500) return { toks, state: {} };
  if (lang.markup) return { toks: markup(line), state: {} };
  let i = 0;
  const n = line.length;
  let inBlock = !!state.block;
  const push = (s, e, c) => { if (e > s) toks.push({ s, e, c }); };
  while (i < n) {
    if (inBlock) {
      const end = line.indexOf(lang.block[1], i);
      if (end < 0) { push(i, n, "com"); i = n; break; }
      push(i, end + lang.block[1].length, "com");
      i = end + lang.block[1].length;
      inBlock = false;
      continue;
    }
    const ch = line[i];
    if (lang.line.some((p) => line.startsWith(p, i)) && !(ch === "#" && lang.vars && line[i - 1] === "$")) { push(i, n, "com"); break; }
    if (lang.block && line.startsWith(lang.block[0], i)) { inBlock = true; push(i, i + lang.block[0].length, "com"); i += lang.block[0].length; continue; }
    if (lang.quotes.includes(ch)) {
      let j = i + 1;
      while (j < n && line[j] !== ch) j += line[j] === "\\" ? 2 : 1;
      j = Math.min(j + 1, n);
      let c = "str";
      if (lang.keys && /^\s*:/.test(line.slice(j))) c = "attr";
      push(i, j, c);
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch) && !/[\w$]/.test(line[i - 1] || "")) {
      const m = /^(0x[\da-f_]+|\d[\d_]*(\.\d+)?(e[+-]?\d+)?)[a-z]*/i.exec(line.slice(i));
      push(i, i + m[0].length, "num");
      i += m[0].length;
      continue;
    }
    if (ch === "@" && lang.anno && /[A-Za-z]/.test(line[i + 1] || "")) {
      const m = /^@[\w.]+/.exec(line.slice(i));
      push(i, i + m[0].length, "attr");
      i += m[0].length;
      continue;
    }
    if (ch === "$" && lang.vars) {
      const m = /^\$(\{[^}]*\}|\w+)/.exec(line.slice(i));
      if (m) { push(i, i + m[0].length, "attr"); i += m[0].length; continue; }
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][\w$-]*/.exec(line.slice(i));
      let w = m[0];
      if (!lang.css && !lang.keys) w = /^[A-Za-z_][\w$]*/.exec(w)[0];
      const rest = line.slice(i + w.length);
      let c = null;
      if (lang.keys && /^\s*:(\s|$)/.test(rest) && !line.slice(0, i).trim().replace(/^-\s*/, "")) c = "attr";
      else if (lang.css && /^\s*:/.test(rest) && !/[{]/.test(rest)) c = "attr";
      else if (lang.kw.has(lang.ci ? w.toLowerCase() : w)) c = "kw";
      else if (/^\s*\(/.test(rest)) c = "fn";
      else if (/^[A-Z][a-z0-9]/.test(w) || /^[A-Z]$/.test(w)) c = "type";
      push(i, i + w.length, c);
      i += w.length;
      continue;
    }
    i++;
  }
  return { toks: toks.filter((t) => t.c), state: { block: inBlock } };
}

function markup(line) {
  const toks = [];
  const re = /(<!--.*?(-->|$))|(<\/?[\w:.-]+)|([\w:.-]+)(?==)|("[^"]*"|'[^']*')|(\/?>)/g;
  let m;
  let inTag = false;
  while ((m = re.exec(line))) {
    if (m[1]) toks.push({ s: m.index, e: m.index + m[0].length, c: "com" });
    else if (m[3]) { toks.push({ s: m.index, e: m.index + m[0].length, c: "kw" }); inTag = true; }
    else if (m[4] && inTag) toks.push({ s: m.index, e: m.index + m[0].length, c: "attr" });
    else if (m[5] && inTag) toks.push({ s: m.index, e: m.index + m[0].length, c: "str" });
    else if (m[6]) { toks.push({ s: m.index, e: m.index + m[0].length, c: "kw" }); inTag = false; }
  }
  return toks;
}

// HTML of a line: its syntax tokens, and `changes` ([[s, e]]: the words that changed) marked as such.
export function paint(s, toks, changes) {
  if (!s) return "";
  if (s.length > 3000) return esc(s);
  const n = s.length;
  const cls = new Array(n).fill("");
  for (const t of toks) for (let k = t.s; k < Math.min(t.e, n); k++) cls[k] = t.c;
  const wd = changes?.length ? new Uint8Array(n) : null;
  if (wd) for (const [a, b] of changes) for (let k = a; k < Math.min(b, n); k++) wd[k] = 1;
  let out = "";
  let k = 0;
  while (k < n) {
    const c = cls[k], w = wd ? wd[k] : 0;
    let j = k + 1;
    while (j < n && cls[j] === c && (wd ? wd[j] : 0) === w) j++;
    const text = esc(s.slice(k, j));
    const names = [c && `t-${c}`, w && "wd"].filter(Boolean).join(" ");
    out += names ? `<span class="${names}">${text}</span>` : text;
    k = j;
  }
  return out;
}
