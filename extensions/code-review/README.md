# Code Review

Review open GitLab merge requests inside Octopus: read the diff, keep notes on lines, and ask Claude about the code.

## What it shows and lets you do

- The open merge requests of the selected Octopus project, or across GitLab: the ones to review, assigned to you, or yours.
- A merge request like on GitLab: overview, commits, and the diff, inline or side by side, with syntax colours and changed words marked. You can mark files as viewed.
- Search in the changes: the field above the files lists the matching lines by file; **⌘F** opens a find box over the diff (Enter / ⇧Enter or ⌘G / ⇧⌘G to go through the matches, **Aa** to match case, **.*** for a regular expression). Both share the same search and options.
- Your own review notes: select code (or drag the line numbers) and right-click to comment, ask Claude, ask for a suggested change, or highlight lines. Notes are listed in a side panel, grouped by file.
- Claude's answers use the merge request's description, the file's diff and, optionally, the whole file.
- **Claude review** starts a Claude Code reviewer agent in the linked Octopus project: it checks out the merge request's branch in a separate git worktree (`$OCTOPUS_HOME/review-worktrees/…`, your checkout is never touched), reads the code around the changes, and leaves comments in the **Claude** tab of Review notes, each with its severity and, when the fix is local, the proposed change. Keep, discard or discuss each one (the discussion goes to the same session, with the repository at hand), then **Apply**: one commit in the worktree with what you kept (and optionally your own notes), tests run, no push until you click **Push**.
- The agent's profile (role, what to look for, patterns, how to comment) is a Markdown file, `$OCTOPUS_HOME/code-review/code-reviewer.md`, started from `agents/code-reviewer.md`. Edit it in Settings → Reviewer agent (editor with preview) or open it from **Open in…**: Mido (or another Markdown editor found on the Mac), or Octopus's Documentation, which moves the file into the selected project's documentation folder (`code-review/reviewer-agent.md`) and keeps using it there (**Move back** returns it to `$OCTOPUS_HOME`). A small helper, `agent-server.py` (python3, on 127.0.0.1:39217), reads and writes it; Octopus asks to allow it the first time. Rules in the repository (`.claude/agents/code-reviewer.md`, `REVIEW.md`, `CONTRIBUTING.md`) are read too.
- Clicking **Claude review** first asks for extra information for Claude (context, what to focus on, what to ignore). It's optional, and remembered for the merge request.
- **Chat with Claude**, at the bottom of the Claude tab: ask for general changes or about the merge request, also without a review. It knows the open comments (its own, your notes, GitLab's discussions), so you can ask it to resolve them: those it fixed are marked here, never on GitLab. What it changes goes into a commit in the worktree.
- **Local**, beside Changes: everything in the worktree that isn't on GitLab yet, compared with the remote branch (fetched first). Check it, then **Push**: it's never automatic.
- Post a note to GitLab as a comment on its line. A Claude suggestion becomes a GitLab suggestion.
- Reply to existing GitLab discussions, or ask Claude about one.
- "Fix…" opens a Claude Code session in the project to make the change on the merge request's branch. It doesn't commit or push.
- Editor settings: theme (Octopus, light, GitLab, dark), font (several bundled, GitLab Mono included), size, line spacing, wrapping.

## What it needs

- **GitLab**: `https://gitlab.lastminute.com`, reachable from your Mac (VPN if you're off the office network). The extension can only call that host. Another GitLab needs its address added to `permissions.http` in `manifest.json`.
- **A GitLab personal access token** with scope `api`, or `read_api` to only read (posting and replying then fail). It is kept in Octopus's storage for this extension, on your Mac.
- **Octopus terminals** (permission `terminals`): to show the reviewer agent's session.
- **Claude Code** (permission `claude`): questions, suggestions and reviews run with the Claude account of the selected project. Code is sent to Claude only when you ask something.
- Your notes, highlights and "viewed" marks stay on your Mac (Octopus storage) until you post them.

## How to use it

1. Open **Code Review** and paste your token in Settings (create it at GitLab → Preferences → Access tokens).
2. Pick a project with the project picker at the top left. The matching GitLab project is found by the project's folder name. If it's wrong, change it from the picker.
3. Click a merge request. Read the changes, tick **Viewed** as you go.
4. Select code or line numbers, then right-click: **Add comment**, **Ask Claude…**, **Suggest a change…**, **Highlight**. Keys: C, A, S, H.
5. In **Review notes**, open a note to follow up with Claude, **Resolve** it, **Post to GitLab**, or **Fix…**.
6. **Aa** in the top bar changes how the code looks. The gear opens all settings.
