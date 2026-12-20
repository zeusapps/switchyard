import { Injectable, inject } from "@angular/core";
import type { LocalBranch, References, Stash, SyncStart } from "../../core/repository-types";
import { AppStore } from "../../state/app.store";
import type { PreparedForcePush } from "../../state/with-sync";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** The number in `stash@{3}`, or null for a name that is not a stash. */
export function stashIndex(name: string): number | null {
  const match = /^stash@\{(\d+)\}$/.exec(name);
  return match ? Number(match[1]) : null;
}

/** The remote that a remote branch belongs to and the branch's name there: `origin/feature/x` is `origin` and `feature/x`. */
export function splitRemoteBranch(references: References, fullName: string): { remote: string; branch: string } | null {
  for (const remote of references.remotes) {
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

  pull(): void {
    this.start({ kind: "pull" });
  }

  /** Pushes the checked-out branch. A branch without an upstream goes to the only remote, or to the one the user chooses. */
  push(): void {
    const found = this.references();
    if (!found) return;
    const branch = found.refs.local.find((candidate) => candidate.isHead);
    if (branch && !branch.upstream && found.refs.remotes.length > 1) {
      this.chooseRemote(
        found.refs,
        `Push ${branch.name}`,
        [`${branch.name} has no upstream yet. It will be pushed to a branch of the same name, which becomes its upstream.`],
        "Push",
        (remote) => this.start({ kind: "push", remote }),
      );
      return;
    }
    this.start({ kind: "push" });
  }

  /**
   * After a rejected push: asks the backend what the remote branch holds now and which commits a force push would take from it. The
   * question follows when that check ends (see `askForcePush`). A branch without an upstream needs the remote when there are several.
   */
  prepareForcePush(remoteBranch: string | null): void {
    const found = this.references();
    if (!found) return;
    const branch = found.refs.local.find((candidate) => candidate.isHead);
    const part = remoteBranch ? splitRemoteBranch(found.refs, remoteBranch) : null;
    const needsRemote = !!branch && !branch.upstream && found.refs.remotes.length > 1 && !!part;
    this.start(needsRemote ? { kind: "prepareForcePush", remote: part!.remote } : { kind: "prepareForcePush" });
  }

  /** The force-push question: the commits that the remote branch loses, as far as the last look knows them. Nothing is forced before it. */
  askForcePush(prepared: PreparedForcePush): void {
    const id = this.store.activeId();
    if (!id) return;
    const target = prepared.remoteBranch ?? "the remote branch";
    const more = prepared.lostCount - prepared.lostSubjects.length;
    this.store.askConfirmation({
      title: `Force push to ${target}?`,
      lines:
        prepared.lostCount > 0
          ? [`The remote branch will no longer have ${prepared.lostCount === 1 ? "this commit" : `these ${prepared.lostCount} commits`}, and others who use the remote lose ${prepared.lostCount === 1 ? "it" : "them"} too:`]
          : ["The remote branch holds no commit that your branch lacks. It will be overwritten with your branch."],
      items: more > 0 ? [...prepared.lostSubjects, `and ${more} more`] : prepared.lostSubjects,
      confirm: "Force push",
      pose: "forcePush",
      // The lease is what the check saw: a remote that moved since then refuses the push.
      run: () => this.start({ kind: "forcePush", lease: prepared.remoteHash ?? "" }),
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

  // ---- Branches --------------------------------------------------------------------------------------------------------------

  /** A prompt for a new branch at a commit (the checked-out one by default). */
  createBranch(hash?: string): void {
    const found = this.references();
    const at = hash ?? found?.refs.head.hash;
    if (!found || !at) return;
    this.store.askPrompt({
      title: "Create a branch",
      lines: [`It starts at commit ${at.slice(0, 7)}.`],
      name: { label: "Branch name", value: "", check: { id: found.id, kind: "branch" } },
      checkbox: { label: "Check out the new branch", checked: true },
      confirm: "Create branch",
      run: (result) => void this.store.createBranch(found.id, result.name, at, result.checked),
    });
  }

  /** Checks out a local branch, or a remote branch (`origin/feature`) as a local branch that tracks it. */
  checkout(kind: "local" | "remote-branch", name: string, hash: string): void {
    const id = this.store.activeId();
    if (!id) return;
    if (kind === "local") {
      const branch = this.references()?.refs.local.find((candidate) => candidate.name === name);
      if (branch?.isHead) return;
      void this.store.checkoutBranch(id, name, hash);
    } else {
      void this.store.checkoutRemoteBranch(id, name, hash);
    }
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
    this.store.askConfirmation({
      title: `Drop ${stash.name}?`,
      lines: [stash.message ? `${stash.name}: ${stash.message}` : stash.name, files === null ? "Its changes will be lost." : `It holds ${plural(files, "file")}. They will be lost.`],
      items: [],
      confirm: "Drop stash",
      run: () => void this.store.stashAction(id, "drop", index, stash.hash),
    });
  }
}
