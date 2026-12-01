// Thin GitLab REST v4 client over octopus.http.fetch (PRIVATE-TOKEN auth).
export class GitLab {
  constructor(base, token) {
    this.base = String(base || "").replace(/\/+$/, "");
    this.token = token;
  }

  async req(path, { method = "GET", body, raw = false } = {}) {
    let res;
    try {
      res = await octopus.http.fetch(`${this.base}/api/v4${path}`, {
        method,
        headers: { "PRIVATE-TOKEN": this.token, ...(body ? { "Content-Type": "application/json" } : {}) },
        body,
        timeoutMs: 60000,
      });
    } catch (e) {
      throw new Error(`Can't reach GitLab (${e.message}). Is the VPN on, and is ${this.base} in manifest permissions.http?`);
    }
    if (!res.ok) {
      let msg = await res.text();
      try {
        const j = JSON.parse(msg);
        msg = j.message ? (typeof j.message === "string" ? j.message : JSON.stringify(j.message)) : j.error || msg;
      } catch {}
      const err = new Error(`GitLab ${res.status}: ${String(msg).slice(0, 300)}`);
      err.status = res.status;
      throw err;
    }
    if (raw) return res.text();
    return res.json();
  }

  // Follows pagination up to `max` items.
  async all(path, max = 400) {
    const out = [];
    const sep = path.includes("?") ? "&" : "?";
    for (let page = 1; out.length < max; page++) {
      const items = await this.req(`${path}${sep}per_page=100&page=${page}`);
      out.push(...items);
      if (items.length < 100) break;
    }
    return out;
  }

  me() { return this.req("/user"); }
  searchProjects(q) {
    return this.req(`/projects?search=${encodeURIComponent(q)}&membership=true&simple=true&per_page=20&order_by=last_activity_at`);
  }
  project(idOrPath) { return this.req(`/projects/${encodeURIComponent(idOrPath)}`); }
  projectMRs(pid) {
    return this.all(`/projects/${pid}/merge_requests?state=opened&order_by=updated_at`, 200);
  }
  globalMRs(params) { return this.all(`/merge_requests?state=opened&order_by=updated_at&${params}`, 200); }
  mr(pid, iid) { return this.req(`/projects/${pid}/merge_requests/${iid}`); }
  approvals(pid, iid) { return this.req(`/projects/${pid}/merge_requests/${iid}/approvals`); }

  async diffs(pid, iid) {
    try {
      return await this.all(`/projects/${pid}/merge_requests/${iid}/diffs?unidiff=false`, 3000);
    } catch (e) {
      if (e.status !== 404) throw e;
      const r = await this.req(`/projects/${pid}/merge_requests/${iid}/changes?access_raw_diffs=true`);
      return r.changes || [];
    }
  }
  discussions(pid, iid) { return this.all(`/projects/${pid}/merge_requests/${iid}/discussions`, 1000); }
  commits(pid, iid) { return this.all(`/projects/${pid}/merge_requests/${iid}/commits`, 300); }
  rawFile(pid, path, ref) {
    return this.req(`/projects/${pid}/repository/files/${encodeURIComponent(path)}/raw?ref=${encodeURIComponent(ref)}`, { raw: true });
  }
  createDiscussion(pid, iid, body, position) {
    return this.req(`/projects/${pid}/merge_requests/${iid}/discussions`, { method: "POST", body: position ? { body, position } : { body } });
  }
  reply(pid, iid, discussionId, body) {
    return this.req(`/projects/${pid}/merge_requests/${iid}/discussions/${discussionId}/notes`, { method: "POST", body: { body } });
  }
  resolveDiscussion(pid, iid, discussionId, resolved) {
    return this.req(`/projects/${pid}/merge_requests/${iid}/discussions/${discussionId}?resolved=${resolved}`, { method: "PUT" });
  }
}
