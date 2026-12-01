import { GitLab } from "./gitlab.js";
import { normalizeFile, splitRows, findRow, wordDiff } from "./diff.js";
import { md, esc } from "./md.js";
import { langFor, tokenize, paint } from "./highlight.js";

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
  notes: `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M10 2.5v11"/></svg>`,
};

const DEFAULTS = {
  url: "https://gitlab.lastminute.com", token: "", model: "sonnet", fullFile: true,
  // the editor
  editorTheme: "auto", fontSize: 12.5, lineHeight: "normal", fontFamily: "", tabSize: 4,
  view: "unified", fileTree: false, wrap: false, syntax: true, wordDiff: true, showGitlab: true, collapseViewed: true,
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
  const main = $("#main");
  main.classList.toggle("ed-light", s.editorTheme === "light");
  main.classList.toggle("ed-dark", s.editorTheme === "dark");
  main.classList.toggle("ed-gitlab", s.editorTheme === "gitlab");
}

// Settings that change how lines are drawn: computed again.
function resetPrepared() { for (const f of S.mr?.files || []) delete f.html; }

// Settings that need the diff drawn again (the others are CSS variables, applied at once).
const REDRAW = new Set(["view", "wrap", "syntax", "wordDiff", "showGitlab", "tabSize", "fontFamily"]);

async function setSetting(key, value) {
  S.settings[key] = value;
  await octopus.storage.set("settings", S.settings);
  applySettings();
  if (key === "syntax" || key === "wordDiff" || key === "tabSize") resetPrepared();
  if (REDRAW.has(key) && !S.inSettings && S.mr?.files && S.tab === "changes") renderMainKeepScroll();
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
  sideTab: "notes",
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
    S.store = { threads: [], viewed: {}, review: null, ...(store || {}) };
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
  const back = `<button class="back" id="back">${I.back}<span>Merge requests</span></button>`;
  if (!S.mr.detail) { el.innerHTML = `<div class="side-top">${back}</div>`; $("#back").onclick = closeMR; return; }
  const d = S.mr.detail;
  const files = S.mr.files;
  const viewed = files.filter((f) => S.store.viewed[f.path]).length;
  const adds = files.reduce((a, f) => a + f.adds, 0), dels = files.reduce((a, f) => a + f.dels, 0);
  const pipe = d.head_pipeline || d.pipeline;
  const pipeTone = pipe ? ({ success: "ok", failed: "bad", running: "run", pending: "run" }[pipe.status] || "") : "";
  const counts = threadCountsByFile();
  const total = S.store.threads.filter((t) => t.status !== "resolved").length;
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
    <div class="section-h"><span>Files</span><span class="spacer"></span>${total ? `<span class="faint" title="Open notes">${I.comment} ${total}</span>` : ""}
      <span class="files-mode">
        <button class="icon-btn ${S.settings.fileTree ? "" : "on"}" data-ftree="0" title="View as list">${I.list}</button>
        <button class="icon-btn ${S.settings.fileTree ? "on" : ""}" data-ftree="1" title="View as tree">${I.tree}</button>
      </span>
    </div>
    <div class="files ${S.settings.fileTree ? "tree" : ""}" id="files">
      ${S.settings.fileTree ? fileTreeHtml(files, counts) : files.map((f, i) => fileRowHtml(f, i, counts)).join("")}
    </div>
    <div class="keys">Select code or drag line numbers, then <b>right-click</b> to comment, ask Claude or highlight.</div>`;
  $("#back").onclick = closeMR;
  $("#open-gl").onclick = () => octopus.openUrl(d.web_url);
  $$(".file-row", el).forEach((r) => (r.onclick = () => {
    if (S.tab !== "changes") { S.tab = "changes"; renderLeft(); renderMain(); }
    scrollToFile(+r.dataset.f);
  }));
  $$("[data-ftree]", el).forEach((b) => (b.onclick = async () => {
    S.settings.fileTree = b.dataset.ftree === "1";
    renderLeft();
    await octopus.storage.set("settings", S.settings);
  }));
  $$(".dir-row", el).forEach((r) => (r.onclick = () => {
    const p = r.dataset.dir;
    S.treeClosed.has(p) ? S.treeClosed.delete(p) : S.treeClosed.add(p);
    const scroll = $("#files").scrollTop;
    renderLeft();
    $("#files").scrollTop = scroll;
  }));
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
  for (const t of S.store?.threads || []) if (t.path && t.status !== "resolved") c[t.path] = (c[t.path] || 0) + 1;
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
  const total = S.store.threads.filter((t) => t.status !== "resolved").length;
  main.innerHTML = `
    <div class="bar">
      <div class="tabs">${[["overview", "Overview"], ["commits", "Commits", S.mr.commits?.length], ["changes", "Changes", S.mr.files?.length]].map(([k, l, n]) => `<button class="tab ${S.tab === k ? "on" : ""}" data-tab="${k}">${l}${n ? `<span class="tab-count">${n}</span>` : ""}</button>`).join("")}</div>
      <span class="spacer"></span>
      <button class="small ${S.reviewing ? "" : "primary"}" id="claude-review" ${S.reviewing ? "disabled" : ""}>${S.reviewing ? `<span class="spinner"></span> Reviewing…` : `${I.spark} Claude review`}</button>
      ${S.tab === "changes" ? `
        <div class="seg small"><button data-view="unified" class="${S.settings.view === "unified" ? "on" : ""}">Inline</button><button data-view="split" class="${S.settings.view === "split" ? "on" : ""}">Side by side</button></div>
        <button class="icon-btn ${S.settings.wrap ? "on" : ""}" id="wrap" title="${S.settings.wrap ? "Long lines wrap (click: scroll sideways)" : "Wrap long lines"}">${I.wrap}</button>` : ""}
      <button class="icon-btn ${S.sideMode === "editor" ? "on" : ""}" id="bar-editor" title="Editor appearance: theme, font, spacing">${I.type}</button>
      <button class="icon-btn" id="bar-settings" title="Settings">${I.gear}</button>
      ${S.sideOpen ? "" : `<button class="ghost small" id="open-side" title="Show review notes">${I.notes} Notes${total ? ` <span class="count">${total}</span>` : ""}</button>`}
    </div>
    <div class="page" id="page"></div>`;
  $$(".bar .tab", main).forEach((b) => (b.onclick = () => { if (S.tab === b.dataset.tab) return; S.tab = b.dataset.tab; saveUi(); renderLeft(); renderMain(); }));
  $("#claude-review").onclick = runClaudeReview;
  $("#open-side")?.addEventListener("click", () => setSide(true));
  $("#bar-settings").onclick = () => showSettings();
  $("#bar-editor").onclick = () => toggleEditorPanel();
  $("#wrap")?.addEventListener("click", () => setSetting("wrap", !S.settings.wrap));
  $$(".bar [data-view]").forEach((b) => (b.onclick = () => {
    S.settings.view = b.dataset.view;
    octopus.storage.set("settings", S.settings);
    renderMainKeepScroll();
  }));
  if (S.tab === "overview") renderOverview();
  else if (S.tab === "commits") renderCommits();
  else renderChanges();
}

function renderMainKeepScroll() {
  const top = $("#diffs")?.scrollTop;
  renderMain();
  if (top != null && $("#diffs")) $("#diffs").scrollTop = top;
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
const gutter = (n) => `calc(${Math.max(digits(n), 2) + 1}ch + 14px)`;
function gutters(f) {
  let o = 0, n = 0;
  for (const r of f.rows) { if (r.o > o) o = r.o; if (r.n > n) n = r.n; }
  return { o: f.newFile ? "0px" : gutter(o), n: f.deleted ? "0px" : gutter(n) };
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
    const pin = e.target.closest(".pin");
    if (pin) {
      if (pin.dataset.thread) focusThread(pin.dataset.thread);
      else if (pin.dataset.gl) { S.sideTab = "gitlab"; setSide(true); $(`[data-gl-thread="${pin.dataset.gl}"]`)?.scrollIntoView({ block: "center" }); }
      return;
    }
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

function markThreads(only) {
  if (!$("#diffs")) return;
  const scope = only != null ? `#file-${only}` : "#diffs";
  $$(`${scope} .thread-row`).forEach((tr) => tr.remove());
  $$(`${scope} .marked, ${scope} .hl`).forEach((td) => td.classList.remove("marked", "hl"));
  const byRow = new Map();
  const add = (fi, idx, html) => { const k = `${fi}:${idx}`; if (!byRow.has(k)) byRow.set(k, []); byRow.get(k).push(html); };
  S.mr.files.forEach((f, fi) => {
    if (only != null && fi !== only) return;
    if (S.collapsed.has(fi) || !$(`#file-${fi}`)?._cells) return;
    for (const t of S.store.threads) {
      if (t.path !== f.path || !t.end) continue;
      if (t.status === "resolved" && !S.showResolved) continue;
      const end = findRow(f, t.end);
      if (end < 0) continue;
      const start = t.start ? findRow(f, t.start) : end;
      const cls = t.kind === "highlight" ? "hl" : "marked";
      for (let i = Math.min(start, end); i <= Math.max(start, end); i++) cellsOf(fi, i).forEach((td) => td.classList.add(cls));
      if (t.kind === "highlight" && !t.messages.length) continue;
      const last = [...t.messages].reverse().find((m) => m.role !== "error");
      const ai = last?.role === "claude" || t.source === "review";
      const who = t.pending ? "Claude…" : last?.role === "claude" ? "Claude" : t.source === "review" ? "Claude review" : "You";
      add(fi, end, `<div class="pin ${t.status === "resolved" ? "resolved" : ""} ${t.id === S.activeThread ? "active" : ""}" data-thread="${t.id}"><span class="who ${ai ? "ai" : ""}">${who}</span><span class="txt">${esc((last?.text || "").replace(/\s+/g, " ").slice(0, 220))}</span>${t.messages.length > 1 ? `<span class="faint">${t.messages.length}</span>` : ""}${t.postedUrl ? `<span class="tag">posted</span>` : ""}</div>`);
    }
    for (const dsc of S.settings.showGitlab ? S.mr.discussions : []) {
      const n = dsc.notes?.[0];
      const p = n?.position;
      if (!p || n.system || (p.new_path !== f.path && p.old_path !== f.path)) continue;
      const idx = f.rows.findIndex((r) => r.t !== "hunk" && (p.new_line ? r.n === p.new_line : r.o === p.old_line));
      if (idx < 0) continue;
      const resolved = dsc.notes.every((x) => !x.resolvable || x.resolved);
      if (resolved && !S.showResolved) continue;
      add(fi, idx, `<div class="pin gl ${resolved ? "resolved" : ""}" data-gl="${dsc.id}"><span class="who">${esc(n.author?.name || "")}</span><span class="txt">${esc(n.body.replace(/\s+/g, " ").slice(0, 220))}</span>${dsc.notes.length > 1 ? `<span class="faint">+${dsc.notes.length - 1}</span>` : ""}</div>`);
    }
  });
  for (const [k, list] of byRow) {
    const [fi, idx] = k.split(":");
    const cell = cellsOf(+fi, +idx)[0];
    if (!cell) continue;
    const tr = cell.closest("tr");
    if (tr) {
      const row = document.createElement("tr");
      row.className = "thread-row";
      row.innerHTML = `<td colspan="${tr.closest("table").classList.contains("split") ? 4 : 3}">${list.join("")}</td>`;
      let after = tr;
      while (after.nextElementSibling?.classList.contains("thread-row")) after = after.nextElementSibling;
      after.after(row);
      continue;
    }
    // Columns (lines that don't wrap): a row of the same height in every column, the notes in the first code one.
    const nw = cell.closest(".nw");
    const rowK = cell.dataset.k;
    const h = 10 + list.length * 30;
    $$(".nw-col", nw).forEach((col) => {
      let after = col.querySelector(`[data-k="${rowK}"]`);
      if (!after) return;
      while (after.nextElementSibling?.classList.contains("thread-row")) after = after.nextElementSibling;
      const row = document.createElement("div");
      row.className = "thread-row";
      row.style.height = `${h}px`;
      if (col.classList.contains("first")) row.innerHTML = `<div class="pins">${list.join("")}</div>`;
      after.after(row);
    });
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

function renderSide() {
  const side = $("#side");
  if (!S.mr?.detail || !S.store) { side.innerHTML = ""; return; }
  if (S.sideMode === "editor") return renderEditorPanel();
  const mine = S.store.threads.filter((t) => S.showResolved || t.status !== "resolved");
  const resolvedCount = S.store.threads.filter((t) => t.status === "resolved").length;
  const glThreads = S.mr.discussions.filter((d) => d.notes?.[0] && !d.notes[0].system && d.notes[0].position);
  const glOpen = glThreads.filter((d) => !d.notes.every((x) => !x.resolvable || x.resolved));
  side.innerHTML = `
    <div class="side-h">
      <span class="side-title">Review notes</span>
      <span class="spacer"></span>
      <button class="icon-btn" id="close-side" title="Close review notes">${I.close}</button>
    </div>
    <div class="side-tabs">
      <button class="${S.sideTab === "notes" ? "on" : ""}" data-st="notes">Mine <span class="count">${S.store.threads.filter((t) => t.status !== "resolved").length}</span></button>
      <button class="${S.sideTab === "gitlab" ? "on" : ""}" data-st="gitlab">GitLab <span class="count">${glOpen.length}</span></button>
      <span class="spacer"></span>
      <label class="resolved-toggle" title="Show resolved notes"><input type="checkbox" id="show-resolved" ${S.showResolved ? "checked" : ""}/> Resolved${resolvedCount && S.sideTab === "notes" ? ` (${resolvedCount})` : ""}</label>
    </div>
    <div class="side-b" id="side-b">
      ${S.sideTab === "notes" ? `${composerHtml()}${S.store.review ? reviewCardHtml() : ""}${notesListHtml(mine)}` : glListHtml(glThreads)}
    </div>`;
  bindSide();
}

function composerHtml() {
  if (!S.compose) return `<button class="new-q" data-act="new-mr">${I.spark}<span>Ask Claude about the whole merge request</span></button>`;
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
  return `<div class="review-card"><div class="review-card-h">${I.spark}<span>Claude review</span><span class="faint">${ago(r.at)} ago</span><span class="spacer"></span><button class="icon-btn" data-act="dismiss-review" title="Dismiss">${I.close}</button></div><div class="md">${md(r.summary || "")}</div></div>`;
}

function notesListHtml(threads) {
  if (!threads.length) return `<div class="side-empty">${I.comment}<div>No notes yet.</div><div class="faint">Select code in the diff and right-click to comment, ask Claude, or highlight it.</div></div>`;
  // Grouped by file, in the order of the diff; the merge request's own first.
  const order = new Map(S.mr.files.map((f, i) => [f.path, i]));
  const groups = new Map();
  for (const t of threads) {
    const k = t.path || "";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const keys = [...groups.keys()].sort((a, b) => (a ? order.get(a) ?? 1e9 : -1) - (b ? order.get(b) ?? 1e9 : -1));
  return keys.map((k) => {
    const list = groups.get(k).sort((a, b) => (a.end?.n ?? a.end?.o ?? 0) - (b.end?.n ?? b.end?.o ?? 0));
    return `<div class="group-h" title="${esc(k)}"><span class="g-name">${k ? esc(baseOf(k)) : "Merge request"}</span><span class="g-dir">${esc(dirOf(k))}</span><span class="spacer"></span><span class="count">${list.length}</span></div>${list.map(threadHtml).join("")}`;
  }).join("");
}

function threadHtml(t) {
  const open = t.id === S.activeThread;
  const first = t.messages[0];
  const last = [...t.messages].reverse().find((m) => m.role !== "error");
  const bare = t.kind === "highlight" && !t.messages.length;
  const kind = t.kind === "highlight" ? `<span class="kind hl-kind">${I.mark}</span>`
    : t.source === "review" ? `<span class="sev sev-${esc(t.severity || "low")}">${esc(t.severity || "note")}</span>`
    : last?.role === "claude" || t.pending ? `<span class="kind ai">${I.spark}</span>` : `<span class="kind">${I.comment}</span>`;
  const summary = bare ? (t.code?.find((r) => r.s.trim())?.s.trim() || "Highlighted") : (first?.text || "").replace(/\s+/g, " ");
  const head = `<div class="thread-h" data-act="toggle">${kind}<span class="line">${esc(t.lineLabel || "")}</span><span class="sum ${bare ? "mono" : ""}">${esc(summary.slice(0, 160))}</span>
    ${t.pending ? `<span class="spinner"></span>` : t.messages.length > 1 ? `<span class="count">${t.messages.length}</span>` : ""}${t.postedUrl ? `<span class="tag">posted</span>` : ""}</div>`;
  if (!open) return `<div class="thread ${t.status === "resolved" ? "resolved" : ""}" data-thread="${t.id}">${head}</div>`;
  return `<div class="thread open ${t.status === "resolved" ? "resolved" : ""}" data-thread="${t.id}">
    ${head}
    <div class="thread-tools">
      ${t.end ? `<button class="link" data-act="goto">Show in diff</button>` : ""}
      <span class="spacer"></span>
      ${t.postedUrl ? `<a data-url="${esc(t.postedUrl)}">On GitLab ${I.ext}</a>` : ""}
      <button class="link" data-act="toggle-resolve">${t.status === "resolved" ? "Reopen" : "Resolve"}</button>
      <button class="link danger" data-act="delete">Delete</button>
    </div>
    ${t.code?.length && t.kind === "highlight" ? `<pre class="quote">${esc(t.code.map((r) => r.s).join("\n"))}</pre>` : ""}
    ${t.messages.map((m, i) => `<div class="msg ${m.role}"><div class="who">${m.role === "claude" ? `${I.spark} Claude` : m.role === "error" ? "Error" : t.source === "review" && i === 0 ? `${I.spark} Claude review` : "You"}<span class="faint">${ago(m.at)}</span>${m.role === "claude" ? `<button class="link" data-act="copy" data-m="${i}">Copy</button>` : ""}</div><div class="md">${md(m.text)}</div></div>`).join("")}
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
      <span class="spacer"></span>${resolved ? `<span class="tag ok">resolved</span>` : ""}<a data-url="${esc(S.mr.detail.web_url)}#note_${n0.id}" title="Open in GitLab">${I.ext}</a></div>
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
  S.sideTab = "notes";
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

async function runClaudeReview() {
  if (S.reviewing || !S.mr?.files) return;
  const mr = S.mr, store = S.store;
  S.reviewing = true;
  renderMainKeepScroll();
  const prompt = `${await threadContext({ path: null })}

Review this merge request as a principal engineer. Look for bugs, risky behaviour, missing tests, security and performance problems, and unclear design. Skip style nits.
Answer ONLY with JSON, no prose around it:
{"summary": "3-6 sentence Markdown overview and verdict", "findings": [{"file": "path as in the diff", "line": <line number in the NEW file, or in the old file when side is "old">, "side": "new" | "old", "severity": "high" | "medium" | "low", "comment": "Markdown: the problem and how to fix it"}]}
Give at most 12 findings, most important first. Line numbers must point at a changed or context line shown in the diff.`;
  try {
    const out = await octopus.claude.ask(prompt, S.settings.model ? { model: S.settings.model } : {});
    const json = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    store.review = { summary: json.summary, at: Date.now() };
    for (const fd of (json.findings || []).reverse()) {
      const f = mr.files.find((x) => x.path === fd.file) || mr.files.find((x) => x.path.endsWith(fd.file));
      let row = null;
      if (f) {
        const idx = f.rows.findIndex((r) => r.t !== "hunk" && (fd.side === "old" ? r.o === fd.line : r.n === fd.line));
        if (idx >= 0) row = f.rows[idx];
      }
      store.threads.unshift({
        ...newThread(null), source: "review", severity: fd.severity,
        path: f?.path || null, oldPath: f?.oldPath || null,
        start: row ? { o: row.o, n: row.n } : null,
        end: row ? { o: row.o, n: row.n, t: row.t } : null,
        lineLabel: row ? (row.n != null ? `L${row.n}` : `old L${row.o}`) : fd.line ? `L${fd.line}?` : "",
        code: row ? [{ t: row.t, o: row.o, n: row.n, s: row.s }] : [],
        messages: [{ role: "me", text: fd.comment, at: Date.now() }],
      });
    }
    await octopus.storage.set(storeKey(mr.pid, mr.iid), { ...store, threads: store.threads.map(({ pending, posting, ...t }) => t) });
    octopus.toast(`Claude review: ${(json.findings || []).length} findings`, "success");
  } catch (e) {
    octopus.toast(`Claude review failed: ${e.message}`, "error");
  }
  S.reviewing = false;
  if (S.mr === mr) { renderMainKeepScroll(); renderSide(); renderLeft(); }
}

/* ------------------------------------------------------------------ GitLab write / fix */

function composePost(t) {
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
  const glPath = d.references?.full?.split("!")[0];
  const projectId = S.projects.find((p) => S.mapping[p.id] && S.mapping[p.id] === glPath)?.id || (S.scope === "project" ? S.octoId : null);
  if (!projectId) return octopus.toast("Open this project from the Project tab first, so it is linked to an Octopus project", "error");
  try {
    await octopus.claude.open(prompt, { projectId, title: `Review fix !${d.iid}` });
  } catch (e) { octopus.toast(e.message, "error"); }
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

function showSettings(message) {
  S.inSettings = true;
  const s = S.settings;
  $("#app").classList.add("side-closed");
  const row = (label, desc, control) => `<div class="set-row"><div class="set-text"><div class="set-label">${label}</div>${desc ? `<div class="set-desc">${desc}</div>` : ""}</div><div class="set-control">${control}</div></div>`;
  const { seg, toggle } = ctl;
  $("#main").innerHTML = `
    <div class="bar"><span class="bar-title">Settings</span><span class="spacer"></span>${S.me ? `<button class="small primary" id="s-done">Done</button>` : ""}</div>
    <div class="settings">
      ${message ? `<div class="set-error">${esc(message)}</div>` : ""}
      <div class="set-section">Editor</div>
      ${row("Theme", "The colours of the code, independent of Octopus's theme.", seg("editorTheme", THEMES))}
      ${row("View", "Changes in one column, or the old and new version side by side.", seg("view", VIEWS))}
      ${row("Font size", "", ctl.size())}
      ${row("Line spacing", "", seg("lineHeight", SPACING))}
      ${row("Font", "A font installed on the Mac (e.g. JetBrains Mono, Fira Code); empty for Octopus's.", ctl.font())}
      ${row("Tab width", "How wide a tab character is. Files indented with spaces don't change.", seg("tabSize", TABS))}
      ${row("Wrap long lines", "Off: a long line scrolls sideways.", toggle("wrap"))}
      ${row("Syntax colours", "", toggle("syntax"))}
      ${row("Highlight changed words", "Inside a changed line, the words that differ.", toggle("wordDiff"))}
      <div class="set-preview" id="preview"></div>
      <div class="set-section">Review</div>
      ${row("GitLab comments in the diff", "Show the merge request's discussions under their lines.", toggle("showGitlab"))}
      ${row("Fold a file when marked as viewed", "", toggle("collapseViewed"))}
      <div class="set-section">Claude</div>
      ${row("Model", "Used for questions, suggestions and the review.", seg("model", [["haiku", "Haiku"], ["sonnet", "Sonnet"], ["opus", "Opus"]]))}
      ${row("Give Claude the whole file", "Not only the diff: better answers, slower.", toggle("fullFile"))}
      <div class="set-section">GitLab</div>
      ${row("URL", "", `<input type="text" id="s-url" value="${esc(s.url)}"/>`)}
      ${row("Access token", `Scope <code>api</code> (or <code>read_api</code> to only read), kept in Octopus's storage for this extension. <a data-url="${esc(s.url)}/-/user_settings/personal_access_tokens">Create one</a>`, `<input type="password" id="s-token" value="${esc(s.token)}" placeholder="glpat-…"/>`)}
      <div class="set-row"><div class="set-text">${S.me ? `<span class="hint">Signed in as ${esc(S.me.username)}</span>` : ""}</div><div class="set-control"><button class="small" id="s-connect">${S.me ? "Reconnect" : "Connect"}</button></div></div>
    </div>`;
  bindLinks($("#main"));
  renderPreview();
  $("#s-done")?.addEventListener("click", () => { S.inSettings = false; renderAll(); });
  bindSetControls($(".settings"), () => renderPreview());
  $("#s-connect").onclick = async () => {
    S.settings = { ...S.settings, url: $("#s-url").value.trim().replace(/\/+$/, ""), token: $("#s-token").value.trim() };
    await octopus.storage.set("settings", S.settings);
    S.me = null;
    S.inSettings = false;
    $("#main").innerHTML = `<div class="center"><span class="spinner"></span> Connecting…</div>`;
    connect();
  };
}

// A small diff drawn with the current settings, to see them.
function renderPreview() {
  const box = $("#preview");
  if (!box) return;
  const f = normalizeFile({ old_path: "BookingService.kt", new_path: "BookingService.kt", diff: SAMPLE });
  prepare(f);
  box.innerHTML = `<div class="set-preview-h">Preview</div><div id="preview-diffs" class="${S.settings.wrap ? "wrap" : "nowrap"}"><div class="file"><div class="file-b">${S.settings.view === "split" ? splitTable(f) : unifiedTable(f)}</div></div></div>`;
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

applySettings();
renderScope();
bindStatic();
await connect();
if (S.gl && ui.mr) {
  await openMR(ui.mr.pid, ui.mr.iid);
  if (ui.scrollTop && $("#diffs")) $("#diffs").scrollTop = ui.scrollTop;
}
octopus.on("visible", (shown) => { if (!shown) saveUi(); });
