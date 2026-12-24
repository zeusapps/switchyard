import { Injectable, inject } from "@angular/core";
import type { IntegrationAction, IntegrationOptions, LocalBranch, References, Stash, SyncStart } from "../../core/repository-types";
import { branchGroups } from "./branch-groups";
import { AppStore } from "../../state/app.store";
import type { PreparedForcePush } from "../../state/with-sync";
import type { Explanation } from "../../state/with-overlay";
import { remoteWords } from "./integration-words";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** How many files the drop question lists; the rest are counted. */
const MAX_FILES_SHOWN = 10;

/** What a button of the explanation says when the two branches are no longer as they were. */
const MOVED = "The branches changed; look again.";

/** A stash's own message: git's "WIP on test: 241545d Subject" without the hash of the commit it was made on. A message the user wrote ("On main: ...") keeps every word. */
export function stashMessage(message: string): string {
  return message.replace(/^(WIP on [^:]*): [0-9a-f]{7,40} /, "$1: ");
}

/** The number in `stash@{3}`, or null for a name that is not a stash. */
export function stashIndex(name: string): number | null {
  const match = /^stash@\{(\d+)\}$/.exec(name);
  return match ? Number(match[1]) : null;
}

/** The remote that a remote branch belongs to and the branch's name there: `origin/feature/x` is `origin` and `feature/x`. The longest remote name wins. */
export function splitRemoteBranch(references: References, fullName: string): { remote: string; branch: string } | null {
  for (const remote of [...references.remotes].sort((a, b) => b.name.length - a.name.length)) {
    if (fullName.startsWith(`${remote.name}/`)) return { remote: remote.name, branch: fullName.slice(remote.name.length + 1) };
  }
  return null;
}

/**
 * What the buttons, menus and the command panel start for branches, tags, stashes and the network (design decisions 1, 3 and 6): the
 * prompts and the questions, then the store's write. Every write acts on the hash that the interface showed, so a caller passes
 * the hash it displayed, not one that is read again here.
 */
@Injectable({ providedIn: "root" })
export class RefActions {
  private readonly store = inject(AppStore);

  private references(): { id: string; refs: References } | null {
    const id = this.store.activeId();
    const refs = id ? this.store.references()[id] : undefined;
    return id && refs ? { id, refs } : null;
  }

  /** The local branch of this name, or the checked-out one without a name. */
  private branchOf(refs: References, name?: string): LocalBranch | undefined {
    return refs.local.find((candidate) => (name ? candidate.name === name : candidate.isHead));
  }

  /** How a request names a branch: with what the interface showed of it, so that the backend refuses when it has changed. */
  private named(branch: LocalBranch): Pick<SyncStart, "branch" | "hash" | "upstream"> {
    return { branch: branch.name, hash: branch.targetHash, upstream: branch.upstream ?? "" };
  }

  private start(request: SyncStart): void {
    const id = this.store.activeId();
    if (id) void this.store.startSync(id, request);
  }

  /** The remote that a first push or a tag goes to when several exist: the one named origin when there is one. */
  private chooseRemote(refs: References, title: string, lines: string[], confirm: string, send: (remote: string) => void): void {
    const names = refs.remotes.map((remote) => remote.name);
    this.store.askPrompt({
      title,
      lines,
      remotes: { label: "Remote", names, selected: names.includes("origin") ? "origin" : names[0] },
      confirm,
      run: (result) => result.remote && send(result.remote),
    });
  }

  // ---- Network ---------------------------------------------------------------------------------------------------------------

  fetchRemotes(): void {
    this.start({ kind: "fetch" });
  }

  /** Pulls the checked-out branch, or the named one, which stays not checked out. */
  pull(name?: string): void {
    const refs = this.references()?.refs;
    const branch = name && refs ? this.branchOf(refs, name) : undefined;
    if (name && !branch) return;
    this.start({ kind: "pull", ...(branch && !branch.isHead ? this.named(branch) : {}) });
  }

  /** Checks a branch out and then pulls it. When the checkout fails, or another worktree holds the branch, nothing is pulled. */
  async checkoutAndPull(name: string, hash: string): Promise<void> {
    const id = this.store.activeId();
    const refs = this.references()?.refs;
    if (!id || !refs || this.askHeld(refs, name)) return;
    if (await this.store.checkoutBranch(id, name, hash)) void this.store.startSync(id, { kind: "pull" });
  }

  /** Fast-forwards every branch that is only behind its upstream. */
  updateAll(): void {
    this.start({ kind: "updateAll" });
  }

  /** Pull when the branch has diverged: fetches the upstream, then merges it into the branch with a merge commit. */
  pullMerge(): void {
    this.start({ kind: "pullMerge" });
  }

  /**
   * Pull when the branch has diverged: fetches the upstream, then rebases the branch onto it. When the branch has commits that a remote
   * branch already holds, the question comes first, as for any rebase. The count is read from what the upstream is now; the fetch that
   * follows can only add commits to the upstream's side.
   */
  async pullRebase(): Promise<void> {
    const found = this.references();
    const branch = found?.refs.local.find((candidate) => candidate.isHead);
    if (!found || !branch?.upstream) {
      this.start({ kind: "pullRebase" });
      return;
    }
    const options = await this.store.readIntegration(found.id, branch.name, branch.upstream);
    if (!options) return;
    if (options.pushedCommits > 0) this.askRebase(options, () => this.start({ kind: "pullRebase" }));
    else this.start({ kind: "pullRebase" });
  }

  /**
   * Opens the explanation for the checked-out branch and its upstream. It reads only; nothing changes. When the notice is out of date,
   * so that a merge and a rebase are no longer both offered, there is no window and the tab says so.
   */
  async explainPull(): Promise<void> {
    const found = this.references();
    const branch = found?.refs.local.find((candidate) => candidate.isHead);
    if (!found || !branch?.upstream) return;
    const [intoHead, headOnto] = await Promise.all([this.store.peekIntegration(found.id, branch.upstream, branch.name), this.store.peekIntegration(found.id, branch.name, branch.upstream)]);
    if (!intoHead || !headOnto || this.store.activeId() !== found.id) return;
    if (!intoHead.merge.available || !headOnto.rebase.available) {
      this.store.setNotice(found.id, { kind: "message", text: MOVED });
      return;
    }
    this.store.showExplanation({ id: found.id, head: branch.name, name: branch.upstream, intoHead, headOnto, pull: true });
  }

  /**
   * Pull and merge, or Pull and rebase, from the explanation window. The window showed two commits; when the checked-out branch or
   * its upstream is elsewhere now, nothing runs and the tab says so, as the other buttons of the window do.
   */
  async pullFromExplanation(shown: Explanation, action: IntegrationAction): Promise<void> {
    if (this.store.activeId() !== shown.id) return;
    const now = await this.store.peekIntegration(shown.id, shown.name, shown.head);
    const found = this.references();
    if (!now || found?.id !== shown.id) return;
    const head = found.refs.local.find((candidate) => candidate.isHead);
    if (head?.name !== shown.head || head.upstream !== shown.name || now.sourceHash !== shown.intoHead.sourceHash || now.targetHash !== shown.intoHead.targetHash) {
      this.store.setNotice(shown.id, { kind: "message", text: MOVED });
      return;
    }
    if (action === "rebase") await this.pullRebase();
    else this.pullMerge();
  }

  /** Pushes the checked-out branch, or the named one. A branch without an upstream goes to the only remote, or to the one the user chooses. */
  push(name?: string): void {
    const found = this.references();
    if (!found) return;
    const branch = this.branchOf(found.refs, name);
    if (name && !branch) return;
    const named = branch && !branch.isHead ? this.named(branch) : {};
    if (branch && !branch.upstream && found.refs.remotes.length > 1) {
      this.chooseRemote(
        found.refs,
        `Push ${branch.name}`,
        [`${branch.name} has no upstream yet. It will be pushed to a branch of the same name, which becomes its upstream.`],
        "Push",
        (remote) => this.start({ kind: "push", ...named, remote, upstream: "" }),
      );
      return;
    }
    // The push carries the upstream that the interface shows: the backend refuses it when the upstream has changed since.
    const upstream = branch?.upstream ?? "";
    if (branch?.otherUpstream && branch.otherUpstreamRemote) {
      this.askPushToOtherName(found.refs, branch.name, branch.otherUpstream, branch.otherUpstreamRemote, named);
      return;
    }
    this.start({ kind: "push", ...named, upstream });
  }

  /**
   * The branch tracks a remote branch of another name (an agent or a script set it so), and a push would go there. The question
   * names it and offers the branch of the local name on the same remote, which is tracked from then on: new, or an existing one that
   * the push updates. That one is the confirming (rightmost) button; Cancel has the focus and sends nothing.
   */
  private askPushToOtherName(refs: References, branch: string, tracked: string, remote: string, named: Pick<SyncStart, "branch" | "hash">): void {
    const created = `${remote}/${branch}`;
    const exists = refs.remotes.some((candidate) => candidate.name === remote && candidate.branches.some((remoteBranch) => remoteBranch.name === branch));
    this.store.askConfirmation({
      title: "Push to a branch of another name?",
      lines: [
        `${branch} tracks ${tracked}, a branch of another name.`,
        exists
          ? `${created} exists. Your commits go to ${created}, which they update, and ${branch} tracks it from then on. Or they go to ${tracked}.`
          : `Your commits go to ${created}, a new branch that ${branch} tracks from then on. Or they go to ${tracked}.`,
      ],
      items: [],
      confirm: exists ? `Push to ${created}` : `Push to new ${created}`,
      // The other-named push is the risky one (the accident of TRIAL-004), so it carries the danger style; the same-named one is the primary action.
      alternate: { label: `Push to ${tracked}`, danger: true, run: () => this.start({ kind: "push", ...named, upstream: tracked }) },
      primaryConfirm: true,
      run: () => this.start({ kind: "push", ...named, newBranch: true, upstream: tracked }),
    });
  }

  /**
   * After a rejected push: asks the backend what the remote branch holds now and which commits a force push would take from it. The
   * question follows when that check ends (see `askForcePush`). A branch without an upstream needs the remote when there are several.
   * After a rejected push to a new branch of the local name (`newBranch`) the check, like the push, goes to that branch. A
   * rejection of a named push (`name`) stays with that branch, whatever is checked out by now.
   */
  prepareForcePush(remoteBranch: string | null, newBranch = false, name?: string): void {
    const found = this.references();
    if (!found) return;
    const branch = this.branchOf(found.refs, name);
    if (name && !branch) return;
    const named = name && branch ? this.named(branch) : {};
    if (newBranch) {
      this.start({ kind: "prepareForcePush", ...named, newBranch: true });
      return;
    }
    const part = remoteBranch ? splitRemoteBranch(found.refs, remoteBranch) : null;
    const needsRemote = !!branch && !branch.upstream && found.refs.remotes.length > 1 && !!part;
    this.start({ kind: "prepareForcePush", ...named, ...(needsRemote ? { remote: part!.remote } : {}) });
  }

  /** The force-push question: the commits that the remote branch loses, as far as the last look knows them. Nothing is forced before it. */
  askForcePush(prepared: PreparedForcePush): void {
    const id = this.store.activeId();
    if (!id) return;
    const target = prepared.remoteBranch ?? "the remote branch";
    const more = prepared.lostCount - prepared.lostSubjects.length;
    const branch = prepared.named?.branch;
    this.store.askConfirmation({
      title: branch ? `Force push ${branch} to ${target}?` : `Force push to ${target}?`,
      lines:
        prepared.lostCount > 0
          ? [`The remote branch will no longer have ${prepared.lostCount === 1 ? "this commit" : `these ${prepared.lostCount} commits`}, and others who use the remote lose ${prepared.lostCount === 1 ? "it" : "them"} too:`]
          : [`The remote branch holds no commit that ${branch ?? "your branch"} lacks. It will be overwritten with ${branch ?? "your branch"}.`],
      items: more > 0 ? [...prepared.lostSubjects, `and ${more} more`] : prepared.lostSubjects,
      confirm: "Force push",
      pose: "forcePush",
      // The lease is what the check saw: a remote that moved since then refuses the push.
      run: () => this.start({ kind: "forcePush", ...prepared.named, lease: prepared.remoteHash ?? "", ...(prepared.remoteBranch ? { target: prepared.remoteBranch } : {}), ...(prepared.newBranch ? { newBranch: true } : {}) }),
    });
  }

  pushTag(name: string, hash: string): void {
    const found = this.references();
    if (!found || found.refs.remotes.length === 0) return;
    if (found.refs.remotes.length === 1) {
      this.start({ kind: "pushTag", tag: name, hash });
      return;
    }
    this.chooseRemote(found.refs, `Push tag ${name}`, ["A remote that has a different tag of that name refuses it. Nothing is forced."], "Push tag", (remote) =>
      this.start({ kind: "pushTag", tag: name, hash, remote }),
    );
  }

  /** Asks first: the branch is gone for everyone who uses the remote. A local branch of that name stays. */
  deleteRemoteBranch(fullName: string, hash: string): void {
    const found = this.references();
    const part = found ? splitRemoteBranch(found.refs, fullName) : null;
    if (!part) return;
    this.store.askConfirmation({
      title: `Delete ${part.branch} on ${part.remote}?`,
      lines: [`The branch ${part.branch} will be deleted on ${part.remote}. Other people who use the remote lose it too.`, "A local branch of that name stays."],
      items: [],
      confirm: `Delete on ${part.remote}`,
      run: () => this.start({ kind: "deleteRemoteBranch", remote: part.remote, branch: part.branch, hash }),
    });
  }

  // ---- Merge, rebase and fast-forward ----------------------------------------------------------------------------------------

  /**
   * A branch was dropped on another: reads what the two may do and opens the menu at the drop point. Nothing runs from here. A drop
   * of a branch on itself, or on anything that is not a local branch, never gets here.
   */
  async drop(source: string, target: string, x: number, y: number): Promise<void> {
    const id = this.store.activeId();
    if (!id || source === target) return;
    const options = await this.store.readIntegration(id, source, target);
    if (options && this.store.activeId() === id) this.store.showMenu({ kind: "drop", options, tab: id }, x, y);
  }

  /**
   * The question before a rebase that rewrites commits a remote branch holds: how many, and whether a force push will follow or that
   * branch keeps the old ones. The words are those of the rebase entry.
   */
  private askRebase(options: IntegrationOptions, run: () => void): void {
    const pushed = options.pushedCommits;
    this.store.askConfirmation({
      title: `Rebase ${options.source} onto ${options.target}?`,
      lines: [
        remoteWords(`${plural(pushed, "commit")} of ${options.source}`, pushed, options.source, options.forcePush),
        `The rebase rewrites ${pushed === 1 ? "it" : "them"}${options.forcePush ? ", and others who use that remote branch will have to fetch it again" : ""}.`,
      ],
      items: [],
      confirm: "Rebase",
      run,
    });
  }

  /**
   * Runs one action of the drop menu or a branch menu, with the question for pushed commits first when a rebase needs it. `tab` is
   * the tab that the options were read in: nothing runs when another one is active.
   */
  async integrate(options: IntegrationOptions, action: IntegrationAction, tab?: string): Promise<void> {
    const id = this.store.activeId();
    const choice = options[action];
    if (!id || (tab !== undefined && tab !== id) || !choice.available || choice.worktree) return;
    const request = { action, source: options.source, sourceHash: options.sourceHash, target: options.target, targetHash: options.targetHash };
    const run = async () => {
      const result = await this.store.integrate(id, request);
      // The lever follows a merge or fast-forward that went through; a stop on conflicts has the bar and the conflict pose instead.
      if (result?.state === "done" && action !== "rebase" && id === this.store.activeId()) this.store.showMerge();
    };
    if (action === "rebase" && options.pushedCommits > 0) this.askRebase(options, () => void run());
    else await run();
  }

  /** From the command panel: the checked-out branch and `name`, read now. An action that cannot run says so, in the tab's notice. */
  async integrateWithHead(name: string, action: IntegrationAction): Promise<void> {
    const found = this.references();
    const head = found?.refs.head.branch;
    if (!found || !head) return;
    const [source, target] = action === "rebase" ? [head, name] : [name, head];
    const options = await this.store.readIntegration(found.id, source, target);
    if (!options) return;
    if (options[action].available) {
      await this.integrate(options, action, found.id);
      return;
    }
    const text = options.contained ? `${source} and ${target} are already together.` : action === "fastForward" ? `${target} cannot be fast-forwarded to ${source}: it has commits that ${source} lacks.` : `${source} cannot be ${action === "merge" ? "merged into" : "rebased onto"} ${target}.`;
    this.store.setNotice(found.id, { kind: "message", text });
  }

  // ---- Branches --------------------------------------------------------------------------------------------------------------

  /** A prompt for a new branch at a commit (the checked-out one by default). */
  createBranch(hash?: string): void {
    const found = this.references();
    const at = hash ?? found?.refs.head.hash;
    if (!found || !at) return;
    this.store.askPrompt({
      title: "Create a branch",
      lines: [`It starts at commit ${at.slice(0, 7)}.`],
      name: { label: "Branch name", value: "", check: { id: found.id, kind: "branch" }, groups: branchGroups(found.refs) },
      checkbox: { label: "Check out the new branch", checked: true },
      confirm: "Create branch",
      run: (result) => void this.store.createBranch(found.id, result.name, at, result.checked),
    });
  }

  /**
   * Checks out a local branch, or a remote branch (`origin/feature`) as a local branch that tracks it. Every way to check out comes
   * here. A branch that another worktree holds is not sent: the question offers that worktree instead.
   */
  checkout(kind: "local" | "remote-branch", name: string, hash: string): void {
    const id = this.store.activeId();
    if (!id) return;
    const refs = this.references()?.refs;
    if (kind === "local") {
      if (refs?.local.find((candidate) => candidate.name === name)?.isHead) return;
      if (refs && this.askHeld(refs, name)) return;
      void this.store.checkoutBranch(id, name, hash);
    } else {
      // The sidebar lists each remote branch with its own name there (`feature/x` for `origin/feature/x`).
      const local = refs?.remotes.flatMap((remote) => remote.branches).find((candidate) => candidate.fullName === name)?.name ?? name;
      // The backend checks out the local branch of that name only when it tracks this remote branch, and refuses otherwise.
      if (refs?.local.some((candidate) => candidate.name === local && candidate.upstream === name) && this.askHeld(refs, local)) return;
      void this.store.checkoutRemoteBranch(id, name, hash, local);
    }
  }

  /**
   * Asks whether to open the worktree that holds a branch, and answers whether there is one. A worktree without its folder cannot be
   * opened, so then git's own refusal is shown.
   */
  private askHeld(refs: References, branch: string): boolean {
    const holder = refs.worktrees.find((tree) => !tree.isCurrent && !tree.missing && tree.branch === branch);
    if (!holder) return false;
    this.store.askConfirmation({
      title: `${branch} is checked out in another worktree`,
      lines: [`The worktree ${holder.name} has ${branch} checked out. Nothing changes here.`],
      items: [],
      confirm: "Open worktree",
      defaultConfirm: true,
      run: () => void this.store.showWorktree(holder),
    });
    return true;
  }

  renameBranch(branch: LocalBranch): void {
    const found = this.references();
    if (!found) return;
    this.store.askPrompt({
      title: `Rename ${branch.name}`,
      lines: ["The upstream setting stays. Nothing is renamed on a remote."],
      name: { label: "New name", value: branch.name, check: { id: found.id, kind: "branch" }, unchanged: branch.name },
      confirm: "Rename",
      run: (result) => void this.store.renameBranch(found.id, branch.name, branch.targetHash, result.name),
    });
  }

  /** Deletes a branch without a question when all its commits are elsewhere; otherwise says what will no longer be on any branch. */
  async deleteBranch(name: string, hash: string): Promise<void> {
    const id = this.store.activeId();
    if (!id) return;
    const lost = await this.store.readLostCommits(id, name, hash);
    if (!lost) return;
    if (lost.count === 0) {
      await this.store.deleteBranch(id, name, hash, false);
      return;
    }
    const more = lost.count - lost.subjects.length;
    this.store.askConfirmation({
      title: `Delete ${name}?`,
      lines: [`${plural(lost.count, "commit")} will no longer be on any branch or tag:`],
      items: more > 0 ? [...lost.subjects, `and ${more} more`] : lost.subjects,
      confirm: "Delete branch",
      run: () => void this.store.deleteBranch(id, name, hash, true),
    });
  }

  // ---- Tags ------------------------------------------------------------------------------------------------------------------

  createTag(hash: string): void {
    const found = this.references();
    if (!found) return;
    this.store.askPrompt({
      title: "Create a tag",
      lines: [`It points at commit ${hash.slice(0, 7)}. Without a message the tag is lightweight; with one it is annotated.`],
      name: { label: "Tag name", value: "", check: { id: found.id, kind: "tag" } },
      message: { label: "Message (optional)", optional: true },
      confirm: "Create tag",
      run: (result) => void this.store.createTag(found.id, result.name, hash, result.message.trim() || undefined),
    });
  }

  deleteTag(name: string, hash: string): void {
    const id = this.store.activeId();
    if (!id) return;
    this.store.askConfirmation({
      title: `Delete tag ${name}?`,
      lines: ["Remotes that it was pushed to keep it."],
      items: [],
      confirm: "Delete tag",
      run: () => void this.store.deleteTag(id, name, hash),
    });
  }

  // ---- Stashes ---------------------------------------------------------------------------------------------------------------

  stash(): void {
    const id = this.store.activeId();
    if (id) void this.store.stashChanges(id);
  }

  stashWithMessage(): void {
    const id = this.store.activeId();
    if (!id) return;
    this.store.askPrompt({
      title: "Stash with a message",
      lines: ["Staged, unstaged and untracked files are put aside. Ignored files stay."],
      name: { label: "Message", value: "", optional: true },
      draft: { id },
      confirm: "Stash",
      run: (result) => void this.store.stashChanges(id, result.name.trim() || undefined),
    });
  }

  /** The newest stash is the toolbar's Pop. */
  popNewest(): void {
    const found = this.references();
    const stash = found?.refs.stashes[0];
    if (found && stash) void this.store.stashAction(found.id, "pop", stashIndex(stash.name) ?? 0, stash.hash);
  }

  stashAct(action: "pop" | "apply", stash: Stash): void {
    const id = this.store.activeId();
    const index = stashIndex(stash.name);
    if (id && index !== null) void this.store.stashAction(id, action, index, stash.hash);
  }

  /** Asks first, naming the stash, its message and its files. */
  async dropStash(stash: Stash): Promise<void> {
    const id = this.store.activeId();
    const index = stashIndex(stash.name);
    if (!id || index === null) return;
    const files = await this.store.readStashFiles(id, stash.hash);
    const shown = files?.slice(0, MAX_FILES_SHOWN) ?? [];
    this.store.askConfirmation({
      title: "Drop this stash?",
      lines: [stashMessage(stash.message) || "A stash without a message."],
      items: files && files.length > shown.length ? [...shown, `and ${files.length - shown.length} more`] : shown,
      after: [!files || files.length === 0 ? "Its changes will be lost." : files.length === 1 ? "This file will be lost." : `These ${files.length} files will be lost.`],
      confirm: "Drop stash",
      run: () => void this.store.stashAction(id, "drop", index, stash.hash),
    });
  }
}
