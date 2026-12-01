// Parses a GitLab unified diff body into rows: { t: "hunk"|"ctx"|"add"|"del", o, n, s }.
export function parseDiff(diff) {
  const rows = [];
  if (!diff) return rows;
  const lines = diff.replace(/\n$/, "").split("\n");
  let o = 0, n = 0;
  for (const line of lines) {
    if (line.startsWith("@@")) {
      const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      if (m) { o = +m[1]; n = +m[2]; }
      rows.push({ t: "hunk", o: null, n: null, s: line });
    } else if (line.startsWith("+")) rows.push({ t: "add", o: null, n: n++, s: line.slice(1) });
    else if (line.startsWith("-")) rows.push({ t: "del", o: o++, n: null, s: line.slice(1) });
    else if (line.startsWith("\\")) continue;
    else rows.push({ t: "ctx", o: o++, n: n++, s: line.slice(1) });
  }
  return rows;
}

// Pairs deletions and additions for the side-by-side view: [{ hunk } | { l, r }] (indices into rows).
export function splitRows(rows) {
  const out = [];
  let i = 0;
  while (i < rows.length) {
    const r = rows[i];
    if (r.t === "hunk") { out.push({ hunk: i }); i++; continue; }
    if (r.t === "ctx") { out.push({ l: i, r: i }); i++; continue; }
    const dels = [], adds = [];
    while (i < rows.length && rows[i].t === "del") dels.push(i++);
    while (i < rows.length && rows[i].t === "add") adds.push(i++);
    for (let k = 0; k < Math.max(dels.length, adds.length); k++) out.push({ l: dels[k] ?? null, r: adds[k] ?? null });
  }
  return out;
}

export function normalizeFile(d) {
  const rows = parseDiff(d.diff);
  return {
    oldPath: d.old_path,
    path: d.new_path,
    newFile: d.new_file,
    deleted: d.deleted_file,
    renamed: d.renamed_file,
    tooLarge: d.too_large || (!d.diff && d.collapsed),
    binary: !d.diff && !d.too_large && !d.new_file && !d.deleted_file && !d.renamed_file,
    diff: d.diff || "",
    rows,
    adds: rows.filter((r) => r.t === "add").length,
    dels: rows.filter((r) => r.t === "del").length,
  };
}

export const rowKey = (r) => `${r.o ?? ""}:${r.n ?? ""}`;
export const findRow = (f, pos) => f.rows.findIndex((r) => r.t !== "hunk" && r.o === pos.o && r.n === pos.n);

// The words that changed between a removed line and the added line paired with it: [rangesInA, rangesInB],
// or null when the lines are too different for a word diff to help.
export function wordDiff(a, b) {
  const ta = a.match(/\w+|\s+|[^\w\s]/g) || [];
  const tb = b.match(/\w+|\s+|[^\w\s]/g) || [];
  if (ta.length * tb.length > 160000) return null;
  const m = ta.length, n = tb.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = ta[i] === tb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const keepA = new Uint8Array(m), keepB = new Uint8Array(n);
  let common = 0;
  for (let i = 0, j = 0; i < m && j < n;) {
    if (ta[i] === tb[j]) { keepA[i++] = 1; keepB[j++] = 1; common += ta[i - 1].length; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  if (common < Math.max(a.trim().length, b.trim().length) * 0.35) return null;
  const ranges = (toks, keep) => {
    const out = [];
    let pos = 0;
    toks.forEach((t, k) => {
      if (!keep[k] && t.trim()) {
        const last = out[out.length - 1];
        if (last && last[1] >= pos - 1 && !toks.slice(0, k).join("").slice(last[1]).trim()) last[1] = pos + t.length;
        else out.push([pos, pos + t.length]);
      }
      pos += t.length;
    });
    return out;
  };
  return [ranges(ta, keepA), ranges(tb, keepB)];
}
