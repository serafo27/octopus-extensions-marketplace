import { GitLab } from "./gitlab.js";
import { normalizeFile, splitRows, findRow, wordDiff } from "./diff.js";
import { md, esc } from "./md.js";
import { langFor, tokenize, paint } from "./highlight.js";
import { defaultProfile, extractBlock, worktreeDir, reviewPrompt, discussPrompt, chatPrompt, chatStartPrompt, applyPrompt, pushPrompt, cleanupPrompt } from "./reviewer.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
const home = (path) => (path || "").replace(/^\/Users\/[^/]+/, "~");
const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p) => p.slice(p.lastIndexOf("/") + 1);

const I = {
  close: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 4l8 8M12 4l-8 8"/></svg>`,
  back: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 3L5 8l5 5"/></svg>`,
  chev: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 4l4 4-4 4"/></svg>`,
  comment: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>`,
  spark: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M8 1.5l1.4 3.8 3.8 1.4-3.8 1.4L8 11.9 6.6 8.1 2.8 6.7l3.8-1.4zM12.5 10.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z"/></svg>`,
  edit: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 13l1-3.5L11 2.5l2.5 2.5-7 7zM9.5 4l2.5 2.5"/></svg>`,
  mark: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M4 13h8M5.5 10.5l5.8-7.3 2 1.6-5.8 7.3H5.5z"/></svg>`,
  copy: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h6.5"/></svg>`,
  ext: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M9 2.5h4.5V7M13.5 2.5L7.5 8.5M11.5 9.5v4h-9v-9h4"/></svg>`,
  check: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 8.5l3 3 7-7"/></svg>`,
  gear: `<svg viewBox="0 0 16 16" width="14" height="14"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M9.1 4.4L8.6 2H7.4l-.5 2.4-.7.3-2-1.3-.9.8 1.3 2-.2.7-2.4.5v1.2l2.4.5.3.8-1.3 2 .8.8 2-1.3.8.3.4 2.3h1.2l.5-2.4.8-.3 2 1.3.8-.8-1.3-2 .3-.8 2.3-.4V7.4l-2.4-.5-.3-.8 1.3-2-.8-.8-2 1.3-.7-.2zM9.4 1l.5 2.4L12 2.1l2 2-1.4 2.1 2.4.4v2.8l-2.4.5L14 12l-2 2-2.1-1.4-.5 2.4H6.6l-.5-2.4L4 13.9l-2-2 1.4-2.1L1 9.4V6.6l2.4-.5L2.1 4l2-2 2.1 1.4.4-2.4h2.8zm.6 7c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zM8 9c.6 0 1-.4 1-1s-.4-1-1-1-1 .4-1 1 .4 1 1 1z"/></svg>`,
  type: `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M1.5 12.5L5 3.5h1l3.5 9M2.7 9.5h5.6"/><path d="M11.2 7.6c.4-.5 1-.8 1.7-.8 1 0 1.6.6 1.6 1.6v4.1M14.5 10c-2.3-.1-3.5.4-3.5 1.4 0 .7.5 1.2 1.3 1.2 1.1 0 2.2-.8 2.2-2.2"/></svg>`,
  wrap: `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3.5h12M2 7.5h9.5a2 2 0 0 1 0 4H8M9.5 9.8L7.8 11.5l1.7 1.7M2 11.5h3"/></svg>`,
  list: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01"/></svg>`,
  tree: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 2.5h4M4 2.5v9.5h3M4 7h3M9 7h4.5M9 12h4.5"/></svg>`,
  warn: `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 2.2L14.2 13H1.8z"/><path d="M8 6.5v3M8 11.2v.01" stroke-linecap="round"/></svg>`,
  file: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M4 1.5h5l3.5 3.5v9.5H4z"/><path d="M9 1.5V5h3.5"/></svg>`,
  gitlab: `<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M8 14.6l2.6-8H5.4zM8 14.6L5.4 6.6H1.7zM1.7 6.6l-.8 2.5c-.1.2 0 .5.2.6L8 14.6zM1.7 6.6h3.7L3.8 1.6c-.1-.3-.5-.3-.6 0zM8 14.6l2.6-8h3.7zM14.3 6.6l.8 2.5c.1.2 0 .5-.2.6L8 14.6zM14.3 6.6h-3.7l1.6-5c.1-.3.5-.3.6 0z"/></svg>`,
  terminal: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M4.5 6.5l2 1.5-2 1.5M8 10h3.5"/></svg>`,
  refresh: `<svg viewBox="0 0 16 16" width="13" height="13"><path fill="currentColor" d="M13.45 5.17a5.75 5.75 0 1 0 .3 4.86.6.6 0 1 0-1.12-.42 4.55 4.55 0 1 1-.38-3.84H10.3a.6.6 0 0 0 0 1.2h3.1a.6.6 0 0 0 .6-.6V3.25a.6.6 0 0 0-1.2 0v1.92z"/></svg>`,
  book: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M2.5 3c2-.6 3.9-.4 5.5 1 1.6-1.4 3.5-1.6 5.5-1v9.5c-2-.6-3.9-.4-5.5 1-1.6-1.4-3.5-1.6-5.5-1z"/><path d="M8 4v9.5"/></svg>`,
  folder: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M1.5 4a1 1 0 0 1 1-1h3.6l1.5 1.5h5.9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z"/></svg>`,
  chat: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M2.5 3h11v7.5H8l-3 2.5v-2.5H2.5z"/><path d="M5.5 6.75h.01M8 6.75h.01M10.5 6.75h.01" stroke-linecap="round" stroke-width="1.8"/></svg>`,
  search: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4L14 14"/></svg>`,
  up: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 10l4-4 4 4"/></svg>`,
  down: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 6l4 4 4-4"/></svg>`,
  notes: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M10 2.5v11"/></svg>`,
};

const DEFAULTS = {
  url: "https://gitlab.lastminute.com", token: "", model: "sonnet", fullFile: true,
  // the editor
  editorTheme: "auto", fontSize: 12.5, lineHeight: "normal", fontFamily: "", tabSize: 4,
  view: "unified", fileTree: false, wrap: false, syntax: true, wordDiff: true, showGitlab: true, collapseViewed: true,
  // the reviewer agent
  reviewMin: "low", reviewMax: 20, reviewTests: true, // reviewMax 0: no limit
};
const LINE_HEIGHTS = { compact: 1.45, normal: 1.6, relaxed: 1.85 };

// The editor's look, from the settings: CSS variables on the page, and the editor's own theme.
function applySettings() {
  const s = S.settings;
  const r = document.documentElement.style;
  r.setProperty("--code-size", `${s.fontSize}px`);
  r.setProperty("--code-line", `${Math.round(s.fontSize * (LINE_HEIGHTS[s.lineHeight] || 1.6))}px`);
  const font = s.fontFamily || (s.editorTheme === "gitlab" ? "GitLab Mono" : "");
  r.setProperty("--code-font", font ? `${cssFamily(font)}, var(--font-mono)` : "var(--font-mono)");
  r.setProperty("--code-tab", String(s.tabSize));
  // The editor's theme colours the diff; the settings page keeps Octopus's, only its preview shows the theme.
  const paintTheme = (el, on) => {
    if (!el) return;
    el.classList.toggle("ed-light", on && s.editorTheme === "light");
    el.classList.toggle("ed-dark", on && s.editorTheme === "dark");
    el.classList.toggle("ed-gitlab", on && s.editorTheme === "gitlab");
  };
  paintTheme($("#main"), !S.inSettings);
  paintTheme($("#preview-theme"), true);
}

// Settings that change how lines are drawn: computed again.
function resetPrepared() { for (const f of [...(S.mr?.files || []), ...(S.mr?.local?.files || [])]) delete f.html; }

// Settings that need the diff drawn again (the others are CSS variables, applied at once).
const REDRAW = new Set(["view", "wrap", "syntax", "wordDiff", "showGitlab", "tabSize", "fontFamily"]);

async function setSetting(key, value) {
  S.settings[key] = value;
  await octopus.storage.set("settings", S.settings);
  applySettings();
  if (key === "syntax" || key === "wordDiff" || key === "tabSize") resetPrepared();
  if (REDRAW.has(key) && !S.inSettings && S.mr?.files && ["changes", "local"].includes(S.tab)) renderMainKeepScroll();
}

// Controls of a setting, shared by the Settings page and the editor's quick panel.
const ctl = {
  seg: (key, options) => `<div class="seg small" data-set="${key}">${options.map(([v, l]) => `<button data-v="${esc(String(v))}" class="${String(S.settings[key]) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`,
  toggle: (key) => `<label class="switch"><input type="checkbox" data-set="${key}" ${S.settings[key] ? "checked" : ""}/><span></span></label>`,
  size: () => `<div class="range"><input type="range" min="11" max="16" step="0.5" data-set="fontSize" value="${S.settings.fontSize}"/><span class="mono fs-val">${S.settings.fontSize}px</span></div>`,
  font: () => `<button class="fp-button" data-fp style="font-family:${esc(S.settings.fontFamily ? cssFamily(S.settings.fontFamily) : "var(--font-mono)")}"><span>${esc(fontLabel(S.settings.fontFamily))}</span><span class="pp-chev">▾</span></button>`,
};
const THEMES = [["auto", "Octopus"], ["light", "Light"], ["gitlab", "GitLab"], ["dark", "Dark"]];
const VIEWS = [["unified", "Inline"], ["split", "Side by side"]];
const SPACING = [["compact", "Compact"], ["normal", "Normal"], ["relaxed", "Relaxed"]];
const TABS = [[2, "2"], [4, "4"], [8, "8"]];

/* ------------------------------------------------------------------ font picker */

// Shipped with the extension (fonts.css): always there.
const BUNDLED = ["GitLab Mono", "JetBrains Mono", "Fira Code", "Roboto Mono", "Ubuntu Mono", "Source Code Pro", "IBM Plex Mono", "Inconsolata", "Roboto", "Ubuntu"];
const PROPORTIONAL = new Set(["Roboto", "Ubuntu", "Helvetica Neue", "Inter", "Arial", "Verdana", "Georgia"]);
// Offered when installed on the Mac.
const SYSTEM_FONTS = ["ui-monospace", "Menlo", "Monaco", "SF Mono", "Courier New", "Courier", "Andale Mono", "PT Mono", "Cascadia Code", "Cascadia Mono",
  "Hack", "Iosevka", "Victor Mono", "Operator Mono", "Consolas", "Fira Mono", "Hasklig", "Monaspace Neon", "Monaspace Argon", "Monaspace Xenon",
  "Geist Mono", "Comic Mono", "Anonymous Pro", "DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono", "Red Hat Mono", "Space Mono", "Input Mono",
  "Berkeley Mono", "Dank Mono", "MonoLisa", "Lilex", "Maple Mono", "Commit Mono", "Intel One Mono", "Martian Mono", "Recursive Mono", "Sometype Mono",
  "Helvetica Neue", "Inter", "Arial", "Verdana", "Georgia"];
const GENERIC = new Set(["ui-monospace", "monospace"]);
const cssFamily = (f) => (GENERIC.has(f) ? f : `"${String(f).replace(/["\\]/g, "")}"`);
const fontLabel = (f) => (!f ? (S.settings.editorTheme === "gitlab" ? "Theme default (GitLab Mono)" : "Octopus default") : f === "ui-monospace" ? "SF Mono (system)" : f);

let installedFonts = null;
function detectFonts() {
  if (installedFonts) return installedFonts;
  const ctx = document.createElement("canvas").getContext("2d");
  const sample = "mmmmmmmmmmlli10OQ{}=>";
  const width = (font) => { ctx.font = `48px ${font}`; return ctx.measureText(sample).width; };
  const base = ["monospace", "serif", "sans-serif"].map((g) => [g, width(g)]);
  installedFonts = SYSTEM_FONTS.filter((f) => GENERIC.has(f) || base.some(([g, w]) => width(`${cssFamily(f)}, ${g}`) !== w));
  return installedFonts;
}

let fp = null; // { anchor, query, index, items }
function fontItems(query) {
  const q = query.trim().toLowerCase();
  const match = (f) => !q || fontLabel(f).toLowerCase().includes(q);
  const groups = [
    ["", [""].filter(() => !q || "octopus default".includes(q))],
    ["Included", BUNDLED.filter(match)],
    ["On this Mac", detectFonts().filter((f) => !BUNDLED.includes(f)).filter(match)],
  ];
  const all = groups.flatMap(([, l]) => l);
  if (q && !all.some((f) => f.toLowerCase() === q)) groups.push(["Other", [query.trim()]]);
  return groups.filter(([, l]) => l.length);
}

function openFontPicker(anchor, after) {
  fp = { anchor, query: "", index: 0, after };
  const flat = fontItems("").flatMap(([, l]) => l);
  fp.index = Math.max(0, flat.indexOf(S.settings.fontFamily));
  renderFontPicker(true);
}
function closeFontPicker() { fp = null; $("#fontmenu").hidden = true; }

function renderFontPicker(first) {
  const m = $("#fontmenu");
  const groups = fontItems(fp.query);
  const flat = groups.flatMap(([, l]) => l);
  fp.items = flat;
  fp.index = Math.min(fp.index, Math.max(flat.length - 1, 0));
  let n = 0;
  const list = groups.map(([title, l]) => `${title ? `<div class="pp-group">${title}</div>` : ""}${l.map((f) => {
    const i = n++;
    const fam = f ? cssFamily(f) : "var(--font-mono)";
    const other = title === "Other";
    return `<button class="fp-item ${i === fp.index ? "active" : ""}" data-i="${i}"><span class="fp-name" style="font-family:${esc(fam)}, var(--font-mono)">${other ? `Use “${esc(f)}”` : esc(fontLabel(f))}</span>
      <span class="fp-sample" style="font-family:${esc(fam)}, var(--font-mono)">{ } =&gt; 0O 1lI</span>
      ${PROPORTIONAL.has(f) ? `<span class="fp-tag" title="Not monospaced: columns won't align">prop.</span>` : ""}
      ${f === S.settings.fontFamily ? `<span class="pp-check">✓</span>` : ""}</button>`;
  }).join("")}`).join("");
  if (first) {
    m.innerHTML = `<input class="pp-search" id="fp-search" placeholder="Search fonts" autocomplete="off" spellcheck="false"/><div class="fp-list" id="fp-list"></div>`;
    const r = fp.anchor.getBoundingClientRect();
    m.hidden = false;
    const w = Math.max(r.width, 300);
    m.style.width = `${w}px`;
    m.style.left = `${Math.max(6, Math.min(r.right - w, innerWidth - w - 6))}px`;
    const below = innerHeight - r.bottom;
    if (below < 320 && r.top > below) { m.style.top = ""; m.style.bottom = `${innerHeight - r.top + 4}px`; }
    else { m.style.bottom = ""; m.style.top = `${r.bottom + 4}px`; }
    const input = $("#fp-search");
    input.oninput = () => { fp.query = input.value; fp.index = 0; renderFontPicker(); };
    input.onkeydown = (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        fp.index = (fp.index + (e.key === "ArrowDown" ? 1 : -1) + fp.items.length) % Math.max(fp.items.length, 1);
        renderFontPicker();
      } else if (e.key === "Enter") { e.preventDefault(); if (fp.items[fp.index] != null) pickFont(fp.items[fp.index]); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFontPicker(); }
    };
    input.focus();
  }
  $("#fp-list").innerHTML = list || `<div class="pp-empty">No font matches.</div>`;
  $$(".fp-item", m).forEach((b) => {
    b.onclick = () => pickFont(fp.items[+b.dataset.i]);
    b.onmousemove = () => { if (fp.index !== +b.dataset.i) { fp.index = +b.dataset.i; $$(".fp-item.active", m).forEach((x) => x.classList.remove("active")); b.classList.add("active"); } };
  });
  $(".fp-item.active", m)?.scrollIntoView({ block: "nearest" });
}

async function pickFont(f) {
  const { anchor, after } = fp;
  closeFontPicker();
  await setSetting("fontFamily", f);
  anchor.style.fontFamily = f ? cssFamily(f) : "var(--font-mono)";
  $("span", anchor).textContent = fontLabel(f);
  after("fontFamily");
}

function bindSetControls(root, after = () => {}) {
  $$("[data-fp]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); fp ? closeFontPicker() : openFontPicker(b, after); }));
  $$(".seg[data-set]", root).forEach((g) => $$("button", g).forEach((b) => (b.onclick = async () => {
    const key = g.dataset.set;
    const v = typeof DEFAULTS[key] === "number" ? Number(b.dataset.v) : b.dataset.v;
    $$("button", g).forEach((x) => x.classList.toggle("on", x === b));
    await setSetting(key, v);
    after(key);
  })));
  $$("input[type=checkbox][data-set]", root).forEach((c) => (c.onchange = async () => { await setSetting(c.dataset.set, c.checked); after(c.dataset.set); }));
  $$("input[type=range][data-set]", root).forEach((c) => (c.oninput = async () => {
    $$(".fs-val", root).forEach((x) => (x.textContent = `${c.value}px`));
    await setSetting(c.dataset.set, Number(c.value));
    after(c.dataset.set);
  }));
  let t;
  $$("input[type=text][data-set]", root).forEach((c) => (c.oninput = () => { clearTimeout(t); t = setTimeout(async () => { await setSetting(c.dataset.set, c.value.trim()); after(c.dataset.set); }, 250); }));
}
const SYSTEM = `You are a principal software engineer helping a colleague review a GitLab merge request.
Be precise and concise. Ground every claim in the code you were given; say so when something can't be known from it.
Use Markdown. When you propose a change to the selected lines, give the full replacement for exactly those lines in a fenced block tagged \`suggestion\` (GitLab suggestion syntax), then a one-line rationale.`;

const S = {
  settings: { ...DEFAULTS },
  gl: null,
  me: null,
  projects: [],
  workProjectId: null,
  octoId: null,
  mapping: {},
  glProject: null,
  scope: "project",
  mrs: [],
  filter: "",
  picker: null,
  mr: null, // { pid, iid, detail, files, discussions, commits }
  tab: "changes",
  store: null, // { threads, viewed, review }
  sel: null, // { fi, a, b, text }  lines picked in the diff
  compose: null, // { mode: "note" | "ask" | "suggest" | "mr" } the composer at the top of the notes
  activeThread: null,
  collapsed: new Set(),
  treeClosed: new Set(), // folders closed in the file tree
  mrExtra: new Map(), // "pid:iid:updated_at" → { pipeline, approved, required } for the list
  mrSort: "updated",
  botsOpen: false,

  drafts: {},
  composer: "",
  reviewing: false,
  showResolved: false,
  sideOpen: true,
  sideTab: "notes", // "notes" (mine) | "claude" | "gitlab"
  claudeFilter: "all",
  chatOpen: true, // the messages of the chat with the agent, above its field
  includeMine: true,
  leftW: 280,
  sideW: 360,
  // Search in the changes: the field above the files and the ⌘F box over the diff share it.
  find: { q: "", cs: false, rx: false, bad: false, open: false, cur: -1, hits: [], byFile: new Map(), files: null, sig: "" },
};

/* ------------------------------------------------------------------ boot */

// Boot: at the end of the file, once every constant below is defined.

async function connect() {
  if (!S.settings.token) return showSettings("Add a GitLab personal access token (scope: api) to start.");
  S.gl = new GitLab(S.settings.url, S.settings.token);
  try {
    S.me = await S.gl.me();
  } catch (e) {
    return showSettings(e.message);
  }
  await loadList();
  renderAll();
}

function saveUi() {
  return octopus.storage.set("ui", {
    octoId: S.octoId, scope: S.scope, tab: S.tab, sideOpen: S.sideOpen, mrSort: S.mrSort, botsOpen: S.botsOpen,
    leftW: S.leftW, sideW: S.sideW,
    mr: S.mr?.detail ? { pid: S.mr.pid, iid: S.mr.iid } : null,
    scrollTop: $("#diffs")?.scrollTop || 0,
  });
}

function renderAll() {
  renderLeft();
  renderMain();
  renderSide();
}

/* ------------------------------------------------------------------ left: list of merge requests */

function renderScope() {
  renderPicker();
  $$("#scope button").forEach((b) => b.classList.toggle("on", b.dataset.scope === S.scope));
}

async function resolveGlProject() {
  const octo = S.projects.find((p) => p.id === S.octoId);
  if (!octo) return null;
  const mapped = S.mapping[octo.id];
  if (mapped) {
    try { return await S.gl.project(mapped); } catch {}
  }
  const guesses = [...new Set([octo.path?.split("/").filter(Boolean).pop(), octo.name].filter(Boolean))];
  for (const g of guesses) {
    const res = await S.gl.searchProjects(g);
    const exact = res.filter((p) => p.path.toLowerCase() === g.toLowerCase() || p.name.toLowerCase() === g.toLowerCase());
    if (exact.length) {
      S.mapping[octo.id] = exact[0].path_with_namespace;
      octopus.storage.set("mapping", S.mapping);
      return exact[0];
    }
  }
  return null;
}

async function loadList() {
  const box = $("#mrs");
  box.innerHTML = `<div class="empty"><span class="spinner"></span> Loading…</div>`;
  $("#glproject").innerHTML = "";
  try {
    if (S.scope === "project") {
      S.glProject = await resolveGlProject();
      renderGlProject();
      if (!S.glProject) { S.mrs = []; box.innerHTML = ""; return; }
      S.mrs = await S.gl.projectMRs(S.glProject.id);
    } else {
      const q = { reviewer: `scope=all&reviewer_id=${S.me.id}`, assigned: "scope=assigned_to_me", mine: "scope=created_by_me" }[S.scope];
      S.mrs = await S.gl.globalMRs(q);
    }
    renderList();
  } catch (e) {
    box.innerHTML = `<div class="err">${esc(e.message)}</div>`;
  }
}

function renderGlProject(searching) {
  const el = $("#glproject");
  if (S.scope !== "project") { el.innerHTML = ""; return; }
  if (!S.glProject && !searching) {
    const name = S.projects.find((p) => p.id === S.octoId)?.name || "this project";
    el.innerHTML = `<div class="row"><span style="flex:1">No GitLab project found for ${esc(name)}.</span><a id="gl-change">Set it</a></div>`;
    $("#gl-change").onclick = () => renderGlProject(true);
    return;
  }
  if (!searching) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="row"><input id="gl-search" placeholder="Search GitLab project…" /><a id="gl-cancel">cancel</a></div><div class="results" id="gl-results" hidden></div>`;
  $("#gl-cancel").onclick = () => renderGlProject(false);
  const input = $("#gl-search");
  input.onkeydown = (e) => { if (e.key === "Escape") renderGlProject(false); };
  input.value = S.projects.find((p) => p.id === S.octoId)?.name || "";
  let t;
  const run = async () => {
    const q = input.value.trim();
    const out = $("#gl-results");
    if (!q) { out.hidden = true; return; }
    try {
      const res = await S.gl.searchProjects(q);
      out.hidden = false;
      out.innerHTML = res.length ? res.map((p) => `<div data-path="${esc(p.path_with_namespace)}">${esc(p.path_with_namespace)}</div>`).join("") : `<div class="muted">No match</div>`;
      $$("div[data-path]", out).forEach((d) => (d.onclick = async () => {
        S.mapping[S.octoId] = d.dataset.path;
        await octopus.storage.set("mapping", S.mapping);
        loadList();
      }));
    } catch (e) { out.hidden = false; out.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  input.oninput = () => { clearTimeout(t); t = setTimeout(run, 300); };
  input.focus();
  run();
}

/* ---- the merge request list: conventional-commit titles split, bots grouped at the bottom */

const isBot = (m) => /bot\b|renovate|dependabot|\[bot\]/i.test(`${m.author?.username || ""} ${m.author?.name || ""}`);

// "fix(deps)!: update x" → { type: "fix", scope: "deps", text: "update x" }
function parseTitle(title) {
  const t = String(title || "").replace(/^(draft:|\[draft\]|wip:)\s*/i, "");
  const m = t.match(/^([a-z]+)(?:\(([^)]*)\))?!?:\s*(.+)$/i);
  return m ? { type: m[1].toLowerCase(), scope: m[2] || "", text: m[3] } : { type: "", scope: "", text: t };
}

// "update dependency org.mapstruct:mapstruct to v1.6.3" → { name: "mapstruct", version: "v1.6.3" }
function parseDep(text) {
  const m = text.match(/^update(?: dependency)?\s+(\S+)(?:.*?\bto\s+(\S+))?/i);
  if (!m) return null;
  const full = m[1];
  const name = full.split(/[:/]/).filter(Boolean).pop() || full;
  return { name, full, version: m[2] || "" };
}

const initials = (name) => String(name || "?").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";
const PIPE_TONE = { success: "ok", failed: "bad", canceled: "bad", running: "run", pending: "run", created: "run", preparing: "run", waiting_for_resource: "run", manual: "idle", skipped: "idle" };

// Pipeline and approvals aren't in GitLab's list: fetched for the rows that come into view, a few at a time.
const extraKey = (m) => `${m.project_id}:${m.iid}:${m.updated_at}`;
const extraQueue = [];
let extraRunning = 0;
function wantExtra(m) {
  const k = extraKey(m);
  if (S.mrExtra.has(k)) return;
  S.mrExtra.set(k, null);
  extraQueue.push(m);
  pumpExtra();
}
function pumpExtra() {
  while (extraRunning < 4 && extraQueue.length) {
    const m = extraQueue.shift();
    extraRunning++;
    Promise.all([S.gl.mr(m.project_id, m.iid).catch(() => null), S.gl.approvals(m.project_id, m.iid).catch(() => null)])
      .then(([d, a]) => {
        const pipe = d?.head_pipeline || d?.pipeline;
        const x = {
          pipeline: pipe?.status || "",
          approved: a?.approved_by?.length ?? null,
          required: a ? a.approvals_required ?? 0 : null,
          approvedAll: a ? (a.approvals_required ?? 0) > 0 && a.approvals_left === 0 : false,
        };
        S.mrExtra.set(extraKey(m), x);
        const row = $(`.mr-item[data-pid="${m.project_id}"][data-iid="${m.iid}"]`);
        if (row) fillExtra(row, x);
      })
      .finally(() => { extraRunning--; pumpExtra(); });
  }
}
function fillExtra(row, x) {
  const dot = $(".pipe-dot", row);
  if (dot && x.pipeline) { dot.className = `pipe-dot ${PIPE_TONE[x.pipeline] || "idle"}`; dot.title = `Pipeline ${x.pipeline.replace(/_/g, " ")}`; }
  const ap = $(".mr-approvals", row);
  if (ap && x.approved != null && (x.approved || x.required)) {
    const req = Math.max(x.required || 0, x.approved);
    ap.innerHTML = `${I.check}${x.approved}${req ? `/${req}` : ""}`;
    ap.classList.toggle("done", x.approvedAll || (req > 0 && x.approved >= req));
    ap.title = `${x.approved} approval${x.approved === 1 ? "" : "s"}${req ? ` of ${req}` : ""}`;
    ap.hidden = false;
  }
}

let listObserver = null;
function observeRows(box) {
  listObserver?.disconnect();
  listObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      listObserver.unobserve(e.target);
      const m = S.mrs.find((x) => x.project_id === +e.target.dataset.pid && x.iid === +e.target.dataset.iid);
      if (m) wantExtra(m);
    }
  }, { root: box, rootMargin: "200px 0px" });
  $$(".mr-item", box).forEach((el) => {
    const x = S.mrExtra.get(el.dataset.key);
    if (x) fillExtra(el, x); else listObserver.observe(el);
  });
}

function mrMetaRight(m) {
  return `${m.has_conflicts ? `<span class="mr-conflict" title="Has conflicts">${I.warn}</span>` : ""}
    <span class="mr-approvals" hidden></span>
    ${m.user_notes_count ? `<span class="mr-cmt" title="${m.user_notes_count} comments">${I.comment}${m.user_notes_count}</span>` : ""}`;
}

function mrRowHtml(m) {
  const on = S.mr && S.mr.pid === m.project_id && S.mr.iid === m.iid;
  const p = parseTitle(m.title);
  const ref = S.scope === "project" ? `!${m.iid}` : (m.references?.full || `!${m.iid}`);
  const draft = m.draft || m.work_in_progress;
  return `<div class="mr-item ${on ? "on" : ""}" data-pid="${m.project_id}" data-iid="${m.iid}" data-key="${esc(extraKey(m))}" title="${esc(m.title)}">
    <div class="mr-head">
      <span class="pipe-dot"></span>
      ${p.type ? `<span class="mr-type t-${esc(p.type)}">${esc(p.type)}</span>` : ""}
      ${p.scope ? `<span class="mr-scope">${esc(p.scope)}</span>` : ""}
      <span class="spacer"></span>
      <span class="mr-age" title="Updated ${esc(new Date(m.updated_at).toLocaleString())}">${ago(m.updated_at)}</span>
    </div>
    <div class="t">${draft ? `<span class="mr-draft">Draft</span>` : ""}${esc(p.text)}</div>
    <div class="m">
      <span class="avatar" title="${esc(m.author?.name || "")}">${esc(initials(m.author?.name))}</span>
      <span class="mr-ref" title="${esc(ref)}">${esc(ref)}</span>
      <span class="spacer"></span>
      ${mrMetaRight(m)}
    </div>
  </div>`;
}

function botRowHtml(m) {
  const on = S.mr && S.mr.pid === m.project_id && S.mr.iid === m.iid;
  const p = parseTitle(m.title);
  const dep = parseDep(p.text);
  return `<div class="mr-item bot ${on ? "on" : ""}" data-pid="${m.project_id}" data-iid="${m.iid}" data-key="${esc(extraKey(m))}" title="${esc(m.title)} · !${m.iid} · ${esc(m.author?.name || "")} · ${ago(m.updated_at)}">
    <span class="pipe-dot"></span>
    ${dep
      ? `<span class="dep-name">${esc(dep.name)}</span>${dep.version ? `<span class="dep-ver">→ ${esc(dep.version)}</span>` : ""}`
      : `<span class="dep-name">${esc(p.text)}</span>`}
    <span class="spacer"></span>
    ${mrMetaRight(m)}
  </div>`;
}

const MR_SORT = {
  updated: (a, b) => new Date(b.updated_at) - new Date(a.updated_at),
  created: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  title: (a, b) => parseTitle(a.title).text.localeCompare(parseTitle(b.title).text),
};

function renderList() {
  const f = S.filter.toLowerCase();
  const items = S.mrs
    .filter((m) => !f || `${m.title} ${m.author?.name} ${m.author?.username} ${m.source_branch} !${m.iid}`.toLowerCase().includes(f))
    .sort(MR_SORT[S.mrSort] || MR_SORT.updated);
  const box = $("#mrs");
  if (!items.length) { box.innerHTML = `<div class="empty">${f ? "No merge request matches." : "No open merge requests."}</div>`; return; }
  const people = items.filter((m) => !isBot(m)), bots = items.filter(isBot);
  const botSelected = bots.some((m) => S.mr && S.mr.pid === m.project_id && S.mr.iid === m.iid);
  const open = S.botsOpen || !!f || botSelected || !people.length;
  const conflicts = bots.filter((m) => m.has_conflicts).length;
  const newest = bots.reduce((a, m) => (!a || new Date(m.updated_at) > new Date(a) ? m.updated_at : a), null);
  box.innerHTML = people.map(mrRowHtml).join("") + (bots.length ? `
    <div class="mr-group ${open ? "open" : ""}" id="bots-h">
      <span class="dir-chev">${I.chev}</span><span>Bots</span><span class="faint">${bots.length}</span>
      <span class="spacer"></span>
      ${conflicts ? `<span class="mr-conflict" title="${conflicts} with conflicts">${I.warn}${conflicts}</span>` : ""}
      <span class="mr-age">${newest ? ago(newest) : ""}</span>
    </div>
    ${open ? bots.map(botRowHtml).join("") : ""}` : "");
  $$(".mr-item", box).forEach((el) => (el.onclick = () => openMR(+el.dataset.pid, +el.dataset.iid)));
  $("#bots-h", box)?.addEventListener("click", () => { S.botsOpen = !open; saveUi(); renderList(); });
  observeRows(box);
}

/* ------------------------------------------------------------------ project picker (as in Octopus) */

function pickerItems() {
  const q = (S.picker?.query ?? "").trim().toLowerCase();
  const score = (p) => {
    if (!q) return 1;
    const name = p.name.toLowerCase();
    if (name.startsWith(q)) return 3;
    if (name.includes(q)) return 2;
    return (p.path || "").toLowerCase().includes(q) ? 1 : 0;
  };
  return S.projects.map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).map((x) => x.p);
}

function renderPicker() {
  const current = S.projects.find((p) => p.id === S.octoId);
  const el = $("#pp");
  const button = `<button class="pp-button" data-pp="toggle" title="Switch project (⌘P)">
      <span class="pp-swatch" style="background:${esc(current?.color || "var(--fg-faint)")}"></span>
      <span class="pp-name">${esc(current?.name ?? "No project")}</span><span class="pp-chev">▾</span></button>`;
  if (!S.picker) { el.innerHTML = button; return; }
  const items = pickerItems();
  S.picker.index = Math.min(S.picker.index, Math.max(items.length - 1, 0));
  const rows = items.map((p, i) => `<button class="pp-item ${i === S.picker.index ? "active" : ""}" data-pp="pick" data-id="${esc(p.id)}" data-index="${i}">
      <span class="pp-swatch" style="background:${esc(p.color || "var(--fg-faint)")}"></span>
      <span class="pp-label"><span class="pp-title">${esc(p.name)}</span><span class="pp-path">${esc(S.mapping[p.id] ? `GitLab: ${S.mapping[p.id]}` : home(p.path))}</span></span>
      ${p.id === S.octoId ? `<span class="pp-check">✓</span>` : ""}</button>`).join("");
  const linked = S.glProject && S.scope === "project" ? S.glProject.path_with_namespace : null;
  el.innerHTML = `${button}<div class="pp-menu" role="listbox">
      <input class="pp-search" id="pp-search" placeholder="Search projects" value="${esc(S.picker.query)}" autocomplete="off" spellcheck="false" />
      <div class="pp-list">${items.length ? `<div class="pp-group">Projects</div>${rows}` : `<div class="pp-empty">No project matches.</div>`}</div>
      ${linked ? `<div class="pp-foot"><span class="faint">GitLab</span><span class="mono pp-gl" title="${esc(linked)}">${esc(linked)}</span><button class="ghost" data-pp="gl-change">Change…</button></div>` : ""}
    </div>`;
  const input = $("#pp-search");
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
  el.querySelector(".pp-item.active")?.scrollIntoView({ block: "nearest" });
}

function openPicker() {
  S.picker = { query: "", index: 0 };
  S.picker.index = Math.max(pickerItems().findIndex((p) => p.id === S.octoId), 0);
  renderPicker();
}
function closePicker() { S.picker = null; renderPicker(); }

function switchProject(id) {
  closePicker();
  if (id === S.octoId && S.scope === "project") return;
  S.octoId = id;
  S.scope = "project";
  renderScope();
  saveUi();
  if (S.gl) loadList();
}

function bindPicker() {
  $("#pp").addEventListener("click", (e) => {
    const el = e.target.closest("[data-pp]");
    if (!el) return;
    e.stopPropagation();
    if (el.dataset.pp === "toggle") S.picker ? closePicker() : openPicker();
    else if (el.dataset.pp === "pick") switchProject(el.dataset.id);
    else if (el.dataset.pp === "gl-change") { closePicker(); renderGlProject(true); }
  });
  $("#pp").addEventListener("mousemove", (e) => {
    const el = e.target.closest(".pp-item");
    if (!el || !S.picker || Number(el.dataset.index) === S.picker.index) return;
    S.picker.index = Number(el.dataset.index);
    $("#pp .pp-item.active")?.classList.remove("active");
    el.classList.add("active");
  });
  $("#pp").addEventListener("input", (e) => {
    if (e.target.id !== "pp-search") return;
    S.picker = { query: e.target.value, index: 0 };
    renderPicker();
  });
  document.addEventListener("keydown", (e) => {
    if (e.metaKey && e.key.toLowerCase() === "p") {
      e.preventDefault();
      if (S.mr) closeMR();
      return S.picker ? closePicker() : openPicker();
    }
    if (!S.picker) return;
    const items = pickerItems();
    if (e.key === "Escape") { e.stopPropagation(); closePicker(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      S.picker.index = (S.picker.index + step + items.length) % Math.max(items.length, 1);
      renderPicker();
    } else if (e.key === "Enter" && items[S.picker.index]) { e.preventDefault(); switchProject(items[S.picker.index].id); }
  }, true);
  document.addEventListener("mousedown", (e) => { if (S.picker && !e.target.closest("#pp")) closePicker(); });
}

/* ------------------------------------------------------------------ merge request */

const storeKey = (pid, iid) => `mr:${pid}:${iid}`;
async function saveStore() {
  if (!S.mr) return;
  const clean = { ...S.store, threads: S.store.threads.map(({ pending, posting, ...t }) => t) };
  await octopus.storage.set(storeKey(S.mr.pid, S.mr.iid), clean);
}

async function openMR(pid, iid) {
  S.mr = { pid, iid, loading: true };
  S.sel = null;
  S.compose = null;
  S.activeThread = null;
  S.collapsed = new Set();
  Object.assign(S.find, { q: "", open: false, cur: -1, files: null });
  renderList();
  renderAll();
  try {
    const [detail, raw, discussions, store] = await Promise.all([
      S.gl.mr(pid, iid),
      S.gl.diffs(pid, iid),
      S.gl.discussions(pid, iid).catch(() => []),
      octopus.storage.get(storeKey(pid, iid)),
    ]);
    if (S.mr?.pid !== pid || S.mr?.iid !== iid) return;
    const files = raw.map(normalizeFile).sort((a, b) => a.path.localeCompare(b.path));
    files.forEach((f, i) => { if (f.rows.length > 1500 || f.deleted) S.collapsed.add(i); });
    S.mr = { pid, iid, detail, files, discussions, commits: null };
    const key = storeKey(pid, iid);
    // Reloaded while a session was opening: its terminal was never known, nothing will answer.
    if (!liveStores.has(key) && store?.agent?.expect && !store.agent.termId) agentLost(store, store.agent, "The page was reloaded while the session was opening.");
    S.store = liveStores.get(key) || { threads: [], viewed: {}, review: null, ...(store || {}) };
    liveStores.set(key, S.store);
    const a = S.store.agent;
    if (a?.rawReview) { addFindings(S.store, files, a.rawReview); delete a.rawReview; persistStore(key); }
    if (a?.expect) ensurePoll(key);
    files.forEach((f, i) => { if (S.settings.collapseViewed && S.store.viewed[f.path]) S.collapsed.add(i); });
    saveUi();
  } catch (e) {
    S.mr = { pid, iid, error: e.message };
  }
  renderAll();
}

function closeMR() {
  S.mr = null;
  S.store = null;
  S.sel = null;
  S.compose = null;
  saveUi();
  renderList();
  renderAll();
}

/* The left column while a merge request is open: its summary, sections and files. */
function renderLeft() {
  const open = !!S.mr;
  $("#list-mode").hidden = open;
  $("#review-mode").hidden = !open;
  if (!open) return;
  const el = $("#review-mode");
  const fl = $("#find-left");
  const keepFind = fl && document.activeElement === fl ? [fl.selectionStart, fl.selectionEnd] : null;
  const filesScroll = $("#files")?.scrollTop;
  const back = `<button class="back" id="back">${I.back}<span>Merge requests</span></button>`;
  if (!S.mr.detail) { el.innerHTML = `<div class="side-top">${back}</div>`; $("#back").onclick = closeMR; return; }
  const d = S.mr.detail;
  const files = S.mr.files;
  const viewed = files.filter((f) => S.store.viewed[f.path]).length;
  const adds = files.reduce((a, f) => a + f.adds, 0), dels = files.reduce((a, f) => a + f.dels, 0);
  const pipe = d.head_pipeline || d.pipeline;
  const pipeTone = pipe ? ({ success: "ok", failed: "bad", running: "run", pending: "run" }[pipe.status] || "") : "";
  const counts = threadCountsByFile();
  const total = S.store.threads.filter((t) => t.status !== "resolved" && !t.done).length;
  el.innerHTML = `
    <div class="side-top">${back}<span class="spacer"></span><button class="icon-btn" id="open-gl" title="Open in GitLab">${I.ext}</button></div>
    <div class="review-head">
      <div class="review-title">${esc(d.title)}</div>
      <div class="review-meta"><span>!${d.iid}</span><span>·</span><span>${esc(d.author?.name || "")}</span><span>·</span><span>${ago(d.updated_at)}</span></div>
      <div class="review-meta"><code title="${esc(d.source_branch)}">${esc(d.source_branch)}</code><span>→</span><code>${esc(d.target_branch)}</code></div>
      <div class="review-meta tags">
        ${d.draft ? `<span class="tag">Draft</span>` : ""}
        ${pipe ? `<span class="tag pipe ${pipeTone}">pipeline ${esc(pipe.status)}</span>` : ""}
        ${d.has_conflicts ? `<span class="tag err-tag">conflicts</span>` : ""}
        <span class="diff-stats"><span class="added">+${adds}</span><span class="removed">−${dels}</span></span>
      </div>
      <div class="review-progress" title="${viewed} of ${files.length} viewed"><span class="review-progress-bar"><span style="width:${files.length ? (viewed / files.length) * 100 : 0}%"></span></span><span class="review-progress-label">${viewed}/${files.length}</span></div>
    </div>
    <div class="find-wrap"><span class="find-ico">${I.search}</span><input id="find-left" type="search" placeholder="Search in changes" value="${esc(S.find.q)}" spellcheck="false" autocomplete="off" />${findTogglesHtml("l")}</div>
    <div class="section-h"><span>Files</span><span class="spacer"></span>${total ? `<span class="faint" title="Open notes">${I.comment} ${total}</span>` : ""}
      <span class="files-mode">
        <button class="icon-btn ${S.settings.fileTree ? "" : "on"}" data-ftree="0" title="View as list">${I.list}</button>
        <button class="icon-btn ${S.settings.fileTree ? "on" : ""}" data-ftree="1" title="View as tree">${I.tree}</button>
      </span>
    </div>
    <div class="files ${S.settings.fileTree ? "tree" : ""}" id="files">${S.find.q ? findResultsHtml() : filesHtml(counts)}</div>
    <div class="keys">Select code or drag line numbers, then <b>right-click</b> to comment, ask Claude or highlight.</div>`;
  $("#back").onclick = closeMR;
  $("#open-gl").onclick = () => octopus.openUrl(d.web_url);
  bindFindLeft();
  bindFiles();
  // The field is drawn again: it keeps the focus and the caret while typing, the results their scroll.
  if (keepFind) { const f = $("#find-left"); f.focus(); try { f.setSelectionRange(...keepFind); } catch {} }
  if (S.find.q) { if (filesScroll != null) $("#files").scrollTop = filesScroll; markCurrent(false); }
  $$("[data-ftree]", el).forEach((b) => (b.onclick = async () => {
    S.settings.fileTree = b.dataset.ftree === "1";
    renderLeft();
    await octopus.storage.set("settings", S.settings);
  }));
}

function filesHtml(counts = threadCountsByFile()) {
  const files = S.mr.files;
  return S.settings.fileTree ? fileTreeHtml(files, counts) : files.map((f, i) => fileRowHtml(f, i, counts)).join("");
}

// The rows of #files: files and folders, or the search results.
function bindFiles() {
  const box = $("#files");
  if (!box) return;
  const toChanges = () => { if (S.tab !== "changes") { S.tab = "changes"; renderLeft(); renderMain(); } };
  $$(".file-row", box).forEach((r) => (r.onclick = () => { toChanges(); scrollToFile(+r.dataset.f); }));
  $$(".dir-row", box).forEach((r) => (r.onclick = () => {
    const p = r.dataset.dir;
    S.treeClosed.has(p) ? S.treeClosed.delete(p) : S.treeClosed.add(p);
    const scroll = box.scrollTop;
    renderLeft();
    $("#files").scrollTop = scroll;
  }));
  $$(".fr-file", box).forEach((r) => (r.onclick = () => { toChanges(); scrollToFile(+r.dataset.f); }));
  $$(".fr-line", box).forEach((r) => (r.onclick = () => { toChanges(); gotoHit(+r.dataset.k); }));
}

const fileLetter = (f) => (f.newFile ? "A" : f.deleted ? "D" : f.renamed ? "R" : "M");

function fileRowHtml(f, i, counts, depth = -1) {
  const tree = depth >= 0;
  const l = fileLetter(f);
  return `<div class="file-row ${S.store.viewed[f.path] ? "viewed" : ""}" data-f="${i}" title="${esc(f.path)}"${tree ? ` style="padding-left:${16 + depth * 12 + 16}px"` : ""}>
    <span class="letter ${l}">${l}</span>
    <span class="file-name">${esc(baseOf(f.path))}</span>${tree ? `<span class="spacer"></span>` : `<span class="file-dir">${esc(dirOf(f.path))}</span>`}
    ${counts[f.path] ? `<span class="note-dot" title="${counts[f.path]} open notes"></span>` : ""}
    ${S.store.viewed[f.path] ? `<span class="viewed-mark">${I.check}</span>` : ""}
  </div>`;
}

/* The changed files as folders, single-child folder chains joined ("src/main/kotlin"), folders first. */
function fileTreeHtml(files, counts) {
  const root = { dirs: new Map(), files: [] };
  files.forEach((f, i) => {
    let node = root;
    for (const part of dirOf(f.path).split("/").filter(Boolean)) {
      if (!node.dirs.has(part)) node.dirs.set(part, { dirs: new Map(), files: [] });
      node = node.dirs.get(part);
    }
    node.files.push(i);
  });
  const out = [];
  const walk = (node, depth, prefix) => {
    for (const name of [...node.dirs.keys()].sort((a, b) => a.localeCompare(b))) {
      let label = name, child = node.dirs.get(name);
      while (child.files.length === 0 && child.dirs.size === 1) {
        const [n, c] = [...child.dirs][0];
        label += `/${n}`;
        child = c;
      }
      const path = prefix ? `${prefix}/${label}` : label;
      const closed = S.treeClosed.has(path);
      const inside = (n) => n.files.length + [...n.dirs.values()].reduce((a, d) => a + inside(d), 0);
      out.push(`<div class="dir-row ${closed ? "closed" : ""}" data-dir="${esc(path)}" title="${esc(path)}" style="padding-left:${16 + depth * 12}px">
        <span class="dir-chev">${I.chev}</span><span class="dir-name">${esc(label)}</span>${closed ? `<span class="faint">${inside(child)}</span>` : ""}
      </div>`);
      if (!closed) walk(child, depth + 1, path);
    }
    const sorted = [...node.files].sort((a, b) => baseOf(files[a].path).localeCompare(baseOf(files[b].path)));
    for (const i of sorted) out.push(fileRowHtml(files[i], i, counts, depth));
  };
  walk(root, 0, "");
  return out.join("");
}

function threadCountsByFile() {
  const c = {};
  for (const t of S.store?.threads || []) if (t.path && t.status !== "resolved" && !t.done) c[t.path] = (c[t.path] || 0) + 1;
  return c;
}

/* ------------------------------------------------------------------ main */

function renderMain() {
  if (S.inSettings) return showSettings();
  const main = $("#main");
  $("#app").classList.toggle("side-closed", !S.sideOpen || !S.mr?.detail);
  if (!S.mr) {
    main.innerHTML = S.gl ? `<div class="center"><div class="center-icon">${I.comment}</div><div>Select a merge request to review.</div></div>` : "";
    return;
  }
  if (S.mr.loading) { main.innerHTML = `<div class="center"><span class="spinner"></span> Loading merge request…</div>`; return; }
  if (S.mr.error) { main.innerHTML = `<div class="err">${esc(S.mr.error)}</div>`; return; }
  const total = S.store.threads.filter((t) => t.status !== "resolved" && !t.done).length;
  if (S.tab === "local" && !hasLocal()) S.tab = "changes";
  main.innerHTML = `
    <div class="bar">
      <div class="tabs">${[["overview", "Overview"], ["commits", "Commits", S.mr.commits?.length], ["changes", "Changes", S.mr.files?.length], ["local", "Local"]].map(([k, l, n]) => `<button class="tab ${S.tab === k ? "on" : ""}" data-tab="${k}">${l}${n ? `<span class="tab-count">${n}</span>` : ""}</button>`).join("")}</div>
      <span class="spacer"></span>
      ${reviewButtonHtml()}
      ${S.tab === "changes" || S.tab === "local" ? `
        <div class="seg small"><button data-view="unified" class="${S.settings.view === "unified" ? "on" : ""}">Inline</button><button data-view="split" class="${S.settings.view === "split" ? "on" : ""}">Side by side</button></div>
        <button class="icon-btn ${S.settings.wrap ? "on" : ""}" id="wrap" title="${S.settings.wrap ? "Long lines wrap (click: scroll sideways)" : "Wrap long lines"}">${I.wrap}</button>` : ""}
      <button class="icon-btn ${S.sideMode === "editor" ? "on" : ""}" id="bar-editor" title="Editor appearance: theme, font, spacing">${I.type}</button>
      <button class="icon-btn" id="bar-settings" title="Settings">${I.gear}</button>
      ${S.sideOpen ? "" : `<button class="ghost small" id="open-side" title="Show review notes">${I.notes} Notes${total ? ` <span class="count">${total}</span>` : ""}</button>`}
    </div>
    <div class="page" id="page"></div>`;
  $$(".bar .tab", main).forEach((b) => (b.onclick = () => { if (S.tab === b.dataset.tab) return; if (b.dataset.tab === "local") return showLocal(); S.tab = b.dataset.tab; saveUi(); renderLeft(); renderMain(); }));
  $("#claude-review").onclick = onReviewButton;
  $("#open-side")?.addEventListener("click", () => setSide(true));
  $("#bar-settings").onclick = () => showSettings();
  $("#bar-editor").onclick = () => toggleEditorPanel();
  $("#wrap")?.addEventListener("click", () => setSetting("wrap", !S.settings.wrap));
  $$(".bar [data-view]").forEach((b) => (b.onclick = () => {
    S.settings.view = b.dataset.view;
    octopus.storage.set("settings", S.settings);
    renderMainKeepScroll();
  }));
  refreshLocalTab();
  if (S.tab === "overview") renderOverview();
  else if (S.tab === "local") renderLocal();
  else if (S.tab === "commits") renderCommits();
  else renderChanges();
}

function renderMainKeepScroll() {
  const top = $("#diffs")?.scrollTop;
  renderMain();
  if (top != null && $("#diffs")) $("#diffs").scrollTop = top;
}

/* Resizable side columns: drag the border, double-click to reset. */
const COL = {
  left: { key: "leftW", css: "--left-w", def: 280, min: 200, max: 600 },
  side: { key: "sideW", css: "--side-w", def: 360, min: 260, max: 800 },
};
function applyWidths() {
  const app = $("#app");
  for (const c of Object.values(COL)) app.style.setProperty(c.css, `${S[c.key]}px`);
}
function bindResizers() {
  for (const [name, c] of Object.entries(COL)) {
    const handle = $(`#${name}-resizer`);
    handle.addEventListener("dblclick", () => { S[c.key] = c.def; applyWidths(); saveUi(); });
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      handle.classList.add("dragging");
      document.body.classList.add("col-resizing");
      const x0 = e.clientX, w0 = S[c.key];
      const move = (ev) => {
        const dx = ev.clientX - x0;
        // Keep at least 320px for the diff in the middle.
        const other = name === "left" ? ($("#app").classList.contains("side-closed") ? 0 : S.sideW) : S.leftW;
        const max = Math.min(c.max, window.innerWidth - other - 320);
        S[c.key] = Math.round(Math.max(c.min, Math.min(max, w0 + (name === "left" ? dx : -dx))));
        applyWidths();
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        handle.classList.remove("dragging");
        document.body.classList.remove("col-resizing");
        saveUi();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
  }
}

function setSide(open) {
  S.sideOpen = open;
  if (open) S.sideMode = "notes";
  saveUi();
  renderMainKeepScroll();
  renderSide();
}

function renderOverview() {
  const d = S.mr.detail;
  const general = S.mr.discussions.filter((x) => x.notes?.[0] && !x.notes[0].position && !x.notes[0].system);
  $("#page").innerHTML = `<div class="overview">
    <div class="kv">
      <span class="k">Author</span><span>${esc(d.author?.name)}</span>
      <span class="k">Reviewers</span><span>${esc((d.reviewers || []).map((r) => r.name).join(", ") || "—")}</span>
      <span class="k">Assignees</span><span>${esc((d.assignees || []).map((r) => r.name).join(", ") || "—")}</span>
      <span class="k">Labels</span><span>${(d.labels || []).map((l) => `<span class="tag">${esc(l)}</span>`).join(" ") || "—"}</span>
      <span class="k">Merge status</span><span>${esc((d.detailed_merge_status || d.merge_status || "").replace(/_/g, " "))}</span>
    </div>
    <div class="section-title">Description</div>
    <div class="desc md">${d.description ? md(d.description) : `<span class="muted">No description.</span>`}</div>
    ${general.length ? `<div class="section-title">Discussion (${general.length})</div>${general.map(glThreadHtml).join("")}` : ""}
  </div>`;
  bindLinks($("#page"));
  $$(".thread[data-gl-thread] [data-act]", $("#page")).forEach((b) => (b.onclick = (e) => { e.preventDefault(); glAct(b.closest(".thread").dataset.glThread, b.dataset.act, b); }));
}

async function renderCommits() {
  const page = $("#page");
  if (!S.mr.commits) {
    page.innerHTML = `<div class="center"><span class="spinner"></span></div>`;
    try { S.mr.commits = await S.gl.commits(S.mr.pid, S.mr.iid); } catch (e) { page.innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
    const tab = $('.bar .tab[data-tab="commits"]');
    if (tab && S.mr.commits.length) tab.innerHTML = `Commits<span class="tab-count">${S.mr.commits.length}</span>`;
    if (S.tab !== "commits") return;
  }
  page.innerHTML = `<div class="overview">${S.mr.commits.map((c) => `<div class="commit"><a class="sha mono" data-url="${esc(c.web_url)}">${esc(c.short_id)}</a><span class="commit-t">${esc(c.title)}</span><span class="faint">${esc(c.author_name)} · ${ago(c.created_at)}</span></div>`).join("") || `<span class="muted">No commits.</span>`}</div>`;
  bindLinks(page);
}

/* ------------------------------------------------------------------ local changes */

// What the agent's worktree has that the branch on GitLab doesn't: to check before pushing.
const hasLocal = () => { const a = S.store?.agent; return !!a?.worktree && !["done", "reviewing"].includes(a.status) && !!(a.commit || a.unpushed || a.expect || a.chatOnly); };
const localCount = () => S.mr?.local?.data?.ahead?.length ?? (S.store?.agent?.unpushed || 0);
const localSig = () => { const a = S.store?.agent; return `${a?.status}:${a?.commit?.commit || ""}:${a?.expect || ""}`; };

function refreshLocalTab() {
  const tab = $('.bar .tab[data-tab="local"]');
  if (!tab) return;
  const n = localCount();
  tab.style.display = hasLocal() ? "" : "none";
  tab.innerHTML = `Local${n ? `<span class="tab-count">${n}</span>` : ""}`;
}

function showLocal() {
  S.tab = "local";
  if (S.mr.local && !S.mr.local.loading) S.mr.local = null;
  saveUi(); renderLeft(); renderMain();
}

async function loadLocal(fetchRemote) {
  const mr = S.mr;
  const local = (mr.local = { loading: true, sig: localSig(), files: [], open: mr.local?.open || new Map() });
  try {
    const body = { name: S.store.agent.worktree.split("/").pop(), branch: mr.detail.source_branch, fetch: fetchRemote };
    local.data = await helperApi("/local", { method: "POST", body, timeoutMs: 90000 });
    local.files = (local.data.files || []).map(normalizeFile).sort((a, b) => a.path.localeCompare(b.path));
  } catch (e) { local.error = e.message; }
  local.loading = false;
  if (S.mr !== mr || mr.local !== local) return;
  refreshLocalTab();
  if (S.tab === "local" && !S.inSettings) renderLocal();
}

function renderLocal() {
  const page = $("#page");
  const branch = S.mr.detail.source_branch;
  if (!S.mr.local) loadLocal(true);
  const l = S.mr.local;
  const a = S.store.agent;
  if (l.loading) { page.innerHTML = `<div class="center"><span class="spinner"></span> Comparing with origin/${esc(branch)}…</div>`; return; }
  const top = $("#local-diffs")?.scrollTop || 0;
  const d = l.data;
  const warn = (html) => `<div class="ac-warn">${I.warn}<span>${html}</span></div>`;
  const n = d?.ahead?.length || 0;
  const plural = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
  const canPush = n && !d.behind && !a.expect && ["applied"].includes(a.status) && a.termId;
  const head = l.error ? warn(`Can't read the local changes: ${esc(l.error)}`)
    : !d.exists ? `<div class="center">The worktree isn't there.</div>`
    : `${d.fetchError ? warn(`Couldn't update origin/${esc(branch)}, this compares with its last known state: ${esc(d.fetchError)}`) : ""}
      ${d.behind ? warn(`origin/${esc(branch)} has ${plural(d.behind, "commit")} that aren't here: a push would be rejected. Ask Claude in the chat to rebase on it.`) : ""}
      ${d.uncommitted.length ? warn(`${plural(d.uncommitted.length, "file")} not committed, shown here but left out of a push: <span class="mono">${esc(d.uncommitted.slice(0, 5).join(", "))}${d.uncommitted.length > 5 ? "…" : ""}</span>`) : ""}
      ${d.ahead.map((c) => `<div class="commit"><span class="mono faint">${esc(c.sha)}</span><span class="commit-t">${esc(c.subject)}</span></div>`).join("")}`;
  page.innerHTML = `<div id="local-diffs" class="${S.settings.wrap ? "wrap" : "nowrap"}">
    <div class="local-h">
      <div class="local-top"><b>${n ? `${plural(n, "commit")} to push` : l.files.length ? "Changes not committed" : "No local changes"}</b><span class="faint">compared with <span class="mono">origin/${esc(branch)}</span></span><span class="spacer"></span>
        <button class="icon-btn" id="local-refresh" title="Compare again">${I.refresh}</button>
        ${n ? `<button class="small primary" id="local-push" ${canPush ? "" : "disabled"} title="${canPush ? "" : a.expect ? "Claude is still working" : d.behind ? "The remote branch has newer commits" : "The Claude Code session isn't there: write in the chat to resume it"}">Push to ${esc(branch)}</button>` : ""}</div>
      ${head}
    </div>
    ${l.files.map((f, i) => localFileHtml(f, i, localOpen(l, f))).join("")}
  </div>`;
  $("#local-refresh").onclick = () => { loadLocal(true); renderLocal(); };
  $("#local-push")?.addEventListener("click", () => agentAct("push"));
  $$("#local-diffs .file").forEach((sec) => {
    const f = l.files[+sec.dataset.lf];
    bindPanes(sec);
    $(".file-h", sec).onclick = () => { l.open.set(f.path, !localOpen(l, f)); renderLocal(); };
  });
  $("#local-diffs").scrollTop = top;
}

const localOpen = (l, f) => l.open.get(f.path) ?? f.rows.length <= 1500;

function localFileHtml(f, i, open) {
  const state = f.newFile ? `<span class="diff-state new">new</span>` : f.deleted ? `<span class="diff-state deleted">deleted</span>` : f.renamed ? `<span class="diff-state" title="${esc(f.oldPath)}">renamed</span>` : "";
  return `<section class="file ${open ? "" : "folded"}" data-lf="${i}">
    <div class="file-h"><button class="fold">${I.chev}</button>
      <span class="diff-file"><span class="diff-file-name">${esc(baseOf(f.path))}</span><span class="diff-file-folder">${esc(dirOf(f.path))}</span></span>${state}
      <span class="diff-stats"><span class="added">+${f.adds}</span><span class="removed">−${f.dels}</span></span></div>
    <div class="file-b">${!open ? "" : f.tooLarge ? `<div class="diff-message">This diff is too large to show here.</div>` : fileBody(f)}</div>
  </section>`;
}

/* ------------------------------------------------------------------ diff */

// Syntax colours and changed words of a file's lines, computed once.
function prepare(f) {
  if (f.html) return;
  const lang = S.settings.syntax ? langFor(f.path) : null;
  f.html = new Array(f.rows.length).fill("");
  const changes = new Array(f.rows.length).fill(null);
  for (const p of splitRows(f.rows)) {
    if (!S.settings.wordDiff || p.l == null || p.r == null || p.l === p.r) continue;
    const wd = wordDiff(f.rows[p.l].s, f.rows[p.r].s);
    if (wd) { changes[p.l] = wd[0]; changes[p.r] = wd[1]; }
  }
  let oldState = {}, newState = {};
  f.rows.forEach((r, i) => {
    if (r.t === "hunk") { oldState = {}; newState = {}; return; }
    let toks;
    if (r.t === "del") ({ toks, state: oldState } = tokenize(r.s, lang, oldState));
    else if (r.t === "add") ({ toks, state: newState } = tokenize(r.s, lang, newState));
    else { ({ toks, state: newState } = tokenize(r.s, lang, newState)); oldState = newState; }
    f.html[i] = paint(r.s, toks, changes[i]);
  });
  const cols = (r) => r.s.replace(/\t/g, " ".repeat(S.settings.tabSize)).length;
  f.maxL = 0; f.maxR = 0;
  for (const r of f.rows) {
    if (r.t === "hunk") continue;
    const n = cols(r);
    if (r.t !== "add") f.maxL = Math.max(f.maxL, n);
    if (r.t !== "del") f.maxR = Math.max(f.maxR, n);
  }
}

// Files are drawn when they come near the screen (an MR of thousands of lines stays light): until then a
// placeholder of about their height. Lines are prepared in idle time ahead of that.
let lazyObserver = null;
function renderChanges() {
  const files = S.mr.files;
  const page = $("#page");
  page.innerHTML = `<div id="diffs" class="${S.settings.wrap ? "wrap" : "nowrap"}">${files.map((f, i) => fileHtml(f, i)).join("") || `<div class="center">No changes.</div>`}<div class="review-end">${files.length ? `End of the changes · ${files.length} files` : ""}</div></div>`;
  bindDiff();
  lazyObserver?.disconnect();
  lazyObserver = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) renderBody(+e.target.closest(".file").dataset.f);
  }, { root: $("#diffs"), rootMargin: "1200px 0px" });
  $$("#diffs .file-b.lazy").forEach((el) => lazyObserver.observe(el));
  prepareInIdle();
  if (S.find.open) renderFindBox();
}

// Octopus draws pages with WebKit, which has no requestIdleCallback.
const idle = window.requestIdleCallback ? (cb) => window.requestIdleCallback(cb) : (cb) => setTimeout(() => { const end = performance.now() + 12; cb({ timeRemaining: () => Math.max(0, end - performance.now()) }); }, 40);

function prepareInIdle() {
  const files = S.mr?.files || [];
  let i = 0;
  const step = (deadline) => {
    while (i < files.length && deadline.timeRemaining() > 4) {
      const f = files[i++];
      if (f.rows.length && !f.tooLarge) prepare(f);
    }
    if (i < files.length) idle(step);
  };
  idle(step);
}

const lineHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--code-line")) || 20;
const estimate = (f) => {
  if (f.tooLarge || !f.rows.length) return 44;
  const n = S.settings.view === "split" && !f.newFile && !f.deleted ? splitRows(f.rows).length : f.rows.length;
  return n * lineHeight() + 8;
};

// Draws a file's lines (once), its notes and the picked lines.
function renderBody(i) {
  const sec = $(`#file-${i}`);
  const body = sec && $(".file-b", sec);
  if (!body || !body.classList.contains("lazy")) return;
  lazyObserver?.unobserve(body);
  body.innerHTML = fileBody(S.mr.files[i], i);
  body.classList.remove("lazy");
  body.style.height = "";
  indexCells(sec);
  bindPanes(sec);
  markThreads(i);
  if (S.sel?.fi === i) paintSel();
  paintFind(i);
}

// Each line's cells by row index, so picking and marking lines never searches the whole file.
function indexCells(sec) {
  const cells = new Map();
  for (const td of sec.querySelectorAll("[data-i]")) {
    const i = +td.dataset.i;
    if (!cells.has(i)) cells.set(i, []);
    cells.get(i).push(td);
  }
  sec._cells = cells;
}
const cellsOf = (fi, i) => $(`#file-${fi}`)?._cells?.get(i) || [];

function fileHtml(f, i) {
  const state = f.newFile ? `<span class="diff-state new">new</span>` : f.deleted ? `<span class="diff-state deleted">deleted</span>` : f.renamed ? `<span class="diff-state" title="${esc(f.oldPath)}">renamed</span>` : "";
  const collapsed = S.collapsed.has(i);
  const viewed = !!S.store.viewed[f.path];
  return `<section class="file ${collapsed ? "folded" : ""} ${viewed ? "viewed" : ""}" id="file-${i}" data-f="${i}">
    <div class="file-h">
      <button class="fold">${I.chev}</button>
      <span class="diff-file"><span class="diff-file-name">${esc(baseOf(f.path))}</span><span class="diff-file-folder">${esc(dirOf(f.path))}</span></span>
      ${state}
      <span class="diff-stats"><span class="added">+${f.adds}</span><span class="removed">−${f.dels}</span></span>
      <span class="spacer"></span>
      <button class="icon-btn ask-file" title="Ask Claude about this file">${I.spark}</button>
      <button class="icon-btn copy-path" title="Copy path">${I.copy}</button>
      <label class="viewed-toggle ${viewed ? "on" : ""}"><input type="checkbox" class="viewed" ${viewed ? "checked" : ""}/>Viewed</label>
    </div>
    <div class="file-b ${collapsed ? "" : "lazy"}" ${collapsed ? "" : `style="height:${estimate(f)}px"`}></div>
  </section>`;
}

/* Lines that don't wrap: the file as columns side by side — line numbers, code (and again for the new side of a
   side-by-side view) — each code column scrolling sideways on its own (the browser's scrolling: nothing to do per
   frame), the two sides of a side-by-side view kept together. Every row has the same height, so the columns line up. */
function columnsHtml(f) {
  const split = S.settings.view === "split" && !f.newFile && !f.deleted;
  const g = gutters(f);
  const hunk = (s, label) => `<div class="r hunk">${label ? hunkLabel(s) : ""}</div>`;
  const widthOf = (n) => `calc(${Math.ceil(n * (PROPORTIONAL.has(S.settings.fontFamily) ? 1.25 : 1))}ch + 40px)`;
  if (!split) {
    let o = "", n = "", c = "";
    f.rows.forEach((r, i) => {
      if (r.t === "hunk") { o += hunk(); n += hunk(); c += hunk(r.s, true); return; }
      o += `<div class="r no o ${r.t}" data-i="${i}" data-k="${i}">${r.o ?? ""}</div>`;
      n += `<div class="r no n ${r.t}" data-i="${i}" data-k="${i}">${r.n ?? ""}</div>`;
      c += `<div class="r code ${r.t}" data-i="${i}" data-k="${i}">${f.html[i] || " "}</div>`;
    });
    return `<div class="diff nw unified">${f.newFile ? "" : `<div class="nw-col gut" style="width:${g.o}">${o}</div>`}${f.deleted ? "" : `<div class="nw-col gut" style="width:${g.n}">${n}</div>`}
      <div class="nw-col code-col first"><div class="nw-in" style="min-width:${widthOf(Math.max(f.maxL, f.maxR))}">${c}</div></div></div>`;
  }
  let lo = "", lc = "", ro = "", rc = "";
  splitRows(f.rows).forEach((p, k) => {
    if (p.hunk != null) { lo += hunk(); ro += hunk(); lc += hunk(f.rows[p.hunk].s, true); rc += hunk(); return; }
    const side = (i, num, code) => {
      if (i == null) return [`<div class="r no void" data-k="${k}"></div>`, `<div class="r code void" data-k="${k}"></div>`];
      const r = f.rows[i];
      const t = r.t === "ctx" ? "" : r.t;
      return [`<div class="r no ${t}" data-i="${i}" data-k="${k}">${num(r) ?? ""}</div>`, `<div class="r code ${t}" data-i="${i}" data-k="${k}">${f.html[i] || " "}</div>`];
    };
    const [a, b] = side(p.l, (r) => r.o);
    const [c, d] = side(p.r, (r) => r.n);
    lo += a; lc += b; ro += c; rc += d;
  });
  return `<div class="diff nw split">
    <div class="nw-col gut" style="width:${g.o}">${lo}</div><div class="nw-col code-col first sync"><div class="nw-in" style="min-width:${widthOf(Math.max(f.maxL, f.maxR))}">${lc}</div></div>
    <div class="nw-col gut" style="width:${g.n}">${ro}</div><div class="nw-col code-col sync"><div class="nw-in" style="min-width:${widthOf(Math.max(f.maxL, f.maxR))}">${rc}</div></div></div>`;
}

// The two code columns of a side-by-side view scroll sideways together: a sideways scroll (trackpad, shift +
// wheel) moves both in the same frame, so neither trails the other; the right one's scrollbar drags the left.
function bindPanes(sec) {
  const cols = $$(".code-col.sync", sec);
  if (cols.length !== 2) return;
  const [left, right] = cols;
  const nw = $(".nw", sec);
  nw.addEventListener("wheel", (e) => {
    let dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if (!dx || Math.abs(dx) < Math.abs(e.shiftKey ? 0 : e.deltaY)) return; // mostly vertical: the page scrolls
    e.preventDefault();
    if (e.deltaMode === 1) dx *= 16;
    const max = Math.max(left.scrollWidth - left.clientWidth, right.scrollWidth - right.clientWidth);
    const x = Math.max(0, Math.min(max, right.scrollLeft + dx));
    right.scrollLeft = x;
    left.scrollLeft = x;
  }, { passive: false });
  right.addEventListener("scroll", () => { if (left.scrollLeft !== right.scrollLeft) left.scrollLeft = right.scrollLeft; }, { passive: true });
}

function fileBody(f) {
  if (f.tooLarge) return `<div class="diff-message">This diff is too large to show here. <a data-url="${esc(S.mr.detail.web_url)}/diffs">Open it in GitLab</a></div>`;
  if (!f.rows.length) return `<div class="diff-message">${f.renamed ? "File renamed without changes." : f.binary ? "Binary file." : "No textual changes."}</div>`;
  prepare(f);
  if (!S.settings.wrap) return columnsHtml(f);
  // A new or deleted file has only one side: inline even in the side-by-side view.
  return S.settings.view === "split" && !f.newFile && !f.deleted ? splitTable(f) : unifiedTable(f);
}

const hunkLabel = (s) => {
  const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@\s?(.*)$/.exec(s);
  return m ? `<span class="hunk-at">@@ −${m[1]} +${m[2]} @@</span> <span class="hunk-ctx">${esc(m[3])}</span>` : esc(s);
};


// Line-number columns as wide as the file's biggest number; a new file has no old numbers, a deleted one no new.
const digits = (n) => String(n || 0).length;
// A lane on the left of the line numbers for the avatars of discussions, as on GitLab: in the first gutter
// shown (inline view), in both (side by side, where a line may be on either side).
const LANE = 22;
const gutter = (n, lane) => `calc(${Math.max(digits(n), 2) + 1}ch + ${14 + (lane ? LANE : 0)}px)`;
function gutters(f) {
  let o = 0, n = 0;
  for (const r of f.rows) { if (r.o > o) o = r.o; if (r.n > n) n = r.n; }
  const split = S.settings.view === "split" && !f.newFile && !f.deleted;
  return { o: f.newFile ? "0px" : gutter(o, true), n: f.deleted ? "0px" : gutter(n, split || f.newFile) };
}

function unifiedTable(f) {
  const g = gutters(f);
  return `<table class="diff unified${f.newFile ? " no-old" : ""}${f.deleted ? " no-new" : ""}" style="--gw:calc(${g.o} + ${g.n})"><colgroup><col style="width:${g.o}"><col style="width:${g.n}"><col></colgroup>${f.rows.map((r, i) => r.t === "hunk"
    ? `<tr class="hunk"><td class="no" colspan="2"></td><td class="code">${hunkLabel(r.s)}</td></tr>`
    : `<tr class="ln ${r.t}"><td class="no o ${r.t}" data-i="${i}">${r.o ?? ""}</td><td class="no n ${r.t}" data-i="${i}">${r.n ?? ""}</td><td class="code ${r.t}" data-i="${i}">${f.html[i] || " "}</td></tr>`).join("")}</table>`;
}

function splitTable(f) {
  const cell = (i, side) => {
    if (i == null) return `<td class="no void"></td><td class="code ${side} void"></td>`;
    const r = f.rows[i];
    const num = side === "l" ? r.o : r.n;
    const t = r.t === "ctx" ? "" : r.t;
    return `<td class="no ${t}" data-i="${i}">${num ?? ""}</td><td class="code ${side} ${t}" data-i="${i}">${f.html[i] || " "}</td>`;
  };
  return `<table class="diff split" style="--gw:${gutters(f).o}"><colgroup><col style="width:${gutters(f).o}"><col><col style="width:${gutters(f).n}"><col></colgroup>${splitRows(f.rows).map((p) => p.hunk != null
    ? `<tr class="hunk"><td class="no"></td><td class="code" colspan="3">${hunkLabel(f.rows[p.hunk].s)}</td></tr>`
    : `<tr class="ln">${cell(p.l, "l")}${cell(p.r, "r")}</tr>`).join("")}</table>`;
}

function scrollToFile(i, rowIdx) {
  const sec = $(`#file-${i}`);
  if (!sec) return;
  if (S.collapsed.has(i)) toggleFile(i);
  $$("#files .file-row").forEach((el) => el.classList.toggle("on", +el.dataset.f === i));
  renderBody(i);
  if (rowIdx != null) {
    const td = cellsOf(i, rowIdx)[0];
    if (td) { td.scrollIntoView({ block: "center" }); return; }
  }
  $("#diffs").scrollTop = sec.offsetTop - 12;
}

function toggleFile(i) {
  const sec = $(`#file-${i}`);
  if (!sec) return;
  const body = $(".file-b", sec);
  if (S.collapsed.has(i)) {
    S.collapsed.delete(i);
    sec.classList.remove("folded");
    body.classList.add("lazy");
    renderBody(i);
  } else {
    S.collapsed.add(i);
    sec.classList.add("folded");
    lazyObserver?.unobserve(body);
    body.classList.remove("lazy");
    body.style.height = "";
    body.innerHTML = "";
    sec._cells = null;
  }
}

let drag = false;
function bindDiff() {
  const diffs = $("#diffs");
  diffs.addEventListener("click", (e) => {
    const sec = e.target.closest(".file");
    if (!sec) return;
    const i = +sec.dataset.f;
    if (e.target.closest(".fold") || (e.target.closest(".file-h") && !e.target.closest("button, label, input"))) return toggleFile(i);
    if (e.target.closest(".ask-file")) { S.sel = { fi: i, a: null, b: null }; return startCompose("ask"); }
    if (e.target.closest(".copy-path")) { octopus.copy(S.mr.files[i].path); octopus.toast("Path copied", "info"); return; }
    const badge = e.target.closest(".tbadge");
    if (badge) return toggleLine(badge.dataset.line);
    const dact = e.target.closest("[data-dact]");
    if (dact) return discussionAct(dact.closest(".dcard"), dact.dataset.dact);
    const a = e.target.closest("a[data-url]");
    if (a) { e.preventDefault(); octopus.openUrl(a.dataset.url); }
  });
  diffs.addEventListener("change", (e) => {
    if (!e.target.classList.contains("viewed")) return;
    const i = +e.target.closest(".file").dataset.f;
    const f = S.mr.files[i];
    if (e.target.checked) { S.store.viewed[f.path] = true; if (S.settings.collapseViewed && !S.collapsed.has(i)) toggleFile(i); }
    else delete S.store.viewed[f.path];
    $(`#file-${i}`).classList.toggle("viewed", e.target.checked);
    e.target.closest("label").classList.toggle("on", e.target.checked);
    saveStore();
    renderLeft();
  });
  // Line numbers: click, drag or shift-click to pick lines.
  diffs.addEventListener("mousedown", (e) => {
    if (e.target.closest(".tbadge")) return;
    const no = e.target.closest(".no[data-i]");
    if (!no || e.button !== 0) return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    const fi = +no.closest(".file").dataset.f;
    const i = +no.dataset.i;
    if (e.shiftKey && S.sel && S.sel.fi === fi && S.sel.a != null) S.sel.b = i;
    else S.sel = { fi, a: i, b: i };
    drag = true;
    paintSel();
  });
  diffs.addEventListener("mouseover", (e) => {
    if (!drag) return;
    const td = e.target.closest("[data-i]");
    if (!td || +td.closest(".file").dataset.f !== S.sel.fi) return;
    S.sel.b = +td.dataset.i;
    paintSel();
  });
  window.onmouseup = () => { drag = false; };
  // Right-click: the code selected with the mouse (or the line under it) gets the menu.
  diffs.addEventListener("contextmenu", (e) => {
    const td = e.target.closest(".file-b [data-i]");
    if (!td) return;
    e.preventDefault();
    const fi = +td.closest(".file").dataset.f;
    const i = +td.dataset.i;
    const text = textSelection(fi);
    if (text) S.sel = text;
    else if (!(S.sel && S.sel.fi === fi && inSel(i))) S.sel = { fi, a: i, b: i };
    paintSel();
    showMenu(e.clientX, e.clientY);
  });
}

const inSel = (i) => { const r = selRange(); return r && i >= r[0] && i <= r[1]; };

// The lines the mouse selection of code covers, in one file: { fi, a, b, text }.
function textSelection(fi) {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const cellOf = (node) => (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.(".file-b [data-i]");
  const a = cellOf(s.anchorNode), b = cellOf(s.focusNode);
  if (!a || !b) return null;
  if (+a.closest(".file").dataset.f !== fi || +b.closest(".file").dataset.f !== fi) return null;
  return { fi, a: +a.dataset.i, b: +b.dataset.i, text: s.toString() };
}

function selRange(sel = S.sel) {
  if (!sel || sel.a == null) return null;
  return [Math.min(sel.a, sel.b), Math.max(sel.a, sel.b)];
}

let painted = [];
function paintSel() {
  for (const td of painted) td.classList.remove("sel");
  painted = [];
  const r = selRange();
  if (!r) return;
  for (let i = r[0]; i <= r[1]; i++) for (const td of cellsOf(S.sel.fi, i)) { td.classList.add("sel"); painted.push(td); }
}

/* ------------------------------------------------------------------ context menu */

function showMenu(x, y) {
  const m = $("#ctxmenu");
  const info = selInfo(S.sel);
  const lines = info?.lineLabel ? `${baseOf(info.f.path)}:${info.lineLabel}` : "";
  const canSuggest = info?.rows?.some((r) => r.t !== "del");
  m.innerHTML = `
    ${lines ? `<div class="menu-h">${esc(lines)}</div>` : ""}
    <button data-m="note">${I.comment}<span>Add comment</span><kbd>C</kbd></button>
    <button data-m="ask">${I.spark}<span>Ask Claude…</span><kbd>A</kbd></button>
    ${canSuggest ? `<button data-m="suggest">${I.edit}<span>Suggest a change…</span><kbd>S</kbd></button>` : ""}
    <button data-m="highlight">${I.mark}<span>Highlight</span><kbd>H</kbd></button>
    <div class="menu-sep"></div>
    <button data-m="copy">${I.copy}<span>Copy</span></button>`;
  m.hidden = false;
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = `${Math.min(x, innerWidth - w - 6)}px`;
  m.style.top = `${Math.min(y, innerHeight - h - 6)}px`;
  $$("button", m).forEach((b) => (b.onclick = () => menuAct(b.dataset.m)));
}
function hideMenu() { $("#ctxmenu").hidden = true; }

function menuAct(act) {
  hideMenu();
  if (!S.sel) return;
  if (act === "copy") {
    const info = selInfo(S.sel);
    octopus.copy(S.sel.text || info.rows.map((r) => r.s).join("\n"));
    octopus.toast("Copied", "info");
    return;
  }
  if (act === "highlight") return addHighlight();
  startCompose(act);
}

async function addHighlight() {
  const t = newThread(selInfo(S.sel));
  t.kind = "highlight";
  S.store.threads.unshift(t);
  window.getSelection()?.removeAllRanges();
  S.sel = null;
  paintSel();
  await saveStore();
  afterThreadsChanged();
}

/* ------------------------------------------------------------------ inline markers */

/* Discussions inside the diff, as on GitLab: the whole discussion under its line, closed by default; the avatar
   on the line number opens or closes the discussions of that line. */
const threadShown = new Map(); // discussion id → open (true) / closed (false); unset: closed
const isShown = (id) => threadShown.get(id) ?? false;

function noteAvatar(name, ai) {
  return ai ? `<span class="d-av ai">${I.spark}</span>` : `<span class="d-av">${esc(initials(name))}</span>`;
}
function noteHtml({ name, user, at, body, ai, sev }) {
  return `<div class="d-note">${noteAvatar(name, ai)}<div class="d-main">
    <div class="d-who"><b>${esc(name)}</b>${user ? `<span class="faint">@${esc(user)}</span>` : ""}${sev ? `<span class="sev sev-${esc(sev)}">${esc(sev)}</span>` : ""}<span class="faint">· ${esc(ago(at))} ago</span></div>
    <div class="md">${md(body || "")}</div></div></div>`;
}
function myDiscussionHtml(t) {
  const me = S.me?.name || "You";
  const notes = t.messages.filter((m) => m.role !== "error").map((m, i) => noteHtml({
    name: m.role === "claude" ? (t.source === "agent" && i === 0 ? "Claude Code reviewer" : "Claude") : t.source === "review" && i === 0 ? "Claude review" : me,
    user: m.role === "me" && !(t.source === "review" && i === 0) ? S.me?.username : "",
    at: m.at, body: m.text, ai: m.role === "claude" || (t.source === "review" && i === 0),
    sev: (t.source === "review" || t.source === "agent") && i === 0 ? t.severity || "low" : "",
  })).join("");
  return `<div class="dcard mine ${t.status === "resolved" ? "resolved" : ""} ${t.id === S.activeThread ? "active" : ""}" data-did="${t.id}">
    <div class="d-bar"><span class="d-kind">${t.source === "agent" ? `Claude Code review${t.decision === "keep" ? " · kept" : t.decision === "discard" ? " · discarded" : ""}` : t.postedUrl ? "Posted to GitLab" : "Your review note · only you see it"}</span><span class="spacer"></span>
      ${t.status === "resolved" ? `<span class="tag">resolved</span>` : ""}
      <button class="icon-btn" data-dact="collapse" title="Hide discussion">${I.close}</button></div>
    ${notes}
    ${t.pending ? `<div class="d-note pending"><span class="spinner"></span> Claude is thinking…</div>` : ""}
    <div class="d-foot"><button class="d-reply" data-dact="open">Reply…</button></div>
  </div>`;
}
function glDiscussionHtml(dsc, resolved) {
  const notes = dsc.notes.filter((x) => !x.system).map((x) => noteHtml({ name: x.author?.name || "", user: x.author?.username, at: x.created_at, body: x.body })).join("");
  return `<div class="dcard gl ${resolved ? "resolved" : ""}" data-gid="${dsc.id}">
    <div class="d-bar"><span class="d-kind">GitLab discussion</span><span class="spacer"></span>
      ${resolved ? `<span class="tag ok">resolved</span>` : ""}
      <a data-url="${esc(S.mr.detail.web_url)}#note_${dsc.notes[0].id}" title="Open in GitLab">${I.ext}</a>
      <button class="icon-btn" data-dact="collapse" title="Hide discussion">${I.close}</button></div>
    ${notes}
    <div class="d-foot"><button class="d-reply" data-dact="open">Reply…</button></div>
  </div>`;
}

function markThreads(only) {
  if (!$("#diffs")) return;
  const scope = only != null ? `#file-${only}` : "#diffs";
  $$(`${scope} .thread-row`).forEach((tr) => { tr._ro?.disconnect(); tr.remove(); });
  $$(`${scope} .tbadge`).forEach((b) => b.remove());
  $$(`${scope} .marked, ${scope} .hl, ${scope} .glmark`).forEach((td) => td.classList.remove("marked", "hl", "glmark"));
  const byRow = new Map(); // "fi:idx" → [{ id, shown, html, name, ai }]
  const add = (fi, idx, d) => { const k = `${fi}:${idx}`; if (!byRow.has(k)) byRow.set(k, []); byRow.get(k).push(d); };
  S.mr.files.forEach((f, fi) => {
    if (only != null && fi !== only) return;
    if (S.collapsed.has(fi) || !$(`#file-${fi}`)?._cells) return;
    for (const t of S.store.threads) {
      if (t.path !== f.path || !t.end) continue;
      if (t.done || t.status === "resolved") continue; // done: the code has changed since, nothing to show on it
      const end = findRow(f, t.end);
      if (end < 0) continue;
      const start = t.start ? findRow(f, t.start) : end;
      const cls = t.kind === "highlight" ? "hl" : "marked";
      for (let i = Math.min(start, end); i <= Math.max(start, end); i++) cellsOf(fi, i).forEach((td) => td.classList.add(cls));
      if (t.kind === "highlight" && !t.messages.length) continue;
      const resolved = t.decision === "discard";
      const ai = isAI(t) || t.messages[0]?.role === "claude";
      add(fi, end, { id: t.id, shown: isShown(t.id, resolved), html: myDiscussionHtml(t), name: ai ? "Claude" : S.me?.name || "You", ai });
    }
    for (const dsc of S.settings.showGitlab ? S.mr.discussions : []) {
      const n = dsc.notes?.[0];
      const p = n?.position;
      if (!p || n.system || (p.new_path !== f.path && p.old_path !== f.path)) continue;
      const idx = f.rows.findIndex((r) => r.t !== "hunk" && (p.new_line ? r.n === p.new_line : r.o === p.old_line));
      if (idx < 0) continue;
      const resolved = dsc.notes.every((x) => !x.resolvable || x.resolved);
      if (resolved && !S.showResolved) continue;
      cellsOf(fi, idx).forEach((td) => td.classList.add("glmark"));
      add(fi, idx, { id: dsc.id, shown: isShown(dsc.id, resolved), html: glDiscussionHtml(dsc, resolved), name: n.author?.name || "" });
    }
  });
  for (const [k, list] of byRow) {
    const [fi, idx] = k.split(":").map(Number);
    const cells = cellsOf(fi, idx);
    const cell = cells[0];
    if (!cell) continue;
    // The avatar on the line number: opens or closes the discussions of this line.
    const open = list.filter((d) => d.shown);
    const badge = document.createElement("button");
    badge.className = `tbadge ${open.length ? "" : "closed"}`;
    badge.dataset.line = k;
    badge.title = `${open.length ? "Hide" : "Show"} ${list.length} discussion${list.length > 1 ? "s" : ""}`;
    badge.innerHTML = `${list[0].ai ? I.spark : esc(initials(list[0].name))}${list.length > 1 ? `<i>${list.length}</i>` : ""}`;
    const no = cells.find((c) => c.classList.contains("no") && c.offsetWidth > 0) || cell;
    no.classList.add("has-badge");
    no.append(badge);
    if (!open.length) continue;
    const html = open.map((d) => d.html).join("");
    const tr = cell.closest("tr");
    if (tr) {
      const row = document.createElement("tr");
      row.className = "thread-row";
      row.innerHTML = `<td colspan="${tr.closest("table").classList.contains("split") ? 4 : 3}"><div class="dlist">${html}</div></td>`;
      let after = tr;
      while (after.nextElementSibling?.classList.contains("thread-row")) after = after.nextElementSibling;
      after.after(row);
      continue;
    }
    // Columns (lines that don't wrap): the discussions in the first code column, a row as high in the others.
    const nw = cell.closest(".nw");
    const rowK = cell.dataset.k;
    let main = null;
    const spacers = [];
    $$(".nw-col", nw).forEach((col) => {
      let after = col.querySelector(`[data-k="${rowK}"]`);
      if (!after) return;
      while (after.nextElementSibling?.classList.contains("thread-row")) after = after.nextElementSibling;
      const row = document.createElement("div");
      row.className = "thread-row";
      if (col.classList.contains("first")) { row.innerHTML = `<div class="dlist">${html}</div>`; main = row; } else spacers.push(row);
      after.after(row);
    });
    if (main) {
      const sync = () => { const h = `${main.offsetHeight}px`; spacers.forEach((r) => (r.style.height = h)); };
      sync();
      main._ro = new ResizeObserver(sync);
      main._ro.observe(main);
    }
  }
}

function toggleLine(key) {
  const [fi, idx] = key.split(":").map(Number);
  const f = S.mr.files[fi];
  const ids = [];
  for (const t of S.store.threads) {
    if (t.path === f.path && t.end && !t.done && t.status !== "resolved" && findRow(f, t.end) === idx && !(t.kind === "highlight" && !t.messages.length)) ids.push([t.id, false]);
  }
  for (const dsc of S.mr.discussions) {
    const p = dsc.notes?.[0]?.position;
    if (!p || (p.new_path !== f.path && p.old_path !== f.path)) continue;
    if (f.rows.findIndex((r) => r.t !== "hunk" && (p.new_line ? r.n === p.new_line : r.o === p.old_line)) === idx) ids.push([dsc.id, dsc.notes.every((x) => !x.resolvable || x.resolved)]);
  }
  const anyOpen = ids.some(([id, res]) => isShown(id, res));
  ids.forEach(([id]) => threadShown.set(id, !anyOpen));
  markThreads(fi);
}

function discussionAct(card, act) {
  const id = card.dataset.did || card.dataset.gid;
  if (act === "collapse") {
    threadShown.set(id, false);
    return markThreads(+card.closest(".file").dataset.f);
  }
  if (act === "open") {
    if (card.dataset.did) {
      focusThread(id);
      setTimeout(() => $(`textarea[data-draft="${id}"]`)?.focus(), 0);
    } else {
      S.sideTab = "gitlab"; S.sideMode = "notes";
      if (!S.sideOpen) setSide(true); else renderSide();
      const el = $(`[data-gl-thread="${id}"]`);
      el?.scrollIntoView({ block: "center" });
      $(`textarea[data-gl-reply="${id}"]`)?.focus();
    }
  }
}

/* ------------------------------------------------------------------ notes panel */

function selInfo(sel) {
  if (!sel || !S.mr?.files) return null;
  const f = S.mr.files[sel.fi];
  const r = selRange(sel);
  if (!r) return { f, rows: [], label: f.path, lineLabel: "" };
  const rows = f.rows.slice(r[0], r[1] + 1).filter((x) => x.t !== "hunk");
  const nums = rows.map((x) => x.n).filter((x) => x != null);
  const olds = rows.map((x) => x.o).filter((x) => x != null);
  const lineLabel = nums.length ? `L${nums[0]}${nums.length > 1 ? `–${nums[nums.length - 1]}` : ""}` : `old L${olds[0]}${olds.length > 1 ? `–${olds[olds.length - 1]}` : ""}`;
  return { f, rows, label: `${f.path}:${lineLabel}`, lineLabel, start: rows[0], end: rows[rows.length - 1], text: sel.text };
}

function startCompose(mode) {
  S.compose = { mode };
  S.sideMode = "notes";
  S.sideOpen = true;
  S.sideTab = "notes";
  saveUi();
  if ($("#app").classList.contains("side-closed")) renderMainKeepScroll();
  renderSide();
  $("#side-b").scrollTop = 0;
  $("#composer-text")?.focus();
}

const MODE = {
  note: { title: "Comment", placeholder: "Write a note for your review…", primary: "note" },
  ask: { title: "Ask Claude", placeholder: "Ask Claude to explain, check or compare… (empty: explain these lines)", primary: "ask" },
  suggest: { title: "Suggest a change", placeholder: "What should change? (empty: Claude proposes an improvement)", primary: "suggest" },
  mr: { title: "Ask about the merge request", placeholder: "Ask Claude about the whole merge request…", primary: "ask" },
};

const isAI = (t) => t.source === "agent" || t.source === "review";
const SEV_RANK = { high: 0, medium: 1, low: 2 };

function renderSide() {
  const side = $("#side");
  if (!S.mr?.detail || !S.store) { side.innerHTML = ""; return; }
  if (S.sideMode === "editor") return renderEditorPanel();
  // A redraw keeps the field being typed in, its caret, and the scroll of the same tab.
  const el = document.activeElement;
  const keep = el && side.contains(el) && el.tagName === "TEXTAREA"
    ? { sel: el.id ? `#${el.id}` : el.dataset.draft ? `textarea[data-draft="${el.dataset.draft}"]` : el.dataset.post ? `textarea[data-post="${el.dataset.post}"]` : el.dataset.glReply ? `textarea[data-gl-reply="${el.dataset.glReply}"]` : null, a: el.selectionStart, b: el.selectionEnd }
    : null;
  const scroll = S.lastSideTab === S.sideTab ? $("#side-b")?.scrollTop : 0;
  S.lastSideTab = S.sideTab;
  // The chat stays at its last message, unless the user scrolled up to read.
  const log = $("#chat-log");
  const logTop = log && !S.chatStick && log.scrollHeight - log.scrollTop - log.clientHeight > 30 ? log.scrollTop : null;
  S.chatStick = false;
  const threads = S.store.threads;
  const mine = threads.filter((t) => !isAI(t));
  const ai = threads.filter(isAI);
  const glThreads = S.mr.discussions.filter((d) => d.notes?.[0] && !d.notes[0].system && d.notes[0].position);
  const glOpen = glThreads.filter((d) => !d.notes.every((x) => !x.resolvable || x.resolved));
  const counts = {
    notes: mine.filter((t) => t.status !== "resolved").length,
    claude: ai.filter((t) => (t.source === "agent" ? !t.decision && !t.done : t.status !== "resolved")).length,
    gitlab: glOpen.length,
  };
  const tab = (k, label, icon = "") => `<button class="${S.sideTab === k ? "on" : ""}" data-st="${k}">${icon}<span>${label}</span>${counts[k] ? `<span class="count">${counts[k]}</span>` : ""}</button>`;
  const busy = S.store.agent && (S.store.agent.expect || AGENT_BUSY.has(S.store.agent.status));
  side.innerHTML = `
    <div class="side-h">
      <span class="side-title">Review notes</span>
      <span class="spacer"></span>
      <button class="icon-btn" id="close-side" title="Close review notes">${I.close}</button>
    </div>
    <div class="side-tabs">${tab("notes", "Mine", I.comment)}${tab("claude", "Claude", busy ? `<span class="spinner tiny"></span>` : I.spark)}${tab("gitlab", "GitLab", I.gitlab)}</div>
    ${S.sideTab === "notes" ? mineToolsHtml(mine) : S.sideTab === "gitlab" ? `<div class="side-tools"><span class="faint">Discussions on the diff</span><span class="spacer"></span>${resolvedToggleHtml(glThreads.length - glOpen.length)}</div>` : ""}
    <div class="side-b" id="side-b">${S.sideTab === "notes" ? `${composerHtml()}${notesListHtml(mine.filter((t) => S.showResolved || t.status !== "resolved"))}`
      : S.sideTab === "claude" ? claudeTabHtml(ai) : glListHtml(glThreads)}</div>
    ${S.sideTab === "claude" ? `${chatHtml()}${applyBarHtml()}` : ""}`;
  bindSide();
  const newLog = $("#chat-log");
  if (newLog) newLog.scrollTop = logTop ?? newLog.scrollHeight;
  if (scroll) $("#side-b").scrollTop = scroll;
  if (keep?.sel) {
    const f = $(keep.sel, side);
    if (f) { f.focus(); try { f.setSelectionRange(keep.a, keep.b); } catch {} }
  }
}

const resolvedToggleHtml = (n, label = "Resolved") => `<label class="resolved-toggle" title="Show ${label.toLowerCase()}"><input type="checkbox" id="show-resolved" ${S.showResolved ? "checked" : ""}/> ${label}${n ? ` ${n}` : ""}</label>`;

function mineToolsHtml(mine) {
  const n = fixableThreads().length;
  return `<div class="side-tools">
    <button class="small ghost" data-act="new-mr" title="Ask Claude about the whole merge request">${I.spark} Ask about the MR</button>
    <span class="spacer"></span>
    ${n ? `<button class="small ghost" id="fix-all" title="Open a Claude Code session in the project with every open note and its lines, to make the changes">${I.edit} Fix all <span class="count">${n}</span></button>` : ""}
    ${resolvedToggleHtml(mine.filter((t) => t.status === "resolved").length, "Done")}
  </div>`;
}

function composerHtml() {
  if (!S.compose) return "";
  const info = S.compose.mode === "mr" ? null : selInfo(S.sel);
  const mode = MODE[S.compose.mode];
  const quote = info?.rows?.length ? info.rows.map((r) => `${{ add: "+", del: "-", ctx: " " }[r.t]} ${r.s}`).join("\n") : "";
  return `<div class="composer">
    <div class="composer-h"><span class="composer-title">${mode.title}</span>${info ? `<span class="loc mono" title="${esc(info.label)}">${esc(baseOf(info.f.path))}${info.lineLabel ? `:${esc(info.lineLabel)}` : ""}</span>` : ""}<span class="spacer"></span><button class="icon-btn" data-act="cancel" title="Cancel (Esc)">${I.close}</button></div>
    ${quote ? `<pre class="quote">${esc(quote)}</pre>` : ""}
    <textarea id="composer-text" rows="3" placeholder="${esc(mode.placeholder)}">${esc(S.composer)}</textarea>
    <div class="actions">
      ${mode.primary === "note" ? `<button class="primary small" data-act="note">Comment</button><button class="small" data-act="ask">${I.spark} Ask Claude</button>`
        : mode.primary === "suggest" ? `<button class="primary small" data-act="suggest">${I.edit} Suggest</button><button class="small" data-act="note">Comment</button>`
        : `<button class="primary small" data-act="ask">${I.spark} Ask Claude</button>${info?.rows?.length ? `<button class="small" data-act="note">Comment</button>` : ""}`}
      <span class="spacer"></span><span class="hint">⌘↵</span>
    </div>
  </div>`;
}

function reviewCardHtml() {
  const r = S.store.review;
  return `<div class="review-card"><div class="review-card-h">${I.spark}<span>Quick review</span><span class="faint">${ago(r.at)} ago</span><span class="spacer"></span><button class="icon-btn" data-act="dismiss-review" title="Dismiss">${I.close}</button></div><div class="md">${md(r.summary || "")}</div></div>`;
}

// Grouped by file, in the order of the diff; the merge request's own first.
function groupByFile(threads) {
  const order = new Map(S.mr.files.map((f, i) => [f.path, i]));
  const groups = new Map();
  for (const t of threads) {
    const k = t.path || "";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const keys = [...groups.keys()].sort((a, b) => (a ? order.get(a) ?? 1e9 : -1) - (b ? order.get(b) ?? 1e9 : -1));
  return keys.map((k) => [k, groups.get(k).sort((a, b) => (a.end?.n ?? a.end?.o ?? 0) - (b.end?.n ?? b.end?.o ?? 0))]);
}
const groupHtml = (k, n) => `<div class="group-h" title="${esc(k)}">${k ? I.file : I.comment}<span class="g-name">${k ? esc(baseOf(k)) : "Merge request"}</span><span class="g-dir">${esc(dirOf(k))}</span><span class="spacer"></span><span class="count">${n}</span></div>`;

function notesListHtml(threads) {
  if (!threads.length) return `<div class="side-empty">${I.comment}<div>No notes yet.</div><div class="faint">Select code in the diff and right-click to comment, ask Claude, or highlight it.</div></div>`;
  return groupByFile(threads).map(([k, list]) => `${groupHtml(k, list.length)}<div class="group-b">${list.map(threadHtml).join("")}</div>`).join("");
}

function threadHtml(t) {
  const open = t.id === S.activeThread;
  const first = t.messages[0];
  const last = [...t.messages].reverse().find((m) => m.role !== "error");
  const bare = t.kind === "highlight" && !t.messages.length;
  const kind = t.kind === "highlight" ? `<span class="kind hl-kind">${I.mark}</span>`
    : t.source === "review" ? `<span class="kind ai">${I.spark}</span>`
    : last?.role === "claude" || t.pending ? `<span class="kind ai">${I.spark}</span>` : `<span class="kind">${I.comment}</span>`;
  const summary = bare ? (t.code?.find((r) => r.s.trim())?.s.trim() || "Highlighted") : (first?.text || "").replace(/\s+/g, " ");
  const who = t.pending ? "Claude is answering…" : bare ? "Highlight" : last?.role === "claude" ? "Claude" : t.source === "review" ? "Quick review" : "You";
  const head = `<div class="thread-h" data-act="toggle">${kind}<div class="t-main">
      <div class="t-top"><span class="line">${esc(t.lineLabel || (t.path ? "" : "MR"))}</span><span class="t-who">${who}${last ? ` · ${ago(last.at)}` : ""}</span><span class="spacer"></span>
        ${t.source === "review" ? `<span class="sev sev-${esc(t.severity || "low")}">${esc(t.severity || "note")}</span>` : ""}
        ${t.pending ? `<span class="spinner tiny"></span>` : t.messages.length > 1 ? `<span class="count" title="${t.messages.length} messages">${I.comment}${t.messages.length}</span>` : ""}${t.postedUrl ? `<span class="tag">posted</span>` : ""}${t.status === "resolved" ? `<span class="tag ok">done</span>` : ""}</div>
      <div class="sum ${bare ? "mono" : ""}">${esc(summary.slice(0, 260))}</div></div></div>`;
  if (!open) return `<div class="thread ${t.status === "resolved" ? "resolved" : ""}" data-thread="${t.id}">${head}<div class="t-done-row"><button class="link" data-act="toggle-resolve" title="${t.status === "resolved" ? "Back to the open notes" : "Archive it: hidden unless Done is ticked"}">${t.status === "resolved" ? "Reopen" : `${I.check} Mark as done`}</button></div></div>`;
  return `<div class="thread open ${t.status === "resolved" ? "resolved" : ""}" data-thread="${t.id}">
    ${head}
    <div class="thread-tools">
      ${t.end ? `<button class="link" data-act="goto">Show in diff</button>` : ""}
      <span class="spacer"></span>
      ${t.postedUrl ? `<a data-url="${esc(t.postedUrl)}">On GitLab ${I.ext}</a>` : ""}
      <button class="link" data-act="toggle-resolve">${t.status === "resolved" ? "Reopen" : "Mark as done"}</button>
      <button class="link danger" data-act="delete">Delete</button>
    </div>
    ${t.code?.length && t.kind === "highlight" ? `<pre class="quote">${esc(t.code.map((r) => r.s).join("\n"))}</pre>` : ""}
    ${t.messages.map((m, i) => `<div class="msg ${m.role}"><div class="who">${m.role === "claude" ? `${I.spark} Claude` : m.role === "error" ? "Error" : t.source === "review" && i === 0 ? `${I.spark} Quick review` : "You"}<span class="faint">${ago(m.at)}</span>${m.role === "claude" ? `<button class="link" data-act="copy" data-m="${i}">Copy</button>` : ""}</div><div class="md">${md(m.text)}</div></div>`).join("")}
    ${t.pending ? `<div class="pending"><span class="spinner"></span> Claude is thinking…</div>` : ""}
    ${t.posting != null ? postEditorHtml(t) : `<div class="reply">
      <textarea data-draft="${t.id}" rows="2" placeholder="${t.messages.length ? "Follow up, or ask Claude…" : "Add a comment…"}">${esc(S.drafts[t.id] || "")}</textarea>
      <div class="actions">
        <button class="small primary" data-act="ask" ${t.pending ? "disabled" : ""}>${I.spark} Ask</button>
        ${t.end && t.code?.some((r) => r.t !== "del") ? `<button class="small" data-act="suggest" ${t.pending ? "disabled" : ""}>Suggest</button>` : ""}
        <button class="small" data-act="note">Comment</button>
        <span class="spacer"></span>
        ${t.messages.length ? `<button class="small ghost" data-act="post" title="Post as a comment on the merge request">Post to GitLab</button>` : ""}
        ${t.path && t.messages.length ? `<button class="small ghost" data-act="fix" title="Open a Claude Code session in the project to make this change">Fix…</button>` : ""}
      </div></div>`}
  </div>`;
}

/* ---- the Claude tab: the reviewer agent, its findings to triage, then apply */

function claudeTabHtml(ai) {
  const all = ai.filter((t) => t.source === "agent");
  const found = all.filter((t) => !t.done);
  const done = all.filter((t) => t.done);
  const legacy = ai.filter((t) => t.source === "review" && (S.showResolved || t.status !== "resolved"));
  const n = { all: found.length, todo: found.filter((t) => !t.decision).length, keep: found.filter((t) => t.decision === "keep").length, discard: found.filter((t) => t.decision === "discard").length, done: done.length };
  const flt = S.claudeFilter;
  const shown = flt === "done" ? [...done] : found.filter((t) => flt === "all" || (flt === "todo" ? !t.decision : t.decision === flt));
  const order = new Map(S.mr.files.map((f, i) => [f.path, i]));
  shown.sort((a, b) => (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3) || (order.get(a.path) ?? 1e9) - (order.get(b.path) ?? 1e9) || (a.end?.n ?? 0) - (b.end?.n ?? 0));
  const chip = (k, label) => `<button class="chip ${flt === k ? "on" : ""}" data-cf="${k}">${label}<span>${n[k]}</span></button>`;
  return `${agentCardHtml(all.length)}
    ${all.length ? `<div class="chips">${chip("all", "All")}${chip("todo", "To decide")}${chip("keep", "Kept")}${chip("discard", "Discarded")}${done.length ? chip("done", "Done") : ""}</div>` : ""}
    ${shown.map(findingHtml).join("") || (all.length ? `<div class="side-empty small"><div class="faint">Nothing here.</div></div>` : "")}
    ${legacy.length || S.store.review ? `<div class="group-h">${I.spark}<span class="g-name">Earlier quick review</span><span class="spacer"></span><span class="count">${legacy.length}</span></div>${S.store.review ? reviewCardHtml() : ""}<div class="group-b">${legacy.map(threadHtml).join("")}</div>` : ""}`;
}

function agentCardHtml(nFindings) {
  const a = S.store.agent;
  const d = S.mr.detail;
  const proj = S.projects.find((p) => p.id === (a?.projectId || mrOctoProject()));
  const live = a?.termId && !["done", "lost", "error"].includes(a.status);
  const sessionBtn = live ? `<button class="small ghost" data-agent="show" title="Show the Claude Code session in the project's terminals">${I.terminal} Session</button>` : "";
  const warn = a?.stalled ? `<div class="ac-warn">${I.warn}<span>Claude Code is waiting for you in the session (a question, or a permission to run a command).</span><button class="link" data-agent="show">Open it</button></div>` : "";
  if (!a || a.status === "done") {
    return `<div class="agent-card idle">
      <div class="ac-h">${I.spark}<b>Claude Code reviewer</b></div>
      <div class="ac-desc">Checks out <span class="mono">${esc(d.source_branch)}</span> in a separate git worktree of ${proj ? `<b>${esc(proj.name)}</b>` : "the project"}, reads the code around the changes and comments here. You keep, discard or discuss each comment; nothing changes until you apply.</div>
      <div class="ac-actions"><button class="small primary" data-agent="start">${I.spark} Start review</button><span class="spacer"></span><button class="link" data-agent="settings">Reviewer profile…</button></div>
    </div>`;
  }
  const busy = { reviewing: "Reviewing", applying: "Applying and committing", pushing: "Pushing", cleaning: "Removing the worktree" }[a.status];
  if (busy) {
    const since = a.status === "reviewing" ? a.startedAt : a.stepAt || a.startedAt;
    return `<div class="agent-card busy">
      <div class="ac-h"><span class="spinner"></span><b>${busy}…</b><span class="faint" id="agent-elapsed">${esc(ago(since))}</span><span class="spacer"></span>${sessionBtn}${a.status === "reviewing" ? `<button class="small ghost" data-agent="stop">Stop</button>` : ""}</div>
      ${warn}
      <div class="ac-activity mono" id="agent-activity">${esc(a.activity || "Starting Claude Code…")}</div>
    </div>`;
  }
  if (a.status === "error" || a.status === "lost") {
    return `<div class="agent-card err">
      <div class="ac-h">${I.warn}<b>${a.status === "lost" ? "The review session is gone" : "Couldn't start Claude Code"}</b></div>
      <div class="ac-desc">${esc(a.error || "")}</div>
      <div class="ac-actions"><button class="small primary" data-agent="start">${I.spark} Start a new review</button></div>
    </div>`;
  }
  if (a.status === "applied" || a.status === "pushed") {
    const c = a.commit || {};
    const tests = String(c.tests || "");
    const tone = /^pass/i.test(tests) ? "success" : /^fail/i.test(tests) ? "error" : "";
    const pushed = a.status === "pushed";
    return `<div class="agent-card ok">
      <div class="ac-h">${I.check}<b title="${pushed ? `Pushed to ${esc(d.source_branch)}` : "Committed in the worktree"}">${pushed ? `Pushed to ${esc(d.source_branch)}` : "Committed in the worktree"}</b>${!pushed && a.unpushed > 1 ? `<span class="faint">${a.unpushed} commits, last</span>` : ""}<span class="mono faint">${esc(String(c.commit || "").slice(0, 8))}</span><span class="spacer"></span>${sessionBtn}</div>
      <div class="ac-commit">${esc(c.subject || "")}</div>
      ${tests ? `<div class="ac-tests ${tone}">Tests: ${esc(tests.slice(0, 400))}</div>` : ""}<div class="ac-meta">${c.files?.length ? `<span class="faint">${c.files.length} file${c.files.length === 1 ? "" : "s"}</span>` : ""}</div>
      ${a.pushError ? `<div class="ac-warn">${I.warn}<span>Push failed: ${esc(a.pushError)}</span></div>` : ""}
      ${c.report ? `<details class="ac-details"><summary>What was done</summary><div class="md">${md(c.report)}</div></details>` : ""}
      ${warn}
      <div class="ac-actions">${pushed
        ? `<button class="small" data-agent="cleanup" title="Remove the worktree and close the session">Remove worktree</button><span class="spacer"></span><button class="small ghost" data-agent="start">New review</button>`
        : `<button class="small primary" data-agent="local" title="Everything that isn't on GitLab yet, compared with origin/${esc(d.source_branch)}">Check the changes</button><button class="small" data-agent="push">Push to ${esc(d.source_branch)}</button>`}</div>
    </div>`;
  }
  if (a.chatOnly) {
    return `<div class="agent-card">
      <div class="ac-h">${I.spark}<b>Claude Code session</b><span class="spacer"></span>${sessionBtn}</div>
      ${warn}
      <div class="ac-actions"><button class="small" data-agent="start">${I.spark} Start review</button></div>
    </div>`;
  }
  // ready: findings to triage
  return `<div class="agent-card">
    <div class="ac-h">${I.spark}<b>Review done</b><span class="faint">${nFindings} comment${nFindings === 1 ? "" : "s"} · ${esc(ago(a.finishedAt || a.startedAt))} ago</span><span class="spacer"></span>${sessionBtn}<button class="icon-btn" data-agent="start" title="Review again (replaces these comments)">${I.refresh}</button></div>
    ${a.summary ? `<details class="ac-details" ${S.summaryOpen ? "open" : ""}><summary>Summary</summary><div class="md">${md(a.summary)}</div></details>` : ""}
    ${warn}
  </div>`;
}

function suggestionHtml(t) {
  const s = t.suggestion;
  if (!s || typeof s.replacement !== "string") return "";
  const before = typeof s.original === "string" ? s.original : t.code.filter((r) => r.t !== "del").map((r) => r.s).join("\n");
  const line = (cls, sign) => (l) => `<div class="sl ${cls}"><span class="sg">${sign}</span>${esc(l) || " "}</div>`;
  const range = s.startLine ? `L${s.startLine}${s.endLine && s.endLine !== s.startLine ? `–${s.endLine}` : ""}` : "";
  return `<div class="sugg">
    <div class="sugg-h">${I.edit}<span>Proposed change</span><span class="faint mono">${range}</span><span class="spacer"></span><button class="link" data-act="copy-sugg">Copy</button></div>
    <div class="sugg-b">${before ? before.split("\n").map(line("del", "−")).join("") : ""}${s.replacement.split("\n").map(line("add", "+")).join("")}</div>
  </div>`;
}

const findingPending = (t) => t.pending || S.store.agent?.expect === `reply:${t.id}`;

function findingHtml(t) {
  const open = t.id === S.activeThread;
  const dec = t.decision;
  const comment = t.messages[0]?.text || "";
  const loc = t.path ? `${baseOf(t.path)}${t.lineLabel ? `:${t.lineLabel.slice(1)}` : ""}` : "";
  const pending = findingPending(t);
  const replies = t.messages.slice(1);
  return `<div class="thread finding ${dec || "todo"} ${open ? "open" : ""} ${t.done ? "done" : ""}" data-thread="${t.id}">
    <div class="f-head" data-act="toggle">
      <span class="sev sev-${esc(t.severity || "low")}">${esc(t.severity || "low")}</span>
      <span class="f-title">${esc(t.title || comment.split("\n")[0].slice(0, 140))}</span>
      ${dec === "keep" ? `<span class="f-dec keep">${I.check}</span>` : dec === "discard" ? `<span class="f-dec discard">${I.close}</span>` : ""}
    </div>
    <div class="f-loc">${t.path ? (t.end ? `<button class="link mono" data-act="goto" title="${esc(t.path)}">${esc(loc)}</button>` : `<span class="mono" title="${esc(t.path)} (not in the diff)">${esc(loc)}</span>`) : ""}
      ${t.category ? `<span>${esc(t.category)}</span>` : ""}${t.suggestion ? `<span>${I.edit} change</span>` : ""}${replies.length ? `<span>${I.comment} ${replies.length}</span>` : ""}</div>
    ${open ? `<div class="f-body md">${md(comment)}</div>${suggestionHtml(t)}
      ${replies.map((m) => `<div class="msg ${m.role}"><div class="who">${m.role === "claude" ? `${I.spark} Claude` : m.role === "error" ? "Error" : "You"}<span class="faint">${ago(m.at)}</span></div><div class="md">${md(m.text)}</div></div>`).join("")}`
      : ""}
    ${pending ? `<div class="pending"><span class="spinner"></span> Claude is answering…</div>` : ""}
    ${open && !pending && t.posting == null ? `<div class="reply">
      <textarea data-draft="${t.id}" rows="2" placeholder="Discuss: ask why, or say how it should change…">${esc(S.drafts[t.id] || "")}</textarea>
      <div class="actions"><button class="small primary" data-act="ask">${I.spark} Send</button><span class="hint">⌘↵ · Claude answers with the repository at hand</span></div></div>` : ""}
    ${t.posting != null ? postEditorHtml(t) : ""}
    <div class="f-actions">
      <button class="small dec-keep ${dec === "keep" ? "on" : ""}" data-act="keep" title="Keep: it goes into the commit">${I.check} Keep</button>
      <button class="small dec-discard ${dec === "discard" ? "on" : ""}" data-act="discard" title="Discard">${I.close} Discard</button>
      ${open ? "" : `<button class="small ghost" data-act="discuss" title="Discuss it with Claude">${I.comment} Discuss</button>`}
      <span class="spacer"></span>
      <button class="small ghost" data-act="post" title="Post it on GitLab as a comment (with a suggestion when there's a change)">Post</button>
      ${open ? "" : `<button class="small ghost" data-act="done" title="${t.done ? "Back to the comments" : "Archive it: listed under Done, left out of Apply"}">${t.done ? "Restore" : `${I.check} Mark as done`}</button>`}
    </div>
  </div>`;
}

/* The general chat with the agent: in its session, or in a new one when there's none. */
const draftKey = () => `chat:${storeKey(S.mr.pid, S.mr.iid)}`;

function chatHtml() {
  const a = S.store.agent;
  const log = S.store.chat || [];
  const pending = a?.expect?.startsWith("chat:");
  const hint = pending ? "" : a?.expect ? "Claude is busy: you can send when it's done" : agentLive(a) ? "⌘↵ · changes are committed, not pushed" : "⌘↵ · opens a session in a worktree";
  const msg = (m) => m.role === "sep" ? `<div class="chat-sep"><span>${esc(m.text)}</span></div>`
    : `<div class="msg ${m.role}"><div class="who">${m.role === "claude" ? `${I.spark} Claude` : m.role === "error" ? "Error" : "You"}<span class="faint">${ago(m.at)}</span></div><div class="md">${md(m.text)}</div>
      ${m.commit ? `<div class="chat-commit">${I.check}<span class="mono">${esc(String(m.commit.commit).slice(0, 8))}</span><span>${esc(m.commit.subject || "")}</span></div>` : ""}
      ${m.resolved ? `<div class="chat-commit">${I.comment}<span>${m.resolved} comment${m.resolved === 1 ? "" : "s"} addressed</span></div>` : ""}</div>`;
  return `<div class="chat">
    <button class="chat-h" id="chat-toggle" title="${S.chatOpen ? "Hide" : "Show"} the messages">${I.chat}<span>Chat with Claude</span>${log.length ? `<span class="chat-chev ${S.chatOpen ? "open" : ""}">${I.chev}</span>` : ""}</button>
    ${S.chatOpen && log.length ? `<div class="chat-log" id="chat-log">${log.map(msg).join("")}</div>` : ""}
    ${pending ? `<div class="pending"><span class="spinner"></span><span class="chat-activity mono" id="agent-activity">${esc(a.activity || "")}</span></div>` : ""}
    <div class="chat-f">
      <textarea id="chat-text" rows="2" placeholder="Ask for changes, to resolve the comments, or anything about the merge request…">${esc(S.drafts[draftKey()] || "")}</textarea>
      <div class="actions"><button class="small primary" id="chat-send" ${a?.expect ? "disabled" : ""}>${I.spark} Send</button><span class="hint">${hint}</span></div>
    </div>
  </div>`;
}

// What Apply would send: kept comments and open notes that aren't in a commit already.
function toApply() {
  const done = S.store.agent?.applied || {};
  return {
    kept: S.store.threads.filter((t) => t.source === "agent" && t.decision === "keep" && !t.done && !done.kept?.includes(t.id)),
    mine: fixableThreads().filter((t) => !done.mine?.includes(t.id)),
  };
}

function applyBarHtml() {
  const a = S.store.agent;
  if (!agentLive(a)) return "";
  const todo = toApply();
  const kept = todo.kept.length;
  const notes = todo.mine.length;
  if (!kept && !notes && (a.status !== "ready" || a.chatOnly)) return "";
  const total = kept + (S.includeMine ? notes : 0);
  const what = [kept ? `${kept} change${kept === 1 ? "" : "s"}` : "", S.includeMine && notes ? `${notes} note${notes === 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ");
  return `<div class="apply-bar">
    ${notes ? `<label class="resolved-toggle" title="Your ${notes} open note${notes === 1 ? "" : "s"} in Mine go into the same commit"><input type="checkbox" id="include-mine" ${S.includeMine ? "checked" : ""}/> + my notes <span class="count">${notes}</span></label>` : `<span class="faint">${kept ? "" : "Keep comments to apply them"}</span>`}
    <span class="spacer"></span>
    <button class="primary small" id="apply" ${total && !a.expect ? "" : "disabled"} title="${what ? `${what}: ` : ""}Claude makes the changes in the worktree, runs the tests and makes one commit. It doesn't push.">${I.check} Apply${total ? ` ${total}` : ""}</button>
  </div>`;
}

function postEditorHtml(t) {
  return `<div class="reply"><div class="hint">Comment to post on GitLab${t.end ? ` on ${esc(baseOf(t.path))}:${esc(t.lineLabel)}` : ""}</div>
    <textarea data-post="${t.id}" rows="7">${esc(t.posting)}</textarea>
    <div class="actions"><button class="primary small" data-act="do-post">Post</button><button class="small ghost" data-act="cancel-post">Cancel</button><span class="spacer"></span><span class="hint">\`\`\`suggestion blocks become GitLab suggestions</span></div></div>`;
}

function glListHtml(list) {
  const shown = list.filter((d) => S.showResolved || !d.notes.every((x) => !x.resolvable || x.resolved));
  if (!shown.length) return `<div class="side-empty">${I.comment}<div>No ${list.length ? "open " : ""}GitLab discussions on the diff.</div></div>`;
  return shown.map(glThreadHtml).join("");
}

function glThreadHtml(d) {
  const n0 = d.notes[0];
  const p = n0.position;
  const loc = p ? `${baseOf(p.new_path)}:${p.new_line ? `L${p.new_line}` : `old L${p.old_line}`}` : "";
  const resolved = d.notes.some((x) => x.resolvable) && d.notes.every((x) => !x.resolvable || x.resolved);
  return `<div class="thread open gl-thread ${resolved ? "resolved" : ""}" data-gl-thread="${d.id}">
    <div class="thread-h">${loc ? `<button class="link line" data-act="gl-goto" data-path="${esc(p.new_path)}" data-new="${p.new_line ?? ""}" data-old="${p.old_line ?? ""}" title="${esc(p.new_path)}">${esc(loc)}</button>` : `<span class="line">Merge request</span>`}
      <span class="spacer"></span>${resolved ? `<span class="tag ok">resolved</span>` : S.store.addressed?.includes(d.id) ? `<span class="tag" title="Claude fixed it in the worktree; still open on GitLab">addressed</span>` : ""}<a data-url="${esc(S.mr.detail.web_url)}#note_${n0.id}" title="Open in GitLab">${I.ext}</a></div>
    ${d.notes.filter((x) => !x.system).map((x) => `<div class="msg"><div class="who">${esc(x.author?.name || "")}<span class="faint">${ago(x.created_at)}</span></div><div class="md">${md(x.body)}</div></div>`).join("")}
    <div class="reply"><textarea data-gl-reply="${d.id}" rows="2" placeholder="Reply on GitLab…"></textarea>
      <div class="actions"><button class="small" data-act="gl-reply">Reply</button><button class="small ghost" data-act="gl-explain" title="Ask Claude about this discussion">${I.spark} Ask Claude</button></div></div>
  </div>`;
}

function bindLinks(root) {
  $$("a[data-url]", root).forEach((a) => (a.onclick = (e) => { e.preventDefault(); octopus.openUrl(a.dataset.url); }));
}

function bindSide() {
  const side = $("#side");
  bindLinks(side);
  $("#close-side").onclick = () => setSide(false);
  $$("[data-agent]", side).forEach((b) => (b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); agentAct(b.dataset.agent); }));
  $$(".chips [data-cf]", side).forEach((b) => (b.onclick = () => { S.claudeFilter = b.dataset.cf; renderSide(); }));
  $("#include-mine")?.addEventListener("change", (e) => { S.includeMine = e.target.checked; renderSide(); });
  $("#apply")?.addEventListener("click", applyAgent);
  $("#chat-toggle")?.addEventListener("click", () => { S.chatOpen = !S.chatOpen; renderSide(); });
  $("#chat-send")?.addEventListener("click", sendChat);
  const chat = $("#chat-text");
  if (chat) {
    chat.oninput = () => (S.drafts[draftKey()] = chat.value);
    chat.onkeydown = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendChat(); } };
  }
  $$(".ac-details", side).forEach((d) => d.addEventListener("toggle", () => { if (d.querySelector("summary")?.textContent === "Summary") S.summaryOpen = d.open; }));
  $("#fix-all")?.addEventListener("click", fixAllInTerminal);
  $$(".side-tabs [data-st]").forEach((b) => (b.onclick = () => { S.sideTab = b.dataset.st; renderSide(); }));
  $("#show-resolved")?.addEventListener("change", (e) => { S.showResolved = e.target.checked; renderSide(); markThreads(); });
  $$("[data-act=new-mr]").forEach((b) => (b.onclick = () => { S.sel = null; paintSel(); startCompose("mr"); }));
  const ta = $("#composer-text");
  if (ta) {
    ta.oninput = () => (S.composer = ta.value);
    ta.onkeydown = (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); composerAct(MODE[S.compose.mode].primary); }
      if (e.key === "Escape") { e.preventDefault(); cancelCompose(); }
    };
  }
  $$(".composer [data-act]").forEach((b) => (b.onclick = () => (b.dataset.act === "cancel" ? cancelCompose() : composerAct(b.dataset.act))));
  $$("[data-act=dismiss-review]").forEach((a) => (a.onclick = () => { S.store.review = null; saveStore(); renderSide(); }));
  $$("textarea[data-draft]").forEach((t) => {
    t.oninput = () => (S.drafts[t.dataset.draft] = t.value);
    t.onkeydown = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); threadAct(t.dataset.draft, "ask"); } };
  });
  $$("textarea[data-post]").forEach((t) => (t.oninput = () => { const th = S.store.threads.find((x) => x.id === t.dataset.post); if (th) th.posting = t.value; }));
  $$(".thread[data-thread] [data-act]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); threadAct(b.closest(".thread").dataset.thread, b.dataset.act, b); }));
  $$(".thread[data-gl-thread] [data-act]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); glAct(b.closest(".thread").dataset.glThread, b.dataset.act, b); }));
}

function cancelCompose() {
  S.compose = null;
  S.composer = "";
  S.sel = null;
  paintSel();
  renderSide();
}

function focusThread(id) {
  S.activeThread = id;
  S.sideMode = "notes";
  const th = S.store.threads.find((x) => x.id === id);
  S.sideTab = th && isAI(th) ? "claude" : "notes";
  if (!S.sideOpen) setSide(true); else renderSide();
  markThreads();
  $(`.thread[data-thread="${id}"]`)?.scrollIntoView({ block: "nearest" });
}

function afterThreadsChanged() {
  renderSide();
  markThreads();
  renderLeft();
  if (S.mr && !S.sideOpen) renderMainKeepScroll();
}

/* The editor's quick settings, in the right column: what changes how the code looks, seen at once. */
function renderEditorPanel() {
  const side = $("#side");
  const item = (label, control) => `<div class="qs-item"><div class="qs-label">${label}</div>${control}</div>`;
  side.innerHTML = `
    <div class="side-h"><span class="side-title">Editor</span><span class="spacer"></span><button class="icon-btn" id="qs-close" title="Close (back to the notes)">${I.close}</button></div>
    <div class="side-b qs" id="qs">
      ${item("Theme", ctl.seg("editorTheme", THEMES))}
      ${item("View", ctl.seg("view", VIEWS))}
      ${item("Font size", ctl.size())}
      ${item("Line spacing", ctl.seg("lineHeight", SPACING))}
      ${item("Font", ctl.font())}
      ${item("Tab width", `${ctl.seg("tabSize", TABS)}<div class="qs-hint">For files indented with tabs; spaces stay as they are.</div>`)}
      <div class="qs-toggles">
        <label class="qs-toggle"><span>Wrap long lines</span>${ctl.toggle("wrap")}</label>
        <label class="qs-toggle"><span>Syntax colours</span>${ctl.toggle("syntax")}</label>
        <label class="qs-toggle"><span>Changed words</span>${ctl.toggle("wordDiff")}</label>
        <label class="qs-toggle"><span>GitLab comments</span>${ctl.toggle("showGitlab")}</label>
      </div>
      <button class="small ghost qs-reset" id="qs-reset">Reset to defaults</button>
      <button class="small ghost qs-more" id="qs-more">${I.gear} All settings…</button>
    </div>`;
  bindSetControls($("#qs"));
  $("#qs-close").onclick = () => toggleEditorPanel(false);
  $("#qs-more").onclick = () => { toggleEditorPanel(false); showSettings(); };
  $("#qs-reset").onclick = async () => {
    for (const k of ["editorTheme", "fontSize", "lineHeight", "fontFamily", "tabSize", "view", "wrap", "syntax", "wordDiff", "showGitlab"]) S.settings[k] = DEFAULTS[k];
    await octopus.storage.set("settings", S.settings);
    applySettings();
    resetPrepared();
    renderMainKeepScroll();
    renderEditorPanel();
  };
}

function toggleEditorPanel(open = S.sideMode !== "editor") {
  if (open) {
    S.sideBefore = S.sideOpen;
    S.sideMode = "editor";
    S.sideOpen = true;
  } else {
    S.sideMode = "notes";
    S.sideOpen = S.sideBefore ?? true;
  }
  renderMainKeepScroll();
  renderSide();
}

/* ------------------------------------------------------------------ threads */

function newThread(info) {
  return {
    id: uid(),
    path: info?.f.path || null,
    oldPath: info?.f.oldPath || null,
    start: info?.start ? { o: info.start.o, n: info.start.n } : null,
    end: info?.end ? { o: info.end.o, n: info.end.n, t: info.end.t } : null,
    lineLabel: info?.lineLabel || "",
    code: info?.rows?.map((r) => ({ t: r.t, o: r.o, n: r.n, s: r.s })) || [],
    quote: info?.text || "",
    messages: [],
    status: "open",
    createdAt: Date.now(),
  };
}

async function composerAct(act) {
  const text = S.composer.trim();
  if (!text && act === "note") return;
  const info = S.compose?.mode === "mr" ? null : selInfo(S.sel);
  const t = newThread(info);
  const userText = text || (act === "suggest" ? "Propose a better version of these lines." : info ? "Explain what this change does and whether anything looks wrong." : "Summarize this merge request and point out the riskiest parts.");
  t.messages.push({ role: "me", text: userText, at: Date.now() });
  S.store.threads.unshift(t);
  S.composer = "";
  S.compose = null;
  S.sel = null;
  S.activeThread = t.id;
  window.getSelection()?.removeAllRanges();
  paintSel();
  await saveStore();
  afterThreadsChanged();
  if (act !== "note") await askClaude(t, userText, act);
}

async function threadAct(id, act, el) {
  const t = S.store.threads.find((x) => x.id === id);
  if (!t) return;
  if (act === "toggle") {
    S.activeThread = S.activeThread === id ? null : id;
    renderSide();
    markThreads();
    if (S.activeThread && t.end) gotoThread(t, true);
    return;
  }
  if (act === "goto") return gotoThread(t);
  if (act === "keep" || act === "discard") {
    t.decision = t.decision === act ? null : act;
    if (S.activeThread === id && t.decision) S.activeThread = null;
    await saveStore(); afterThreadsChanged(); return;
  }
  if (act === "done") {
    t.done = !t.done;
    if (S.activeThread === id) S.activeThread = null;
    if (S.claudeFilter === "done" && !S.store.threads.some((x) => x.source === "agent" && x.done)) S.claudeFilter = "all";
    await saveStore(); afterThreadsChanged(); return;
  }
  if (act === "discuss") { S.activeThread = id; renderSide(); $(`textarea[data-draft="${id}"]`)?.focus(); return; }
  if (act === "copy-sugg") { octopus.copy(t.suggestion?.replacement || ""); octopus.toast("Copied", "info"); return; }
  if (t.source === "agent" && (act === "ask" || act === "suggest" || act === "note")) {
    const text = (S.drafts[id] || "").trim();
    if (!text) return;
    S.drafts[id] = "";
    return discussFinding(t, text);
  }
  if (act === "copy") { octopus.copy(t.messages[+el.dataset.m].text); octopus.toast("Copied", "info"); return; }
  if (act === "delete") {
    S.store.threads = S.store.threads.filter((x) => x !== t);
    await saveStore(); afterThreadsChanged(); return;
  }
  if (act === "toggle-resolve") {
    t.status = t.status === "resolved" ? "open" : "resolved";
    await saveStore(); afterThreadsChanged(); return;
  }
  if (act === "post") { t.posting = composePost(t); renderSide(); $(`textarea[data-post="${t.id}"]`)?.focus(); return; }
  if (act === "cancel-post") { t.posting = null; renderSide(); return; }
  if (act === "do-post") return postToGitLab(t);
  if (act === "fix") return fixInTerminal(t);
  const draft = (S.drafts[id] || "").trim();
  if (act === "note") {
    if (!draft) return;
    t.messages.push({ role: "me", text: draft, at: Date.now() });
    S.drafts[id] = "";
    await saveStore(); afterThreadsChanged(); return;
  }
  if (act === "ask" || act === "suggest") {
    const text = draft || (act === "suggest" ? "Propose a concrete change for these lines." : t.messages.length ? "" : "Explain these lines and whether anything looks wrong.");
    if (!text) return;
    t.messages.push({ role: "me", text, at: Date.now() });
    S.drafts[id] = "";
    await saveStore();
    await askClaude(t, text, act);
  }
}

function gotoThread(t, quiet) {
  if (!t.path) return;
  if (S.tab !== "changes") { S.tab = "changes"; renderLeft(); renderMain(); }
  const fi = S.mr.files.findIndex((f) => f.path === t.path);
  if (fi < 0) return quiet ? null : octopus.toast("That file is no longer in the diff", "error");
  if (S.collapsed.has(fi)) toggleFile(fi);
  const f = S.mr.files[fi];
  const end = t.end ? findRow(f, t.end) : -1;
  scrollToFile(fi, end >= 0 ? end : null);
  const start = t.start ? findRow(f, t.start) : end;
  if (end >= 0) {
    const cells = [];
    for (let i = Math.min(start, end); i <= Math.max(start, end); i++) cells.push(...cellsOf(fi, i));
    cells.forEach((td) => td.classList.add("flash"));
    setTimeout(() => cells.forEach((td) => td.classList.remove("flash")), 1200);
  }
}

async function glAct(id, act, el) {
  const d = S.mr.discussions.find((x) => x.id === id);
  if (!d) return;
  if (act === "gl-goto") {
    if (S.tab !== "changes") { S.tab = "changes"; renderLeft(); renderMain(); }
    const fi = S.mr.files.findIndex((f) => f.path === el.dataset.path);
    if (fi < 0) return;
    if (S.collapsed.has(fi)) toggleFile(fi);
    const f = S.mr.files[fi];
    const idx = f.rows.findIndex((r) => r.t !== "hunk" && (el.dataset.new ? r.n === +el.dataset.new : r.o === +el.dataset.old));
    scrollToFile(fi, idx >= 0 ? idx : null);
    return;
  }
  const ta = $(`textarea[data-gl-reply="${id}"]`);
  const text = ta?.value.trim();
  if (act === "gl-reply") {
    if (!text) return;
    el.disabled = true;
    try {
      const note = await S.gl.reply(S.mr.pid, S.mr.iid, id, text);
      d.notes.push(note);
      renderSide(); markThreads();
      if (S.tab === "overview") renderOverview();
      octopus.toast("Reply posted", "success");
    } catch (e) { el.disabled = false; octopus.toast(e.message, "error"); }
    return;
  }
  if (act === "gl-explain") {
    const n0 = d.notes[0];
    const p = n0.position;
    const f = p ? S.mr.files.find((x) => x.path === p.new_path || x.oldPath === p.old_path) : null;
    let code = [];
    if (f) {
      const idx = f.rows.findIndex((r) => r.t !== "hunk" && (p.new_line ? r.n === p.new_line : r.o === p.old_line));
      if (idx >= 0) code = f.rows.slice(Math.max(0, idx - 3), idx + 1).filter((r) => r.t !== "hunk");
    }
    const end = code[code.length - 1];
    const conv = d.notes.filter((x) => !x.system).map((x) => `**${x.author?.name}**: ${x.body}`).join("\n\n");
    const question = text || "Explain this review discussion: what is the concern, is it valid, and how should it be addressed?";
    const t = {
      ...newThread(null),
      path: f?.path || null, oldPath: f?.oldPath || null,
      start: code[0] ? { o: code[0].o, n: code[0].n } : null,
      end: end ? { o: end.o, n: end.n, t: end.t } : null,
      lineLabel: end ? (end.n != null ? `L${end.n}` : `old L${end.o}`) : "",
      code: code.map((r) => ({ t: r.t, o: r.o, n: r.n, s: r.s })),
      glDiscussion: id,
      messages: [{ role: "me", text: `${question}\n\n> GitLab discussion:\n${conv.split("\n").map((l) => `> ${l}`).join("\n")}`, at: Date.now() }],
    };
    S.store.threads.unshift(t);
    S.activeThread = t.id;
    S.sideTab = "notes";
    await saveStore();
    afterThreadsChanged();
    await askClaude(t, t.messages[0].text, "ask");
  }
}

/* ------------------------------------------------------------------ Claude */

const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}\n… [truncated ${s.length - n} chars]` : s);

async function threadContext(t) {
  const d = S.mr.detail;
  const parts = [
    `Merge request !${d.iid} "${d.title}" in ${d.references?.full || ""}`,
    `Branches: ${d.source_branch} → ${d.target_branch}. Author: ${d.author?.name}.`,
    `Description:\n${clip(d.description || "(none)", 3000)}`,
  ];
  if (t.path) {
    const f = S.mr.files.find((x) => x.path === t.path);
    if (f) {
      parts.push(`File: ${f.path}${f.renamed ? ` (renamed from ${f.oldPath})` : ""}${f.newFile ? " (new file)" : ""}${f.deleted ? " (deleted)" : ""}`);
      parts.push(`Diff of this file:\n\`\`\`diff\n${clip(f.diff, 40000)}\n\`\`\``);
      if (S.settings.fullFile && !f.deleted) {
        try {
          const src = await S.gl.rawFile(S.mr.pid, f.path, d.diff_refs?.head_sha || d.sha);
          parts.push(`Full file at the head of the merge request:\n\`\`\`\n${clip(src, 60000)}\n\`\`\``);
        } catch {}
      }
    }
    if (t.code?.length) {
      parts.push(`The reviewer selected these lines (${t.lineLabel}; "+" added, "-" removed, " " unchanged):\n\`\`\`\n${t.code.map((r) => `${{ add: "+", del: "-", ctx: " " }[r.t]}${String(r.n ?? r.o).padStart(5)} ${r.s}`).join("\n")}\n\`\`\``);
      if (t.quote && t.quote.trim() && t.quote.trim() !== t.code.map((r) => r.s).join("\n").trim()) parts.push(`Within them, the reviewer highlighted exactly: \`${t.quote.trim().slice(0, 500)}\``);
    }
  } else {
    let budget = 90000;
    const diffs = [];
    for (const f of S.mr.files) {
      const chunk = `--- ${f.oldPath}\n+++ ${f.path}\n${f.diff}`;
      if (chunk.length > budget) { diffs.push(`--- ${f.path}: diff omitted (size)`); continue; }
      budget -= chunk.length;
      diffs.push(chunk);
    }
    parts.push(`Full diff of the merge request:\n\`\`\`diff\n${diffs.join("\n")}\n\`\`\``);
  }
  return parts.join("\n\n");
}

function instruction(mode, text) {
  if (mode === "suggest") return `Reviewer's request: ${text}\n\nReply with the replacement for exactly the selected lines (new version, added and unchanged lines only) in a \`\`\`suggestion block, keeping indentation, then one or two lines explaining why.`;
  return `Reviewer's question or comment: ${text}`;
}

async function askClaude(t, text, mode) {
  t.pending = true;
  afterThreadsChanged();
  const opts = { system: SYSTEM, ...(S.settings.model ? { model: S.settings.model } : {}) };
  try {
    let res;
    if (t.session) {
      try { res = await octopus.claude.chat(instruction(mode, text), { ...opts, session: t.session }); } catch { res = null; }
    }
    if (!res) {
      const history = t.messages.slice(0, -1).map((m) => `${m.role === "claude" ? "Claude" : "Reviewer"}: ${m.text}`).join("\n\n");
      const prompt = `${await threadContext(t)}${history ? `\n\nConversation so far:\n${history}` : ""}\n\n${instruction(mode, text)}`;
      res = await octopus.claude.chat(prompt, opts);
    }
    t.session = res.session;
    t.messages.push({ role: "claude", text: res.text, at: Date.now() });
  } catch (e) {
    t.messages.push({ role: "error", text: e.message, at: Date.now() });
  }
  t.pending = false;
  if (S.store?.threads.includes(t)) {
    await saveStore();
    afterThreadsChanged();
  }
}

/* ------------------------------------------------------------------ the reviewer agent */

// Every merge request's store stays the same object while the page lives, so a review that runs while another
// merge request is open still lands in the right place.
const liveStores = new Map(); // storeKey → store
const pollers = new Set();
const AGENT_BUSY = new Set(["reviewing", "applying", "pushing", "cleaning"]);
// Its session is there and can take a message (when `expect` is null).
const agentLive = (a) => !!a?.termId && ["ready", "applied", "pushed"].includes(a.status);
// Nothing reviewed yet, or not any more: the button starts a review.
const canStartReview = (a) => !a || ["done", "error", "lost"].includes(a.status) || (a.chatOnly && a.status === "ready");
const isCurrent = (key) => S.mr?.detail && storeKey(S.mr.pid, S.mr.iid) === key;

function persistStore(key) {
  const st = liveStores.get(key);
  if (!st) return;
  return octopus.storage.set(key, { ...st, threads: st.threads.map(({ pending, posting, ...t }) => t) });
}

function reviewButtonHtml() {
  const a = S.store?.agent;
  const busy = a && AGENT_BUSY.has(a.status);
  const todo = S.store?.threads.filter((t) => t.source === "agent" && !t.decision && !t.done).length || 0;
  const label = busy ? `<span class="spinner"></span> ${a.status === "reviewing" ? "Reviewing…" : "Working…"}`
    : a && a.status !== "done" && a.status !== "error" && a.status !== "lost" ? `${I.spark} Claude review${todo ? ` <span class="count">${todo}</span>` : ""}`
    : `${I.spark} Claude review`;
  const primary = canStartReview(a);
  return `<button class="small ${primary ? "primary" : ""}" id="claude-review" title="${primary ? "Start a Claude Code review of this merge request in a worktree of the project" : "Show the Claude review"}">${label}</button>`;
}
function refreshReviewButton() {
  const b = $("#claude-review");
  if (!b) return;
  b.outerHTML = reviewButtonHtml();
  $("#claude-review").onclick = onReviewButton;
}
function onReviewButton() {
  const a = S.store?.agent;
  if (canStartReview(a)) return openReviewDialog();
  S.sideTab = "claude";
  S.sideMode = "notes";
  if (!S.sideOpen) setSide(true); else renderSide();
}

// Something the user sees changed: redraw what shows it (only if it's the merge request on screen).
function agentChanged(key) {
  if (!isCurrent(key)) return;
  renderSide();
  markThreads();
  refreshReviewButton();
  if (S.inSettings) return;
  if (S.mr.local && S.mr.local.sig !== localSig()) S.mr.local = null;
  refreshLocalTab();
  if (S.tab === "local") hasLocal() ? S.mr.local || renderLocal() : renderMain();
}
function agentActivity(key) {
  if (!isCurrent(key)) return;
  const a = S.store.agent;
  const el = $("#agent-activity");
  if (el) el.textContent = a.activity || "";
  const t = $("#agent-elapsed");
  if (t) t.textContent = ago(a.status === "reviewing" ? a.startedAt : a.stepAt || a.startedAt);
}

function agentLost(store, a, error) {
  if (a.expect?.startsWith("chat:")) (store.chat ||= []).push({ role: "error", text: error, at: Date.now() });
  Object.assign(a, { status: "lost", expect: null, error });
  store.threads.forEach((t) => (t.pending = false));
}

function ensurePoll(key) {
  if (pollers.has(key)) return;
  pollers.add(key);
  setTimeout(() => pollAgent(key), 1200);
}

async function pollAgent(key) {
  const store = liveStores.get(key);
  const a = store?.agent;
  if (!a?.termId || !a.expect) { pollers.delete(key); return; }
  let res;
  try {
    res = await octopus.claude.messages(a.termId, { cursor: a.cursor || 0 });
  } catch (e) {
    pollers.delete(key);
    agentLost(store, a, `The Claude Code session isn't there any more (${e.message}).`);
    await persistStore(key);
    return agentChanged(key);
  }
  const before = a.status;
  if (res.reset) a.buf = "";
  if (res.conversation) a.conversation = res.conversation;
  a.cursor = res.cursor;
  let act = null;
  for (const m of res.messages || []) {
    if (m.kind === "tool") act = `${m.name || "tool"}${m.text ? ` · ${m.text}` : ""}`;
    else if (m.kind === "text") { a.buf = `${a.buf || ""}\n${m.text}`; a.lastText = act = m.text; }
  }
  if (act) a.activity = act.replace(/\s+/g, " ").slice(0, 220);
  let big = false;
  if (res.state === "working") { a.sawWorking = true; if (a.stalled) { a.stalled = false; big = true; } }
  if (handleAgentOutput(key, store, a)) big = true;
  else if (a.expect && (res.state === "waiting" || (a.sawWorking && res.state === "idle"))) {
    // Done with its turn, without the block: a discussion reply is its text; otherwise it needs the user.
    if (a.expect.startsWith("reply:") && res.state === "idle" && a.buf?.trim()) big = finishReply(store, a, { reply: a.buf.trim() });
    else if (a.expect.startsWith("chat:") && res.state === "idle" && a.lastText?.trim()) big = finishChat(store, a, { reply: a.lastText.trim() });
    else if (!a.stalled) { a.stalled = true; big = true; }
  }
  if (res.state === "ended" && a.expect) {
    agentLost(store, a, "The Claude Code session ended.");
    big = true;
  }
  if (big || res.messages?.length) await persistStore(key);
  if (big || a.status !== before) agentChanged(key); else agentActivity(key);
  if (a.expect) setTimeout(() => pollAgent(key), 2500); else pollers.delete(key);
}

function handleAgentOutput(key, store, a) {
  const buf = a.buf || "";
  if (a.expect === "review") {
    const b = extractBlock(buf, "REVIEW_JSON");
    if (!b || !Array.isArray(b.findings)) return false;
    if (isCurrent(key)) addFindings(store, S.mr.files, b); else a.rawReview = b;
    Object.assign(a, { status: "ready", expect: null, buf: "", stalled: false, summary: String(b.summary || ""), finishedAt: Date.now() });
    octopus.toast(`Claude review: ${b.findings.length} comment${b.findings.length === 1 ? "" : "s"} to look at`, "success");
    return true;
  }
  if (a.expect?.startsWith("reply:")) {
    const b = extractBlock(buf, "REPLY_JSON");
    return b ? finishReply(store, a, b) : false;
  }
  if (a.expect?.startsWith("chat:")) {
    const b = extractBlock(buf, "CHAT_JSON");
    return b && String(b.id) === a.expect.slice(5) ? finishChat(store, a, b) : false;
  }
  if (a.expect === "apply") {
    const b = extractBlock(buf, "APPLY_JSON");
    if (!b) return false;
    Object.assign(a, { status: "applied", expect: null, buf: "", stalled: false, commit: b, pushError: null, unpushed: (a.unpushed || 0) + 1, finishedAt: Date.now() });
    const was = a.applied || {}, now = a.applying || {};
    a.applied = { kept: [...(was.kept || []), ...(now.kept || [])], mine: [...(was.mine || []), ...(now.mine || [])] };
    delete a.applying;
    octopus.toast("Changes committed in the worktree", "success");
    return true;
  }
  if (a.expect === "push") {
    const b = extractBlock(buf, "PUSH_JSON");
    if (!b) return false;
    Object.assign(a, { status: b.ok ? "pushed" : "applied", expect: null, buf: "", stalled: false, pushError: b.ok ? null : String(b.output || "rejected") });
    if (b.ok) {
      a.unpushed = 0;
      octopus.toast("Pushed", "success");
      const [, pid, iid] = key.split(":");
      if (isCurrent(key)) setTimeout(() => openMR(+pid || pid, +iid), 1500); // the diff with the new commit
    }
    return true;
  }
  if (a.expect === "cleanup") {
    const b = extractBlock(buf, "CLEANUP_JSON");
    if (!b) return false;
    const term = a.termId;
    Object.assign(a, { status: "done", expect: null, buf: "", stalled: false, termId: null });
    octopus.terminals.close(term).catch(() => {});
    return true;
  }
  return false;
}

function finishReply(store, a, b) {
  const t = store.threads.find((x) => x.id === a.expect.slice(6));
  if (t) {
    t.pending = false;
    t.messages.push({ role: "claude", text: String(b.reply || ""), at: Date.now() });
    if (b.suggestion && typeof b.suggestion === "object" && typeof b.suggestion.replacement === "string") t.suggestion = b.suggestion;
    else if (b.suggestion === null) t.suggestion = null;
  }
  Object.assign(a, { expect: null, buf: "", stalled: false });
  return true;
}

// The comments the chat can resolve, one per line, by an id that comes back in its answer.
function openComments(mr, store) {
  const short = (s) => String(s || "").replace(/\s+/g, " ").slice(0, 500);
  const said = (t) => short(t.messages.filter((m) => m.role !== "error").map((m) => `${m.role === "claude" ? "Claude" : "me"}: ${m.text}`).join(" / "));
  const at = (t) => `${t.path || "whole MR"} ${t.lineLabel || ""}`.trim();
  const applied = store.agent?.applied || {};
  return [
    ...store.threads.filter((t) => t.source === "agent" && !t.done && !applied.kept?.includes(t.id))
      .map((t) => `- F-${t.id}: your review (${t.fid}, ${t.severity}${t.decision ? `, ${t.decision === "keep" ? "kept" : "discarded"}` : ""}), ${at(t)}: ${short(t.title)}. ${said(t)}`),
    ...store.threads.filter((t) => !isAI(t) && t.status !== "resolved" && !applied.mine?.includes(t.id) && t.messages.some((m) => m.role !== "error"))
      .map((t) => `- N-${t.id}: my note, ${at(t)}: ${said(t)}`),
    ...mr.discussions.filter((d) => d.notes?.[0] && !d.notes[0].system && d.notes.some((x) => x.resolvable && !x.resolved) && !store.addressed?.includes(d.id))
      .map((d) => {
        const p = d.notes[0].position;
        return `- G-${d.id}: GitLab, ${p ? `${p.new_path} ${p.new_line ? `L${p.new_line}` : `old L${p.old_line}`}` : "whole MR"}: ${short(d.notes.filter((x) => !x.system).map((x) => `@${x.author?.username}: ${x.body}`).join(" / "))}`;
      }),
  ].slice(0, 80).join("\n");
}

// Marked here only: on GitLab nothing changes.
function markAddressed(store, ids) {
  let n = 0;
  for (const id of new Set(ids.map(String))) {
    const [, kind, ref] = /^([FNG])-(.+)$/.exec(id) || [];
    if (kind === "G" && /^[0-9a-f]+$/i.test(ref)) { (store.addressed ||= []).push(ref); n++; continue; }
    const t = kind && store.threads.find((x) => x.id === ref);
    if (!t) continue;
    if (kind === "F") t.done = true; else t.status = "resolved";
    n++;
  }
  return n;
}

function finishChat(store, a, b) {
  const commit = b.commit && typeof b.commit === "object" && b.commit.commit ? b.commit : null;
  (store.chat ||= []).push({ role: "claude", text: String(b.reply || ""), at: Date.now(), ...(commit ? { commit, resolved: markAddressed(store, Array.isArray(b.resolved) ? b.resolved : []) } : {}) });
  Object.assign(a, { expect: null, buf: "", stalled: false });
  if (commit) {
    Object.assign(a, { status: "applied", commit, pushError: null, unpushed: (a.unpushed || 0) + 1 });
    octopus.toast("Changes committed in the worktree", "success");
  }
  return true;
}

// The agent's findings, as threads pinned to their lines when the lines are in the diff.
function addFindings(store, files, b) {
  store.threads = store.threads.filter((t) => t.source !== "agent");
  b.findings.forEach((fd, k) => {
    const file = String(fd.file || "").replace(/^\.?\//, "");
    const f = files.find((x) => x.path === file) || files.find((x) => file && (x.path.endsWith(`/${file}`) || file.endsWith(`/${x.path}`)));
    const lo = Number(fd.line) || null;
    const hi = Number(fd.endLine) || lo;
    const rows = f && lo ? f.rows.filter((r) => r.t !== "hunk" && r.n != null && r.n >= lo && r.n <= hi) : [];
    const first = rows[0], last = rows[rows.length - 1];
    const sug = fd.suggestion && typeof fd.suggestion === "object" && typeof fd.suggestion.replacement === "string" ? fd.suggestion : null;
    store.threads.push({
      id: uid(), fid: String(fd.id || `f${k + 1}`), source: "agent",
      severity: ["high", "medium", "low"].includes(fd.severity) ? fd.severity : "low",
      category: String(fd.category || ""), title: String(fd.title || ""),
      path: f?.path || file || null, oldPath: f?.oldPath || null,
      start: first ? { o: first.o, n: first.n } : null,
      end: last ? { o: last.o, n: last.n, t: last.t } : null,
      lineLabel: lo ? (hi !== lo ? `L${lo}–${hi}` : `L${lo}`) : "",
      code: rows.map((r) => ({ t: r.t, o: r.o, n: r.n, s: r.s })), quote: "",
      messages: [{ role: "claude", text: String(fd.comment || ""), at: Date.now() }],
      suggestion: sug, decision: null, status: "open", createdAt: Date.now(),
    });
  });
}

// Before a review: what the user wants Claude to know (kept for the next review of this merge request).
function openReviewDialog() {
  if (!S.mr?.detail || $("#review-dialog")) return;
  if (!mrOctoProject()) return octopus.toast("Link this GitLab project to an Octopus project first: pick it in the Project tab", "error");
  const store = S.store;
  const a = store.agent;
  const warns = [
    a?.expect ? "Claude is still working: starting a review stops it." : "",
    a?.unpushed ? "The worktree has commits that aren't pushed: a new review leaves them out." : "",
    store.threads.some((t) => t.source === "agent") ? "The comments of the last review are replaced." : "",
  ].filter(Boolean);
  const dlg = document.createElement("dialog");
  dlg.id = "review-dialog";
  dlg.innerHTML = `
    <div class="rd-h">${I.spark}<b>Claude review</b><span class="faint mono">!${S.mr.iid}</span><span class="spacer"></span><button class="icon-btn" data-rd="cancel" title="Cancel (Esc)">${I.close}</button></div>
    <label for="rd-text">Extra information for Claude <span class="faint">(optional)</span></label>
    <textarea id="rd-text" rows="7" placeholder="Context, what to focus on, what to ignore…">${esc(store.reviewExtra || "")}</textarea>
    ${warns.map((w) => `<div class="ac-warn">${I.warn}<span>${w}</span></div>`).join("")}
    <div class="actions"><span class="hint">⌘↵ to start</span><span class="spacer"></span><button class="small" data-rd="cancel">Cancel</button><button class="small primary" data-rd="start">${I.spark} Start review</button></div>`;
  document.body.append(dlg);
  const ta = $("#rd-text", dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  const start = () => { store.reviewExtra = ta.value.trim(); close(); startAgentReview(store.reviewExtra); };
  $$("[data-rd=cancel]", dlg).forEach((b) => (b.onclick = close));
  $("[data-rd=start]", dlg).onclick = start;
  // The page's own shortcuts stay out of the dialog.
  dlg.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); start(); } };
  dlg.onclose = () => dlg.remove(); // Esc
  dlg.showModal();
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

async function startAgentReview(extra = "") {
  const mr = S.mr;
  if (!mr?.detail) return;
  const d = mr.detail;
  const key = storeKey(mr.pid, mr.iid);
  const store = S.store;
  const projectId = mrOctoProject();
  if (!projectId) return octopus.toast("Link this GitLab project to an Octopus project first: pick it in the Project tab", "error");
  const old = store.agent;
  if (old?.termId && !["done", "error", "lost"].includes(old.status)) octopus.terminals.close(old.termId).catch(() => {});
  const glPath = d.references?.full?.split("!")[0] || String(mr.pid);
  const worktree = old?.worktree || worktreeDir(glPath, d.iid);
  const prof = await loadProfile();
  if (prof.error) octopus.toast(`Using the default profile: ${prof.error}`, "error");
  const profile = prof.text || "";
  const existing = [
    ...store.threads.filter((t) => !isAI(t) && t.status !== "resolved" && t.messages.length).map((t) => `  - ${t.path || "MR"} ${t.lineLabel || ""} (me): ${(t.messages[0].text || "").replace(/\s+/g, " ").slice(0, 160)}`),
    ...mr.discussions.filter((x) => x.notes?.[0] && !x.notes[0].system).map((x) => {
      const n = x.notes[0], p = n.position;
      return `  - ${p ? `${p.new_path} L${p.new_line ?? p.old_line}` : "MR"} (@${n.author?.username}): ${n.body.replace(/\s+/g, " ").slice(0, 160)}`;
    }),
  ].slice(0, 60).join("\n");
  store.threads = store.threads.filter((t) => t.source !== "agent");
  if (store.chat?.length && store.chat.at(-1).role !== "sep") store.chat.push({ role: "sep", text: "New review", at: Date.now() });
  const a = (store.agent = { status: "reviewing", expect: "review", startedAt: Date.now(), projectId, worktree, cursor: 0, buf: "", activity: "Opening a Claude Code session in the project…" });
  S.sideTab = "claude";
  S.claudeFilter = "all";
  S.activeThread = null;
  await persistStore(key);
  if (!S.sideOpen) setSide(true);
  agentChanged(key);
  renderLeft();
  try {
    a.termId = await octopus.claude.open(reviewPrompt({ mr: d, glPath, worktree, profile, settings: S.settings, existing, extra }), { projectId, title: `Review !${d.iid}`, background: true });
  } catch (e) {
    Object.assign(a, { status: "error", expect: null, error: e.message });
  }
  await persistStore(key);
  agentChanged(key);
  if (a.expect) ensurePoll(key);
}

// A message to the agent's session, waiting for the block that answers it.
async function sendToAgent(key, status, expect, text, activity) {
  const a = liveStores.get(key)?.agent;
  if (!a?.termId) return false;
  const prev = a.status;
  Object.assign(a, { status, expect, buf: "", lastText: "", sawWorking: false, stalled: false, activity, stepAt: Date.now() });
  await persistStore(key);
  agentChanged(key);
  try {
    await octopus.claude.send(a.termId, text);
  } catch (e) {
    Object.assign(a, { status: prev, expect: null });
    octopus.toast(e.message, "error");
    await persistStore(key);
    agentChanged(key);
    return false;
  }
  ensurePoll(key);
  return true;
}

async function sendChat() {
  const mr = S.mr, store = S.store, dk = draftKey();
  const key = storeKey(mr.pid, mr.iid);
  const text = (S.drafts[dk] || "").trim();
  if (!text || store.agent?.expect) return;
  const live = agentLive(store.agent);
  if (!live && !mrOctoProject()) return octopus.toast("Link this GitLab project to an Octopus project first: pick it in the Project tab", "error");
  const id = uid();
  const message = { role: "me", text, at: Date.now() };
  (store.chat ||= []).push(message);
  S.drafts[dk] = "";
  S.chatOpen = true;
  S.chatStick = true;
  if (!live) return openChatSession(key, mr, store, id, text);
  if (await sendToAgent(key, store.agent.status, `chat:${id}`, chatPrompt({ id, text, settings: S.settings, items: openComments(mr, store) }), "Thinking…")) return;
  store.chat = store.chat.filter((m) => m !== message);
  S.drafts[dk] ||= text;
  await persistStore(key);
  agentChanged(key);
}

// No session to write to: the one that ended is resumed, with what it knew; otherwise a new one, without a review.
async function openChatSession(key, mr, store, id, text) {
  const d = mr.detail;
  const old = store.agent;
  const resume = old?.status === "lost" ? old.conversation : null;
  const projectId = (resume && old.projectId) || mrOctoProject();
  const glPath = d.references?.full?.split("!")[0] || String(mr.pid);
  const worktree = old?.worktree || worktreeDir(glPath, d.iid);
  const reviewed = old && !old.chatOnly && (old.summary || store.threads.some((t) => t.source === "agent"));
  if (old?.termId) octopus.terminals.close(old.termId).catch(() => {});
  const a = (store.agent = {
    ...old, status: old?.unpushed ? "applied" : "ready", chatOnly: !reviewed, expect: `chat:${id}`, termId: null, error: null,
    projectId, worktree, cursor: 0, buf: "", lastText: "", sawWorking: false, stalled: false,
    startedAt: old?.startedAt || Date.now(), stepAt: Date.now(), activity: "Opening a Claude Code session in the project…",
  });
  await persistStore(key);
  agentChanged(key);
  try {
    const profile = resume ? "" : (await loadProfile()).text || "";
    const prompt = chatStartPrompt({ mr: d, glPath, worktree, profile, resumed: !!resume, id, text, settings: S.settings, items: openComments(mr, store) });
    a.termId = await octopus.claude.open(prompt, { projectId, title: `Review !${d.iid}`, background: true, ...(resume ? { resume } : {}) });
  } catch (e) {
    store.chat.push({ role: "error", text: e.message, at: Date.now() });
    Object.assign(a, { status: "error", expect: null, error: e.message });
  }
  await persistStore(key);
  agentChanged(key);
  if (a.expect) ensurePoll(key);
}

async function discussFinding(t, text) {
  const key = storeKey(S.mr.pid, S.mr.iid);
  const a = S.store.agent;
  t.messages.push({ role: "me", text, at: Date.now() });
  if (!agentLive(a)) {
    // No live session: an answer from the diff alone.
    await saveStore();
    return askClaude(t, text, "ask");
  }
  if (a.expect) { t.messages.pop(); return octopus.toast("Claude is still working on another message", "error"); }
  t.pending = true;
  const ok = await sendToAgent(key, a.status, `reply:${t.id}`, discussPrompt(t, text), "Answering…");
  if (!ok) { t.pending = false; afterThreadsChanged(); }
}

async function applyAgent() {
  const key = storeKey(S.mr.pid, S.mr.iid);
  if (S.store.agent?.expect) return;
  const todo = toApply();
  const kept = todo.kept;
  const mine = S.includeMine ? todo.mine : [];
  const applied = S.store.agent.applied?.kept || [];
  const discarded = S.store.threads.filter((t) => t.source === "agent" && !applied.includes(t.id) && (t.decision !== "keep" || t.done)).map((t) => t.fid);
  if (!kept.length && !mine.length) return;
  S.store.agent.applying = { kept: kept.map((t) => t.id), mine: mine.map((t) => t.id) };
  await sendToAgent(key, "applying", "apply", applyPrompt({ mr: S.mr.detail, kept, discarded, mine, settings: S.settings }), "Sending the changes to apply…");
}

async function agentAct(act) {
  const key = storeKey(S.mr.pid, S.mr.iid);
  const a = S.store.agent;
  if (act === "start") return openReviewDialog();
  if (act === "local") return showLocal();
  if (act === "settings") { S.settingsSection = "agent"; return showSettings(); }
  if (act === "show") return a?.termId && octopus.terminals.reveal(a.termId).catch((e) => octopus.toast(e.message, "error"));
  if (act === "stop") {
    if (a?.termId) octopus.terminals.close(a.termId).catch(() => {});
    Object.assign(a, { status: "done", expect: null, termId: null });
    S.store.threads = S.store.threads.filter((t) => t.source !== "agent");
    await persistStore(key);
    return agentChanged(key);
  }
  if ((act === "push" || act === "cleanup") && a?.expect) return octopus.toast("Claude is still working on another message", "error");
  if (act === "push") return sendToAgent(key, "pushing", "push", pushPrompt(S.mr.detail), "Pushing…");
  if (act === "cleanup") return sendToAgent(key, "cleaning", "cleanup", cleanupPrompt(a.worktree), "Removing the worktree…");
}

/* ------------------------------------------------------------------ GitLab write / fix */

function composePost(t) {
  if (t.source === "agent") {
    let text = t.messages[0]?.text || "";
    const s = t.suggestion;
    if (s && typeof s.replacement === "string" && t.end?.n != null) {
      const above = s.startLine ? t.end.n - s.startLine : t.code.filter((r) => r.t !== "del").length - 1;
      const below = s.endLine ? s.endLine - t.end.n : 0;
      if (above >= 0 && below >= 0) text += `\n\n\`\`\`suggestion:-${above}+${below}\n${s.replacement.replace(/\n$/, "")}\n\`\`\``;
    }
    return text.trim();
  }
  const mine = t.messages.filter((m) => m.role === "me").map((m) => m.text);
  const lastClaude = [...t.messages].reverse().find((m) => m.role === "claude")?.text || "";
  let text = mine[0] || "";
  const sug = /```suggestion[^\n]*\n([\s\S]*?)```/.exec(lastClaude);
  if (sug && t.code?.length) {
    const newLines = t.code.filter((r) => r.t !== "del").length;
    text += `\n\n\`\`\`suggestion:-${Math.max(0, newLines - 1)}+0\n${sug[1].replace(/\n$/, "")}\n\`\`\``;
  } else if (lastClaude && t.source !== "review") {
    text += `\n\n${lastClaude}`;
  }
  if (t.end && t.code && t.code.length > 1) text = `(${t.lineLabel}) ${text}`;
  return text.trim();
}

async function postToGitLab(t) {
  const body = (t.posting || "").trim();
  if (!body) return;
  const refs = S.mr.detail.diff_refs;
  let position = null;
  if (t.end && refs) {
    position = { position_type: "text", base_sha: refs.base_sha, start_sha: refs.start_sha, head_sha: refs.head_sha, old_path: t.oldPath || t.path, new_path: t.path };
    if (t.end.n != null) position.new_line = t.end.n;
    if (t.end.o != null) position.old_line = t.end.o;
  }
  try {
    let dsc;
    try { dsc = await S.gl.createDiscussion(S.mr.pid, S.mr.iid, body, position); }
    catch (e) {
      if (!position) throw e;
      dsc = await S.gl.createDiscussion(S.mr.pid, S.mr.iid, `**${t.path}:${t.lineLabel}**\n\n${body}`, null);
    }
    t.posting = null;
    t.postedUrl = `${S.mr.detail.web_url}#note_${dsc.notes?.[0]?.id}`;
    S.mr.discussions.push(dsc);
    await saveStore();
    afterThreadsChanged();
    octopus.toast("Posted to GitLab", "success");
  } catch (e) {
    octopus.toast(e.message, "error");
  }
}

async function fixInTerminal(t) {
  const d = S.mr.detail;
  const conv = t.messages.filter((m) => m.role !== "error").map((m) => `${m.role === "claude" ? "Claude" : "Reviewer"}: ${m.text}`).join("\n\n");
  const prompt = `Address a code review comment on merge request !${d.iid} "${d.title}" (${d.web_url}).
First make sure you are on the MR branch: git fetch, then check out "${d.source_branch}" (stop and tell me if the working tree has uncommitted changes).
Location: ${t.path}${t.lineLabel ? ` ${t.lineLabel}` : ""}
${t.code?.length ? `Selected code:\n\`\`\`\n${t.code.map((r) => r.s).join("\n")}\n\`\`\`\n` : ""}
Review thread:
${conv}

Make the change, run the relevant tests, and show me the diff. Do not commit or push until I say so.`;
  await openFixSession(prompt, `Review fix !${d.iid}`);
}

// The Octopus project linked to the merge request's GitLab project.
function mrOctoProject() {
  const glPath = S.mr.detail.references?.full?.split("!")[0];
  return S.projects.find((p) => S.mapping[p.id] && S.mapping[p.id] === glPath)?.id || (S.scope === "project" ? S.octoId : null);
}
async function openFixSession(prompt, title) {
  const projectId = mrOctoProject();
  if (!projectId) return octopus.toast("Open this project from the Project tab first, so it is linked to an Octopus project", "error");
  try {
    await octopus.claude.open(prompt, { projectId, title });
  } catch (e) { octopus.toast(e.message, "error"); }
}

// Open notes worth handing to Claude: not resolved, and not a bare highlight.
function fixableThreads() {
  return (S.store?.threads || []).filter((t) => !isAI(t) && t.status !== "resolved" && t.messages.some((m) => m.role !== "error"));
}

async function fixAllInTerminal() {
  const d = S.mr.detail;
  const order = new Map(S.mr.files.map((f, i) => [f.path, i]));
  const list = fixableThreads().sort((a, b) =>
    ((a.path ? order.get(a.path) ?? 1e9 : -1) - (b.path ? order.get(b.path) ?? 1e9 : -1))
    || ((a.end?.n ?? a.end?.o ?? 0) - (b.end?.n ?? b.end?.o ?? 0)));
  if (!list.length) return;
  const notes = list.map((t, i) => {
    const conv = t.messages.filter((m) => m.role !== "error").map((m) => `${m.role === "claude" ? "Claude" : "Reviewer"}: ${m.text}`).join("\n\n");
    const where = t.path ? `${t.path}${t.lineLabel ? ` ${t.lineLabel}` : ""}` : "Whole merge request";
    const code = t.code?.length
      ? `\nSelected lines ("+" added, "-" removed, " " unchanged; line numbers of the new file, of the old one for removed lines):\n\`\`\`\n${t.code.map((r) => `${{ add: "+", del: "-", ctx: " " }[r.t]}${String(r.n ?? r.o).padStart(5)} ${r.s}`).join("\n")}\n\`\`\``
      : "";
    const quote = t.quote?.trim() && t.code?.length && t.quote.trim() !== t.code.map((r) => r.s).join("\n").trim() ? `\nWithin them, the reviewer highlighted exactly: \`${t.quote.trim().slice(0, 500)}\`` : "";
    return `### ${i + 1}. ${where}${t.source === "review" ? ` (Claude review, ${t.severity || "note"})` : ""}${code}${quote}\n\n${conv}`;
  }).join("\n\n---\n\n");
  const prompt = `Address my code review notes on merge request !${d.iid} "${d.title}" (${d.web_url}).
First make sure you are on the MR branch: git fetch, then check out "${d.source_branch}" (stop and tell me if the working tree has uncommitted changes).

There are ${list.length} notes below, each with its file, the lines I selected and the conversation about them. For each one:
1. Check whether the note is right, reading the surrounding code. If you disagree, or it needs a decision from me, say so and skip it.
2. Otherwise make the change.
Then run the relevant tests, and end with a short summary: one line per note (done / skipped and why) and the diff. Do not commit or push until I say so.

${notes}`;
  await openFixSession(prompt, `Review fixes !${d.iid} (${list.length})`);
}

/* ------------------------------------------------------------------ settings */

const SAMPLE = `@@ -12,7 +12,8 @@ class BookingService(
     private val repository: BookingRepository,
-    private val clock: Clock,
+    private val clock: Clock,
+    private val meters: MeterRegistry,
 ) {
-    fun confirm(id: String): Booking {
+    fun confirm(id: String, notify: Boolean = false): Booking {
         val booking = repository.findById(id) ?: throw NotFound(id) // 404
\t\treturn repository.save(booking.copy(confirmedAt = clock.instant()))
     }
`;

/* ------------------------------------------------------------------ settings: sections on the left */

const SET_SECTIONS = [
  ["agent", "Reviewer agent", "spark"],
  ["editor", "Editor", "type"],
  ["review", "Review", "comment"],
  ["claude", "Claude", "chat"],
  ["gitlab", "GitLab", "gitlab"],
];

function showSettings(message) {
  S.inSettings = true;
  if (message) S.settingsSection = "gitlab";
  if (!SET_SECTIONS.some(([k]) => k === S.settingsSection)) S.settingsSection = "agent";
  $("#app").classList.add("side-closed");
  applySettings();
  $("#main").innerHTML = `
    <div class="bar"><span class="bar-title">Settings</span><span class="spacer"></span>${S.me ? `<button class="small primary" id="s-done">Done</button>` : ""}</div>
    <div class="settings-wrap">
      <nav class="set-nav">${SET_SECTIONS.map(([k, label, icon]) => `<button class="${S.settingsSection === k ? "on" : ""} ${k === "agent" ? "featured" : ""}" data-sec="${k}">${I[icon] || ""}<span>${label}</span></button>`).join("")}</nav>
      <div class="settings" id="set-page"></div>
    </div>`;
  $("#s-done")?.addEventListener("click", () => { S.inSettings = false; applySettings(); renderAll(); });
  $$(".set-nav [data-sec]").forEach((b) => (b.onclick = () => {
    S.settingsSection = b.dataset.sec;
    $$(".set-nav [data-sec]").forEach((x) => x.classList.toggle("on", x === b));
    renderSettingsSection();
  }));
  renderSettingsSection(message);
}

function renderSettingsSection(message) {
  const page = $("#set-page");
  if (!page) return;
  const s = S.settings;
  const row = (label, desc, control) => `<div class="set-row"><div class="set-text"><div class="set-label">${label}</div>${desc ? `<div class="set-desc">${desc}</div>` : ""}</div><div class="set-control">${control}</div></div>`;
  const { seg, toggle } = ctl;
  const head = (title, desc) => `<div class="set-head"><div class="set-title">${title}</div>${desc ? `<div class="set-desc">${desc}</div>` : ""}</div>`;
  const sec = S.settingsSection;
  let html = "";
  if (sec === "agent") {
    html = `
      <div class="agent-hero">
        <div class="hero-ic">${I.spark}</div>
        <div class="hero-t">
          <div class="hero-title">Code reviewer agent</div>
          <div class="hero-desc">The Claude Code agent behind <b>Claude review</b>: it checks out the merge request in a worktree of the project, reads the code around the changes and leaves comments in Review notes. What it looks for and how it writes is in its profile, a Markdown file you own.</div>
        </div>
      </div>
      <div class="af-bar" id="af-bar"><span class="spinner"></span><span class="faint">Loading the profile…</span></div>
      <div class="ae" id="ae">
        <div class="ae-h"><span class="ae-tab">${I.edit} Edit</span><span class="spacer"></span><span class="faint" id="ae-state"></span></div>
        <div class="ae-b"><textarea id="ae-text" spellcheck="false" disabled placeholder="Loading…"></textarea></div>
      </div>
      <div class="set-sub">Behaviour</div>
      ${row("Comment from severity", "Lower ones are left out.", seg("reviewMin", [["low", "Low"], ["medium", "Medium"], ["high", "High"]]))}
      ${row("At most", "Comments in one review.", seg("reviewMax", [[10, "10"], [20, "20"], [40, "40"], [0, "Unlimited"]]))}
      ${row("Run the tests", "During the review, and before committing what you apply.", toggle("reviewTests"))}
      <div class="set-sub">Rules of the repository</div>
      <div class="set-note">When the repository has <code>.claude/agents/code-reviewer.md</code>, <code>REVIEW.md</code> or <code>CONTRIBUTING.md</code>, the agent follows them too, and they win when they disagree with this profile: the place for what the whole team shares. This profile is yours, on this Mac.</div>`;
  } else if (sec === "editor") {
    html = `${head("Editor", "How the code of the diff looks. Its theme is independent of Octopus's.")}
      ${row("Theme", "The colours of the code.", seg("editorTheme", THEMES))}
      ${row("View", "Changes in one column, or the old and new version side by side.", seg("view", VIEWS))}
      ${row("Font size", "", ctl.size())}
      ${row("Line spacing", "", seg("lineHeight", SPACING))}
      ${row("Font", "A font installed on the Mac (e.g. JetBrains Mono, Fira Code); empty for Octopus's.", ctl.font())}
      ${row("Tab width", "How wide a tab character is. Files indented with spaces don't change.", seg("tabSize", TABS))}
      ${row("Wrap long lines", "Off: a long line scrolls sideways.", toggle("wrap"))}
      ${row("Syntax colours", "", toggle("syntax"))}
      ${row("Highlight changed words", "Inside a changed line, the words that differ.", toggle("wordDiff"))}
      <div class="set-sub">Preview</div>
      <div id="preview-theme" class="preview-theme"><div class="set-preview" id="preview"></div></div>`;
  } else if (sec === "review") {
    html = `${head("Review", "")}
      ${row("GitLab comments in the diff", "Show the merge request's discussions under their lines (closed: open them from the avatar on the line number).", toggle("showGitlab"))}
      ${row("Fold a file when marked as viewed", "", toggle("collapseViewed"))}`;
  } else if (sec === "claude") {
    html = `${head("Claude", "Questions and suggestions on your notes. The reviewer agent uses the project's Claude Code instead.")}
      ${row("Model", "", seg("model", [["haiku", "Haiku"], ["sonnet", "Sonnet"], ["opus", "Opus"]]))}
      ${row("Give Claude the whole file", "Not only the diff: better answers, slower.", toggle("fullFile"))}`;
  } else {
    html = `${head("GitLab", "")}
      ${message ? `<div class="set-error">${esc(message)}</div>` : ""}
      ${row("URL", "", `<input type="text" id="s-url" value="${esc(s.url)}"/>`)}
      ${row("Access token", `Scope <code>api</code> (or <code>read_api</code> to only read), kept in Octopus's storage for this extension. <a data-url="${esc(s.url)}/-/user_settings/personal_access_tokens">Create one</a>`, `<input type="password" id="s-token" value="${esc(s.token)}" placeholder="glpat-…"/>`)}
      <div class="set-row"><div class="set-text">${S.me ? `<span class="hint">Signed in as ${esc(S.me.username)}</span>` : ""}</div><div class="set-control"><button class="small" id="s-connect">${S.me ? "Reconnect" : "Connect"}</button></div></div>`;
  }
  page.innerHTML = html;
  page.scrollTop = 0;
  bindLinks(page);
  bindSetControls(page, () => renderPreview());
  if (sec === "editor") { applySettings(); renderPreview(); }
  if (sec === "agent") bindAgentEditor();
  $("#s-connect")?.addEventListener("click", async () => {
    S.settings = { ...S.settings, url: $("#s-url").value.trim().replace(/\/+$/, ""), token: $("#s-token").value.trim() };
    await octopus.storage.set("settings", S.settings);
    S.me = null;
    S.inSettings = false;
    applySettings();
    $("#main").innerHTML = `<div class="center"><span class="spinner"></span> Connecting…</div>`;
    connect();
  });
}

/* ---- the reviewer agent's profile: a file kept by the helper (agent-server.py), outside this folder */

const DOCS_PROFILE = "code-review/reviewer-agent.md"; // in a project's documentation folder, to edit it in Octopus
const AGENT_HOST = "http://127.0.0.1:39217"; // as in manifest.json (permissions.http and the helper's command)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function agentApi(path, { method = "GET", body, timeoutMs = 8000 } = {}) {
  const go = () => octopus.http.fetch(`${AGENT_HOST}${path}`, { method, ...(body ? { body } : {}), timeoutMs });
  let res = null;
  try { res = await go(); } catch {
    // Not running: start it (the first time Octopus asks the user to allow it), then wait for it to listen.
    try { await octopus.helpers.start("agent"); } catch (e) { throw new Error(`The profile helper can't start: ${e.message}`); }
    for (let i = 0; i < 20 && !res; i++) { await sleep(250); try { res = await go(); } catch {} }
    if (!res) throw new Error("The profile helper didn't answer (is python3 installed?)");
  }
  let j = null;
  try { j = await res.json(); } catch {}
  // Something else listening on the port answers too: only this helper says it's "code-review".
  if (path === "/agent" && method === "GET" && j?.app !== "code-review") {
    throw new Error(`Another program answers on ${AGENT_HOST.replace("http://", "")}, not the profile helper. Change the port in manifest.json and app.js.`);
  }
  if (!res.ok) throw Object.assign(new Error(j?.error || `Profile helper: HTTP ${res.status}`), { status: res.status });
  return j;
}

// The same, when the helper still running may be the one of an older version, which doesn't know this path.
async function helperApi(path, options) {
  try { return await agentApi(path, options); } catch (e) {
    if (e.status !== 404) throw e;
    await octopus.helpers.stop("agent");
    await sleep(500);
    return agentApi(path, options);
  }
}

// The profile as it is now; the extension's default when the helper isn't there.
async function loadProfile() {
  try {
    const info = await agentApi("/agent");
    // Moving to the file: a profile edited in the earlier version (kept in storage) becomes the file.
    const old = await octopus.storage.get("reviewerProfile");
    if (old) {
      if (info.isDefault) { await agentApi("/agent", { method: "PUT", body: { text: old } }); info.text = old; info.isDefault = false; }
      await octopus.storage.set("reviewerProfile", null);
    }
    return info;
  } catch (e) {
    return { error: e.message, text: (await octopus.storage.get("reviewerProfile")) || (await defaultProfile()) };
  }
}

let aeWatch = 0;
async function bindAgentEditor() {
  clearInterval(aeWatch);
  const ta = $("#ae-text"), st = $("#ae-state"), bar = $("#af-bar");
  if (!ta) return;
  let info = await loadProfile();
  if (!$("#ae-text")) return;
  let dirty = false, timer = 0;
  const home = (p) => (p || "").replace(/^\/Users\/[^/]+/, "~");
  const drawBar = () => {
    if (info.error) {
      bar.innerHTML = `<span class="af-err">${I.warn}<span>${esc(info.error)}</span></span><span class="spacer"></span><button class="small" id="af-retry">Try again</button>`;
      $("#af-retry").onclick = () => bindAgentEditor();
      return;
    }
    // Where the file is: in Octopus's home, or in the documentation folder of a project (Octopus's Documentation).
    const inProject = info.custom ? S.projects.find((p) => info.path.startsWith(`${p.path.replace(/\/+$/, "")}/`)) : null;
    const docsProject = S.projects.find((p) => p.id === (S.octoId || S.workProjectId));
    const where = inProject
      ? `<span class="af-where">${I.folder}<b>${esc(inProject.name)}</b><span class="faint">· Documentation</span></span><span class="mono faint" title="${esc(info.path)}">${esc(info.path.slice(inProject.path.replace(/\/+$/, "").length + 1))}</span>`
      : `<span class="mono" title="${esc(info.path)}">${esc(home(info.path))}</span>`;
    const items = [...(info.editors || []).map((e) => [e.id, e.name]), ["default", "Default app"]];
    bar.innerHTML = `<span class="af-file">${I.file}${where}${info.isDefault ? `<span class="badge">default</span>` : ""}</span>
      <span class="spacer"></span>
      ${info.custom ? `<button class="link" id="af-home" title="Keep the profile in ${esc(home(info.home))} again">Move back</button>` : ""}
      ${docsProject ? `<button class="small primary" data-open="octopus" title="Open it in the Documentation of ${esc(docsProject.name)}">${I.book} Open in Octopus</button>` : ""}
      <div class="af-open-wrap"><button class="small" id="af-open" title="Open it in another editor">Others <span class="pp-chev">▾</span></button>
        <div class="menu af-menu" id="af-menu" hidden>${items.map(([id, label]) => `<button data-open="${esc(id)}">${I.ext}<span>${esc(label)}</span></button>`).join("")}</div></div>
      <button class="icon-btn" id="af-reveal" title="Show in Finder">${I.folder}</button>
      <button class="small ghost" id="af-reset" ${info.isDefault ? "disabled" : ""} title="Replace it with the default profile">Reset</button>`;
    const menu = $("#af-menu");
    const closeMenu = () => { menu.hidden = true; document.removeEventListener("mousedown", outside, true); };
    const outside = (e) => { if (!e.target.closest(".af-open-wrap")) closeMenu(); };
    $("#af-open").onclick = () => { menu.hidden = !menu.hidden; if (!menu.hidden) document.addEventListener("mousedown", outside, true); };
    const open = async (editor) => {
      closeMenu();
      try {
        if (editor === "octopus") return await openInOctopus(docsProject);
        await agentApi("/agent/open", { method: "POST", body: { editor } });
      } catch (e) { octopus.toast(e.message, "error"); }
    };
    $$("[data-open]", bar).forEach((b) => (b.onclick = () => open(b.dataset.open)));
    $("#af-home")?.addEventListener("click", async () => {
      try { info = { ...info, ...(await agentApi("/agent/location", { method: "POST", body: { path: null } })) }; drawBar(); st.textContent = `Back in ${home(info.home)}`; }
      catch (e) { octopus.toast(e.message, "error"); }
    });
    $("#af-reveal").onclick = () => agentApi("/agent/reveal", { method: "POST", body: {} }).catch((e) => octopus.toast(e.message, "error"));
    $("#af-reset").onclick = async () => {
      try { info = { ...info, ...(await agentApi("/agent/reset", { method: "POST", body: {} })) }; ta.value = info.text; dirty = false; drawBar(); st.textContent = "Back to the default profile"; }
      catch (e) { octopus.toast(e.message, "error"); }
    };
  };
  // Octopus's Documentation opens files of a project's documentation folder: the profile moves there (the helper
  // follows it), so what's edited in Octopus is the profile itself.
  const openInOctopus = async (project) => {
    if (!project) throw new Error("Pick a project first");
    const root = `${project.path.replace(/\/+$/, "")}/`;
    let rel;
    if (info.custom && info.path.startsWith(root)) rel = info.path.slice(root.length);
    else {
      if (dirty) { clearTimeout(timer); await agentApi("/agent", { method: "PUT", body: { text: ta.value } }); dirty = false; }
      rel = await octopus.docs.write(DOCS_PROFILE, ta.value, { projectId: project.id, overwrite: true });
      info = { ...info, ...(await agentApi("/agent/location", { method: "POST", body: { path: root + rel } })) };
      drawBar();
      st.textContent = `Moved to the documentation of ${project.name}`;
    }
    await octopus.docs.open(rel, { projectId: project.id });
  };
  ta.value = info.text || "";
  ta.disabled = !!info.error;
  drawBar();
  st.textContent = info.error ? "Read only: the default profile" : "Saved to the file as you type";
  ta.oninput = () => {
    dirty = true;
    st.textContent = "Editing…";
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const r = await agentApi("/agent", { method: "PUT", body: { text: ta.value } });
        info.mtime = r.mtime;
        dirty = false;
        if (info.isDefault) { info.isDefault = false; drawBar(); }
        st.textContent = "Saved · used from the next review";
      } catch (e) { st.textContent = `Not saved: ${e.message}`; }
    }, 600);
  };
  ta.onkeydown = (e) => { if (e.key === "s" && e.metaKey) { e.preventDefault(); ta.oninput(); } };
  if (info.error) return;
  // Edited in Mido (or anywhere else): follow the file while this page is open.
  aeWatch = setInterval(async () => {
    if (!$("#ae-text") || !S.inSettings) return clearInterval(aeWatch);
    let now;
    try { now = await agentApi("/agent"); } catch { return; }
    if (now.mtime === info.mtime) return;
    if (dirty) { st.innerHTML = `Changed in another editor · <button class="link" id="ae-reload">Load it</button>`; $("#ae-reload").onclick = () => { dirty = false; info.mtime = null; }; return; }
    info = now;
    ta.value = now.text;
    drawBar();
    st.textContent = "Updated from the file";
  }, 2000);
}

// A small diff drawn with the current settings, to see them.
function renderPreview() {
  const box = $("#preview");
  if (!box) return;
  const f = normalizeFile({ old_path: "BookingService.kt", new_path: "BookingService.kt", diff: SAMPLE });
  prepare(f);
  box.innerHTML = `<div class="set-preview-h">Preview</div><div id="preview-diffs" class="${S.settings.wrap ? "wrap" : "nowrap"}"><div class="file"><div class="file-b">${S.settings.view === "split" ? splitTable(f) : unifiedTable(f)}</div></div></div>`;
}

/* ------------------------------------------------------------------ search in the changes */

// Every match in the lines of the diff (old and new), counted in the order of the files and their lines.
const MAX_HITS = 5000;
function findHits() {
  const F = S.find;
  const sig = `${F.q}\u0000${F.cs}\u0000${F.rx}`;
  if (F.files === S.mr?.files && F.sig === sig) return F.hits;
  F.files = S.mr?.files || null;
  F.sig = sig;
  F.hits = [];
  F.byFile = new Map();
  F.cur = -1;
  const re = findRe();
  if (!re || !F.files) return F.hits;
  F.files.forEach((f, fi) => {
    if (f.tooLarge) return;
    f.rows.forEach((r, i) => {
      if (r.t === "hunk" || !r.s) return;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(r.s)) && F.hits.length < MAX_HITS) {
        if (!m[0].length) { re.lastIndex++; continue; } // a pattern that matches nothing (^, a*) marks nothing
        const h = { k: F.hits.length, fi, i, at: m.index, len: m[0].length };
        F.hits.push(h);
        if (!F.byFile.has(fi)) F.byFile.set(fi, new Map());
        const rows = F.byFile.get(fi);
        if (!rows.has(i)) rows.set(i, []);
        rows.get(i).push(h);
      }
    });
  });
  return F.hits;
}

// The search as a RegExp: the text as it is, or (.*) a regular expression; null when there's none or it's invalid.
function findRe() {
  const { q, cs, rx } = S.find;
  S.find.bad = false;
  if (!q) return null;
  try {
    return new RegExp(rx ? q : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), cs ? "g" : "gi");
  } catch {
    S.find.bad = true;
    return null;
  }
}

// Marks the matches in the drawn lines of a file (all files when `only` is null).
function paintFind(only = null) {
  const scope = only != null ? $(`#file-${only}`) : $("#diffs");
  if (!scope) return;
  $$("mark.fh", scope).forEach((m) => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
  const hits = findHits();
  if (!hits.length) return;
  const re = findRe();
  for (const [fi, rows] of S.find.byFile) {
    if (only != null && fi !== only) continue;
    if (!$(`#file-${fi}`)?._cells) continue;
    for (const [i, list] of rows) {
      for (const cell of cellsOf(fi, i)) {
        if (!cell.classList.contains("code")) continue;
        // The matches in what the cell shows, paired in order with those found in the line.
        const text = cell.textContent;
        const found = [];
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text)) && found.length < list.length) {
          if (!m[0].length) { re.lastIndex++; continue; }
          found.push([m.index, m.index + m[0].length]);
        }
        for (let n = found.length - 1; n >= 0; n--) wrapText(cell, found[n][0], found[n][1], list[n].k);
      }
    }
  }
  markCurrent(false);
}

function wrapText(cell, start, end, k) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let pos = 0, node;
  while ((node = walker.nextNode())) { nodes.push([node, pos]); pos += node.data.length; }
  for (let n = nodes.length - 1; n >= 0; n--) {
    let [t, at] = nodes[n];
    const a = Math.max(start, at), b = Math.min(end, at + t.data.length);
    if (a >= b) continue;
    if (b - at < t.data.length) t.splitText(b - at);
    if (a - at > 0) t = t.splitText(a - at);
    const mark = document.createElement("mark");
    mark.className = "fh";
    mark.dataset.k = k;
    t.replaceWith(mark);
    mark.append(t);
  }
}

function markCurrent(scroll) {
  $$("#diffs mark.fh.cur").forEach((m) => m.classList.remove("cur"));
  $$(".fr-line.cur").forEach((m) => m.classList.remove("cur"));
  const k = S.find.cur;
  if (k < 0) return;
  const marks = $$(`#diffs mark.fh[data-k="${k}"]`);
  marks.forEach((m) => m.classList.add("cur"));
  const h = S.find.hits[k];
  const row = h && $(`.fr-line[data-f="${h.fi}"][data-i="${h.i}"]`);
  if (row) { row.classList.add("cur"); if (scroll) row.scrollIntoView({ block: "nearest" }); }
  if (scroll && marks.length) (marks.find((m) => m.offsetParent) || marks[0]).scrollIntoView({ block: "center", inline: "nearest" });
}

function gotoHit(k) {
  const h = S.find.hits[k];
  if (!h) return;
  S.find.cur = k;
  if (S.collapsed.has(h.fi)) toggleFile(h.fi);
  renderBody(h.fi);
  $$("#files .file-row").forEach((el) => el.classList.toggle("on", +el.dataset.f === h.fi));
  const cell = cellsOf(h.fi, h.i).find((c) => c.classList.contains("code"));
  if (!$(`#diffs mark.fh[data-k="${k}"]`) && cell) cell.scrollIntoView({ block: "center" });
  markCurrent(true);
  updateFindCount();
}

function stepFind(dir) {
  const hits = findHits();
  if (!hits.length) return;
  let k = S.find.cur;
  if (k < 0) k = dir > 0 ? firstHitInView() : firstHitInView() - 1;
  else k += dir;
  gotoHit((k + hits.length) % hits.length);
}

// The first match from the file at the top of the diff on.
function firstHitInView() {
  const diffs = $("#diffs");
  if (!diffs) return 0;
  const top = diffs.scrollTop;
  const fi = $$("#diffs > .file").find((sec) => sec.offsetTop + sec.offsetHeight > top)?.dataset.f;
  const k = S.find.hits.findIndex((h) => h.fi >= +(fi ?? 0));
  return k < 0 ? 0 : k;
}

let findTimer = null;
function setFindQuery(q, { jump = false } = {}) {
  S.find.q = q;
  clearTimeout(findTimer);
  findTimer = setTimeout(() => {
    findHits();
    paintFind();
    refreshFindLeft();
    updateFindCount();
    if (jump && S.find.hits.length) gotoHit(firstHitInView());
  }, 120);
}

// The results in the left column, grouped by file: the lines that match, the match marked.
function findResultsHtml() {
  const hits = findHits();
  const files = S.mr.files;
  if (S.find.bad) return `<div class="fr-empty find-bad">Invalid regular expression.</div>`;
  const re = findRe();
  const byName = files.map((f, fi) => fi).filter((fi) => { re.lastIndex = 0; return !S.find.byFile.has(fi) && re.test(files[fi].path); });
  if (!hits.length && !byName.length) return `<div class="fr-empty faint">No matches in the changes.</div>`;
  let shown = 0;
  const LIMIT = 600;
  const out = [`<div class="fr-sum faint">${hits.length >= MAX_HITS ? `${MAX_HITS}+` : hits.length} match${hits.length === 1 ? "" : "es"} in ${S.find.byFile.size} file${S.find.byFile.size === 1 ? "" : "s"}</div>`];
  for (const [fi, rows] of S.find.byFile) {
    const f = files[fi];
    const n = [...rows.values()].reduce((a, l) => a + l.length, 0);
    out.push(`<div class="fr-file" data-f="${fi}" title="${esc(f.path)}"><span class="letter ${fileLetter(f)}">${fileLetter(f)}</span><span class="file-name">${esc(baseOf(f.path))}</span><span class="file-dir">${esc(dirOf(f.path))}</span><span class="spacer"></span><span class="count">${n}</span></div>`);
    for (const [i, list] of rows) {
      if (shown++ >= LIMIT) break;
      const r = f.rows[i];
      out.push(`<div class="fr-line ${r.t}" data-k="${list[0].k}" data-f="${fi}" data-i="${i}"><span class="fr-no">${r.n ?? r.o ?? ""}</span><span class="fr-sign">${r.t === "add" ? "+" : r.t === "del" ? "−" : ""}</span><span class="fr-txt">${snippet(r.s, list)}</span></div>`);
    }
  }
  if (shown > LIMIT) out.push(`<div class="fr-empty faint">Only the first ${LIMIT} lines are listed: use ⌘F to go through them all.</div>`);
  for (const fi of byName) {
    const f = files[fi];
    out.push(`<div class="fr-file" data-f="${fi}" title="${esc(f.path)}"><span class="letter ${fileLetter(f)}">${fileLetter(f)}</span><span class="file-name">${esc(baseOf(f.path))}</span><span class="file-dir">${esc(dirOf(f.path))}</span><span class="spacer"></span><span class="faint">name</span></div>`);
  }
  return out.join("");
}

// The line around its first match, the matches marked.
function snippet(s, list) {
  const lead = s.length - s.trimStart().length;
  const from = Math.max(lead, list[0].at - 40);
  const to = Math.min(s.length, from + 240);
  let out = from > lead ? "…" : "", pos = from;
  for (const h of list) {
    if (h.at < pos || h.at >= to) continue;
    out += esc(s.slice(pos, h.at)) + `<mark>${esc(s.slice(h.at, h.at + h.len))}</mark>`;
    pos = h.at + h.len;
  }
  return out + esc(s.slice(pos, to));
}

function refreshFindLeft() {
  const box = $("#files");
  const input = $("#find-left");
  if (input && input.value !== S.find.q) input.value = S.find.q;
  if (!box) return;
  box.innerHTML = S.find.q ? findResultsHtml() : filesHtml();
  bindFiles();
  markCurrent(false);
}

// Match case (Aa) and regular expression (.*): beside both fields, the same for both.
const findTogglesHtml = (w) => `<span class="find-tg"><button class="icon-btn find-opt ${S.find.cs ? "on" : ""}" data-fopt="cs" id="${w}-cs" title="Match case">Aa</button><button class="icon-btn find-opt ${S.find.rx ? "on" : ""}" data-fopt="rx" id="${w}-rx" title="Use regular expression">.*</button></span>`;

function bindFindOpts(root) {
  $$("[data-fopt]", root).forEach((b) => (b.onclick = (e) => {
    e.preventDefault();
    const k = b.dataset.fopt;
    S.find[k] = !S.find[k];
    $$(`[data-fopt="${k}"]`).forEach((x) => x.classList.toggle("on", S.find[k]));
    setFindQuery(S.find.q);
    syncFindBox();
  }));
}

function bindFindLeft() {
  const input = $("#find-left");
  if (!input) return;
  bindFindOpts(input.parentElement);
  input.oninput = () => { setFindQuery(input.value); syncFindBox(); };
  input.onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); if (S.tab !== "changes") { S.tab = "changes"; renderLeft(); renderMain(); } stepFind(e.shiftKey ? -1 : 1); }
    if (e.key === "Escape" && input.value) { e.preventDefault(); e.stopPropagation(); closeFind(); }
  };
}
/* The ⌘F box over the diff, as in an editor: Enter / ⇧Enter (⌘G / ⇧⌘G) to go through the matches. */
function renderFindBox() {
  const page = $("#page");
  if (!page) return;
  let box = $("#findbox");
  if (!box) {
    box = document.createElement("div");
    box.id = "findbox";
    box.className = "findbox";
    box.innerHTML = `<span class="find-ico">${I.search}</span>
      <input id="find-q" type="text" placeholder="Find in changes" spellcheck="false" autocomplete="off" />
      <span class="find-count" id="find-count"></span>
      ${findTogglesHtml("b")}
      <button class="icon-btn" id="find-prev" title="Previous match (⇧Enter)">${I.up}</button>
      <button class="icon-btn" id="find-next" title="Next match (Enter)">${I.down}</button>
      <button class="icon-btn" id="find-close" title="Close (Esc)">${I.close}</button>`;
    page.append(box);
    const q = $("#find-q", box);
    q.oninput = () => { setFindQuery(q.value, { jump: true }); };
    q.onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFind(); }
    };
    $("#find-prev", box).onclick = () => stepFind(-1);
    $("#find-next", box).onclick = () => stepFind(1);
    $("#find-close", box).onclick = closeFind;
    bindFindOpts(box);
  }
  syncFindBox();
}

function syncFindBox() {
  const q = $("#find-q");
  if (!q) return;
  if (q.value !== S.find.q) q.value = S.find.q;
  updateFindCount();
}

function updateFindCount() {
  const el = $("#find-count");
  if (!el) return;
  const n = S.find.q ? findHits().length : 0;
  if (S.find.q) findRe(); // sets `bad`
  el.textContent = !S.find.q ? "" : S.find.bad ? "Invalid" : !n ? "No results" : `${S.find.cur >= 0 ? S.find.cur + 1 : "?"} of ${n >= MAX_HITS ? `${MAX_HITS}+` : n}`;
  el.classList.toggle("none", !!S.find.q && !n);
}

function openFind() {
  if (S.tab !== "changes") { S.tab = "changes"; saveUi(); renderLeft(); renderMain(); }
  // The selected text, on one line, becomes what to look for.
  const sel = String(window.getSelection() || "").trim();
  if (sel && !sel.includes("\n") && sel.length < 200 && !document.activeElement?.closest?.("input, textarea")) {
    S.find.q = sel;
    findHits(); paintFind(); refreshFindLeft();
  }
  S.find.open = true;
  renderFindBox();
  const q = $("#find-q");
  q?.focus();
  q?.select();
}

function closeFind() {
  clearTimeout(findTimer);
  S.find.open = false;
  S.find.q = "";
  S.find.cur = -1;
  $("#findbox")?.remove();
  findHits();
  paintFind();
  refreshFindLeft();
}

/* ------------------------------------------------------------------ static bindings */

function bindStatic() {
  bindPicker();
  $$("#scope button").forEach((b) => (b.onclick = () => { S.scope = b.dataset.scope; renderScope(); saveUi(); if (S.gl) loadList(); }));
  $("#refresh").onclick = async () => { if (!S.gl) return; S.mrExtra.clear(); await loadList(); };
  $("#settings-btn").onclick = () => showSettings();
  $("#mr-filter").oninput = (e) => { S.filter = e.target.value; renderList(); };
  $("#mr-sort").value = S.mrSort;
  $("#mr-sort").onchange = (e) => { S.mrSort = e.target.value; saveUi(); renderList(); };
  document.addEventListener("mousedown", (e) => {
    if (!e.target.closest("#ctxmenu")) hideMenu();
    // A click anywhere else drops the picked lines; not while writing about them, nor on a line number
    // (that picks again) or in the menu.
    if (e.button !== 0 || !S.sel || S.compose) return;
    if (e.target.closest(".no[data-i], #ctxmenu")) return;
    S.sel = null;
    paintSel();
  });
  window.addEventListener("blur", hideMenu);
  document.addEventListener("scroll", (e) => { hideMenu(); if (fp && !e.target.closest?.("#fontmenu")) closeFontPicker(); }, true);
  document.addEventListener("mousedown", (e) => { if (fp && !e.target.closest("#fontmenu, [data-fp]")) closeFontPicker(); });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "f" && S.mr?.detail && !S.inSettings) {
      e.preventDefault();
      return openFind(e.shiftKey);
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g" && S.find.q && S.mr?.detail) {
      e.preventDefault();
      return stepFind(e.shiftKey ? -1 : 1);
    }
    if (!$("#ctxmenu").hidden) {
      const map = { c: "note", a: "ask", s: "suggest", h: "highlight" };
      const k = e.key.toLowerCase();
      if (e.key === "Escape") { hideMenu(); return; }
      if (map[k] && $(`#ctxmenu [data-m="${map[k]}"]`)) { e.preventDefault(); menuAct(map[k]); }
      return;
    }
    if (e.target.closest("input, textarea")) return;
    if (e.key === "Escape" && S.sel) { S.sel = null; paintSel(); }
  });
}

/* ------------------------------------------------------------------ boot */

const ctx = await octopus.ready();
// Only the projects the user imported: not Octopus's own Extensions project (the extensions' folder).
const isImported = (p) => p.path && !/\/\.[^/]*octopus[^/]*\/extensions\/?$/i.test(p.path);
S.projects = (ctx.projects || (await octopus.projects.list())).filter(isImported);
S.workProjectId = ctx.workProjectId;
S.settings = { ...DEFAULTS, ...((await octopus.storage.get("settings")) || {}) };
if (!S.settings.v2) { S.settings.wrap = false; S.settings.v2 = true; octopus.storage.set("settings", S.settings); } // wrap became off by default
S.mapping = (await octopus.storage.get("mapping")) || {};
const ui = (await octopus.storage.get("ui")) || {};
const has = (id) => S.projects.some((p) => p.id === id);
S.octoId = [ui.octoId, S.workProjectId].find(has) ?? S.projects[0]?.id ?? null;
S.scope = ui.scope || "project";
S.tab = ui.tab || "changes";
S.sideOpen = ui.sideOpen ?? true;
S.mrSort = ui.mrSort || "updated";
S.botsOpen = !!ui.botsOpen;
if (Number.isFinite(ui.leftW)) S.leftW = ui.leftW;
if (Number.isFinite(ui.sideW)) S.sideW = ui.sideW;
applyWidths();
bindResizers();

applySettings();
renderScope();
bindStatic();
await connect();
if (S.gl && ui.mr) {
  await openMR(ui.mr.pid, ui.mr.iid);
  if (ui.scrollTop && $("#diffs")) $("#diffs").scrollTop = ui.scrollTop;
}
octopus.on("visible", (shown) => { if (!shown) saveUi(); });
