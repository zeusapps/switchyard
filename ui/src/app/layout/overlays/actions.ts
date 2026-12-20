import { Injectable, computed, inject, signal } from "@angular/core";
import { bundledThemesInfo } from "shiki/themes";
import type { DiffLayout, MarkdownView } from "../../core/api-client";
import type { FileWriteAction, References, Stash, Worktree } from "../../core/repository-types";
import type { ThemeKind } from "../../core/themes/theme-mapping";
import { isMac } from "../../shared/platform";
import { AppStore } from "../../state/app.store";
import { rowAt } from "../../state/with-graph";
import { MenuTarget } from "../../state/with-overlay";
import { ChosenFile, FileGroupId, groupsOf, writable } from "../../state/with-changes";
import { RefActions, stashIndex } from "./ref-actions";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

interface DiffControls {
  markdown: () => boolean;
  layout: (layout: DiffLayout) => void;
  view: (view: MarkdownView) => void;
}

export interface Action {
  id: string;
  title: string;
  group: string;
  shortcut?: string;
  run: () => void;
}

/** Preserve group order within each rank. Only the visible entries need to be rendered. */
export function matches(actions: Action[], query: string): Action[] {
  const text = query.trim().toLowerCase();
  if (!text) return actions;
  const words = text.split(/\s+/);
  const ranks: Action[][] = [[], [], []];
  for (const action of actions) {
    const name = action.title.toLowerCase();
    const searchable = name + " " + action.group.toLowerCase();
    if (!words.every((word) => searchable.includes(word))) continue;
    const rank = name.startsWith(text) ? 0 : name.split(/[\s/._-]+/).some((part) => part.startsWith(words[0])) ? 1 : 2;
    ranks[rank].push(action);
  }
  return ranks.flat();
}

const modifier = () => isMac() ? "Cmd" : "Ctrl";

@Injectable({ providedIn: "root" })
export class Actions {
  private readonly store = inject(AppStore);
  private readonly refs = inject(RefActions);
  readonly copyMessage = signal("");

  /** The open view owns the reading position. Both entry points must use its anchor-preserving transitions. */
  private readonly diffControls = signal<DiffControls | null>(null);

  registerDiff(controls: DiffControls): () => void {
    this.diffControls.set(controls);
    return () => this.diffControls.update((current) => current === controls ? null : current);
  }

  private timer?: ReturnType<typeof setTimeout>;

  private copy(id: string, title: string, value: string): Action {
    return {
      id, title, group: "Copy",
      run: async () => {
        try {
          await navigator.clipboard.writeText(value);
          this.copyMessage.set("Copied");
        } catch {
          this.copyMessage.set("Nothing was copied. Clipboard access failed.");
        }
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.copyMessage.set(""), 3500);
      },
    };
  }

  private close(id: string): Action {
    return { id: "close", title: "Close tab", group: "Repository", shortcut: `${modifier()}+W`, run: () => this.store.askClose(id) };
  }

  private hash(hash: string): Action {
    return this.copy("hash", "Copy commit hash", hash);
  }

  private calmMode(): Action {
    return {
      id: "calm-mode", title: this.store.calmMode() ? "Turn calm mode off" : "Turn calm mode on", group: "Appearance",
      run: () => this.store.setCalmMode(!this.store.calmMode()),
    };
  }

  /** Stage, unstage or discard whole files; discarding asks first and names what is lost. */
  writeFiles(action: FileWriteAction, files: readonly ChosenFile[]): void {
    const id = this.store.activeId();
    const entries = files.filter(writable);
    if (!id || entries.length === 0) return;
    const group = entries[0].group;
    const run = () => void this.store.writeFiles(id, action, entries, group);
    if (action !== "discard") {
      run();
      return;
    }
    const untracked = entries.filter((file) => file.untracked);
    const names = entries.map((file) => file.path);
    this.store.askConfirmation({
      title: entries.length === 1 ? `Discard changes to ${names[0]}?` : `Discard changes to ${plural(entries.length, "file")}?`,
      lines: [
        ...(untracked.length > 0 ? [untracked.length === entries.length && entries.length === 1 ? "This file is untracked and will be deleted permanently." : `${plural(untracked.length, "untracked file")} will be deleted permanently.`] : []),
        "The changes in the working folder will be lost. This cannot be undone.",
      ],
      items: names.length > 8 ? [...names.slice(0, 8), `and ${names.length - 8} more`] : names,
      confirm: "Discard",
      run,
    });
  }

  private showGraph(id: string): void {
    this.store.chooseFile(id, null);
    this.store.closeDiff(id);
  }

  private jump(id: string, hash: string): void {
    this.showGraph(id);
    void this.store.jumpTo(id, hash);
  }

  private worktree(tree: Worktree): void {
    if (tree.tabId && this.store.tabs().some((tab) => tab.id === tree.tabId)) void this.store.activate(tree.tabId);
    else void this.store.openPath(tree.path);
  }

  find(text = ""): Action {
    return {
      id: text ? "find-query" : "find", group: "Search", title: text ? `Find commits for “${text}”` : "Find commits", shortcut: text ? undefined : `${modifier()}+F`,
      run: () => {
        const id = this.store.activeId();
        if (!id) return;
        this.showGraph(id);
        this.store.openSearch(id);
        if (text) this.store.typeSearch(id, text);
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>("app-graph-view input")?.focus());
      },
    };
  }

  readonly searchable = computed(() => this.store.activeGraph()?.status === "ready");

  /** Availability is evaluated against the current tab each time its state changes. */
  readonly commands = computed(() => {
    const store = this.store;
    const id = store.activeId();
    const actions: Action[] = [];
    const add = (group: string, id: string, title: string, run: () => void, shortcut?: string) => actions.push({ group, id, title, run, shortcut });
    add("Repository", "open", "Open repository", () => store.openWithDialog(), `${modifier()}+O`);
    if (id) actions.push(this.close(id));
    if (store.tabs().length > 1) {
      add("Repository", "next", "Next tab", () => store.activateNeighbor(1), "Ctrl+Tab");
      add("Repository", "previous", "Previous tab", () => store.activateNeighbor(-1), "Ctrl+Shift+Tab");
    }
    for (const mode of ["system", "light", "dark"] as const) {
      add("Appearance", mode, `${mode[0].toUpperCase() + mode.slice(1)} mode`, () => store.setTheme(mode));
    }
    for (const kind of ["light", "dark"] as const) {
      add("Appearance", "theme-" + kind, `Choose ${kind} color theme`, () => store.showCommands(kind));
    }
    actions.push(this.calmMode());
    if (this.searchable()) actions.push(this.find());
    const selection = store.activeSelection();
    if (selection) actions.push(this.hash(selection.hash));
    if (id && store.activeComparison()) {
      add("History", "end", "End comparison", () => store.endComparison(id));
      add("History", "swap", "Swap comparison", () => store.swapComparison(id));
    }
    if (id && store.activeStatus()?.hasChanges) {
      add("History", "working", "Show uncommitted changes", () => {
        this.showGraph(id);
        store.selectWorkingTree(id);
      });
    }
    const chosen = store.activeChosen();
    if (id && chosen && writable(chosen)) {
      if (chosen.group === "unstaged") {
        add("Changes", "stage-file", "Stage file", () => this.writeFiles("stage", [chosen]));
        add("Changes", "discard-file", "Discard file changes", () => this.writeFiles("discard", [chosen]));
      } else {
        add("Changes", "unstage-file", "Unstage file", () => this.writeFiles("unstage", [chosen]));
      }
    }
    if (id && store.activeWorkingTreeSelected()) {
      const groups = groupsOf(store.activeChanges());
      const asEntries = (group: FileGroupId): ChosenFile[] => {
        const found = groups.find((candidate) => candidate.id === group);
        return (found?.files ?? []).map((file) => ({ ...file, group, target: found!.target }));
      };
      if (asEntries("unstaged").length > 0) add("Changes", "stage-all", "Stage all", () => this.writeFiles("stage", asEntries("unstaged")));
      if (asEntries("staged").length > 0) add("Changes", "unstage-all", "Unstage all", () => this.writeFiles("unstage", asEntries("staged")));
    }
    // Cancel is offered while a draft runs, whatever is selected; Draft follows the commit box's rule (working tree selected).
    if (id && store.activeDraftRunning()) add("Commit", "draft-cancel", "Cancel the commit message draft", () => void store.cancelDraft(id));
    else if (id && store.activeWorkingTreeSelected() && store.activeDraftReason() === null) {
      add("Commit", "draft", "Draft a commit message", () => store.requestDraft(id));
    }
    add("Commit", "draft-client", "Choose the AI client for commit message drafts", () => store.showDraftSettings("client"));
    if (id) add("Commit", "draft-instructions", "Edit the instructions for commit message drafts", () => store.showDraftSettings("instructions"));
    if (store.activeChanges()?.parts.some((part) => part.list?.files.length)) {
      add("Files", "list", "List files", () => store.setFileListMode("path"));
      add("Files", "tree", "Tree of files", () => store.setFileListMode("tree"));
    }
    if (store.activeChanges()) add("Files", "all", "All files", () => store.setFileListMode("all"));
    const open = store.activeDiff();
    const diff = open?.diff;
    const controls = this.diffControls();
    if (controls && id && open?.status === "ready" && diff && (diff.kind === "text" || diff.kind === "whitespaceOnly")) {
      const markdown = controls.markdown();
      if (!markdown || open.markdownView === "source") {
        add("Diff", "unified", "Unified diff", () => controls.layout("unified"));
        add("Diff", "split", "Side by side diff", () => controls.layout("sideBySide"));
        add("Diff", "whitespace", store.ignoreWhitespace() ? "Show whitespace changes" : "Ignore whitespace", () => {
          store.setIgnoreWhitespace(!store.ignoreWhitespace());
          void store.rereadDiff(id, store.ignoreWhitespace());
        });
      }
      if (markdown) {
        for (const view of ["rendered", "source"] as const) {
          add("Diff", view, view === "source" ? "Source Markdown" : "Rendered Markdown", () => controls.view(view));
        }
      }
    }
    for (const tab of store.tabs()) {
      const duplicate = store.tabs().some((other) => other.id !== tab.id && other.name.toLowerCase() === tab.name.toLowerCase());
      add("Tab", tab.id, duplicate ? `${tab.name} · ${tab.parentName}` : tab.name, () => store.activate(tab.id));
    }
    if (!id) return actions;
    const refs = store.references()[id];
    if (!refs) return actions;
    const place = (group: string, name: string, hash: string) => add(group, group + name, name, () => this.jump(id, hash));
    for (const branch of refs.local) place("Branch", branch.name, branch.targetHash);
    for (const remote of refs.remotes) for (const branch of remote.branches) place("Remote branch", branch.fullName, branch.targetHash);
    for (const tag of refs.tags) place("Tag", tag.name, tag.targetHash);
    for (const stash of refs.stashes) place("Stash", `${stash.name} ${stash.message}`, stash.hash);
    for (const tree of refs.worktrees) {
      if (!tree.missing && !tree.isCurrent) add("Worktree", tree.path, tree.name, () => this.worktree(tree));
    }
    this.addGitActions(id, refs, add);
    return actions;
  });

  /** Fetch, pull, push, branches, tags and stashes of the active repository. An action that cannot run now is left out. */
  private addGitActions(id: string, refs: References, add: (group: string, id: string, title: string, run: () => void, shortcut?: string) => void): void {
    const buttons = this.store.activeToolbar().buttons;
    if (buttons.fetch.enabled) add("Sync", "fetch", "Fetch all remotes", () => this.refs.fetchRemotes());
    if (buttons.pull.enabled) add("Sync", "pull", "Pull", () => this.refs.pull());
    if (buttons.push.enabled) add("Sync", "push", "Push", () => this.refs.push());
    const selected = this.store.activeSelection();
    const selectedRow = selected ? rowAt(this.store.activeGraph(), selected.index)?.row : undefined;
    const commit = selected && selectedRow?.kind === "commit" ? selected.hash : refs.head.hash;
    if (buttons.branch.enabled) add("Branch", "create-branch", "Create branch", () => this.refs.createBranch());
    if (commit) {
      if (selected && commit === selected.hash && commit !== refs.head.hash) add("Branch", "create-branch-here", "Create branch at the selected commit", () => this.refs.createBranch(commit));
      add("Tag", "create-tag", commit === selected?.hash ? "Create tag at the selected commit" : "Create tag at the checked-out commit", () => this.refs.createTag(commit));
    }
    for (const branch of refs.local) {
      if (!branch.isHead) add("Check out", `checkout-${branch.name}`, `Check out ${branch.name}`, () => this.refs.checkout("local", branch.name, branch.targetHash));
    }
    for (const remote of refs.remotes) {
      for (const branch of remote.branches) add("Check out", `checkout-remote-${branch.fullName}`, `Check out ${branch.fullName}`, () => this.refs.checkout("remote-branch", branch.fullName, branch.targetHash));
    }
    if (buttons.stash.enabled) {
      add("Stash", "stash", "Stash changes", () => this.refs.stash());
      add("Stash", "stash-message", "Stash changes with a message", () => this.refs.stashWithMessage());
    }
    if (buttons.pop.enabled) add("Stash", "pop", "Pop the newest stash", () => this.refs.popNewest());
  }

  /** The entries that a menu of a branch, tag, stash or commit adds to the copy and compare entries (spec: context-menus). */
  private referenceActions(id: string, target: MenuTarget, hash: string, item: (id: string, title: string, run: () => void) => Action): Action[] {
    const refs = this.store.references()[id];
    if (!refs) return [];
    if (target.kind === "commit") {
      const row = target.row;
      if (row.kind === "stash") {
        const stash = refs.stashes.find((candidate) => candidate.hash === row.hash);
        return stash ? this.stashEntries(stash, item) : [];
      }
      return [item("create-branch", "Create branch here", () => this.refs.createBranch(hash)), item("create-tag", "Create tag here", () => this.refs.createTag(hash))];
    }
    if (target.kind !== "reference") return [];
    const name = target.row.title;
    switch (target.row.kind) {
      case "local": {
        const branch = refs.local.find((candidate) => candidate.name === name);
        if (!branch) return [];
        const buttons = this.store.activeToolbar().buttons;
        const entries: Action[] = [];
        if (!branch.isHead) entries.push(item("checkout", "Check out", () => this.refs.checkout("local", name, hash)));
        entries.push(item("create-branch", "Create branch here", () => this.refs.createBranch(hash)), item("rename", "Rename", () => this.refs.renameBranch(branch)));
        if (branch.isHead) {
          if (buttons.pull.enabled) entries.push(item("pull", "Pull", () => this.refs.pull()));
          if (buttons.push.enabled) entries.push(item("push", "Push", () => this.refs.push()));
        } else {
          entries.push(item("delete", "Delete", () => void this.refs.deleteBranch(name, hash)));
        }
        return entries;
      }
      case "remote-branch":
        return [item("checkout", "Check out", () => this.refs.checkout("remote-branch", name, hash)), item("delete-remote", "Delete on the remote", () => this.refs.deleteRemoteBranch(name, hash))];
      case "tag": {
        const entries: Action[] = [];
        if (refs.remotes.length > 0) entries.push(item("push-tag", "Push to a remote", () => this.refs.pushTag(name, hash)));
        entries.push(item("delete-tag", "Delete", () => this.refs.deleteTag(name, hash)));
        return entries;
      }
      case "stash": {
        const stash = refs.stashes.find((candidate) => candidate.name === name);
        return stash ? this.stashEntries(stash, item) : [];
      }
      default:
        return [];
    }
  }

  private stashEntries(stash: Stash, item: (id: string, title: string, run: () => void) => Action): Action[] {
    if (stashIndex(stash.name) === null) return [];
    return [
      item("pop", "Pop", () => this.refs.stashAct("pop", stash)),
      item("apply", "Apply", () => this.refs.stashAct("apply", stash)),
      item("drop", "Drop", () => void this.refs.dropStash(stash)),
    ];
  }

  themes(kind: ThemeKind): Action[] {
    const items = [{ id: "switchyard", displayName: "Switchyard" }, ...bundledThemesInfo.filter((theme) => theme.type === kind)];
    return items.map(({ id, displayName }) => ({ id, title: displayName, group: "Theme", run: () => this.store.chooseColorTheme(kind, id) }));
  }

  menu(target: MenuTarget): Action[] {
    const id = this.store.activeId();
    const item = (id: string, title: string, run: () => void): Action => ({ id, title, run, group: "Menu" });
    if (target.kind === "mascot") return [this.calmMode()];
    if (target.kind === "tab") return [this.close(target.tab.id), this.copy("path", "Copy full path", target.tab.path)];
    if (!id) return [];
    if (target.kind === "branches") {
      const refs = this.store.references()[id];
      return target.names
        .filter((name) => !refs?.local.find((branch) => branch.name === name)?.isHead)
        .map((name) => item(`checkout-${name}`, `Check out ${name}`, () => this.refs.checkout("local", name, target.hash)));
    }
    if (target.kind === "stash-button") return [item("stash-message", "Stash with a message…", () => this.refs.stashWithMessage())];
    if (target.kind === "file") {
      const file = target.file;
      const chosen = target.files && target.files.length > 1 ? target.files : [file];
      const many = chosen.length > 1;
      const write: Action[] = [];
      if (writable(file)) {
        if (file.group === "unstaged") {
          write.push(item("stage", many ? `Stage ${plural(chosen.length, "file")}` : "Stage", () => this.writeFiles("stage", chosen)));
          write.push(item("discard", many ? `Discard ${plural(chosen.length, "file")}` : "Discard changes", () => this.writeFiles("discard", chosen)));
        } else {
          write.push(item("unstage", many ? `Unstage ${plural(chosen.length, "file")}` : "Unstage", () => this.writeFiles("unstage", chosen)));
        }
      }
      return [
        item("open", file.unchanged ? "Open file" : "Open changes", () => this.store.openChosenFile(id, file)),
        ...write,
        this.copy("path", "Copy file path", file.path),
        this.copy("name", "Copy file name", file.path.split("/").pop()!),
      ];
    }
    if (target.kind === "reference" && target.row.worktree) {
      const tree = target.row.worktree;
      const actions = [this.copy("path", "Copy full path", tree.path)];
      if (!tree.missing && !tree.isCurrent) actions.unshift(item("open", "Open worktree", () => this.worktree(tree)));
      return actions;
    }
    const hash = target.row.hash;
    if (!hash) return [];
    const actions = target.kind === "commit"
      ? [this.hash(hash), this.copy("short", "Copy short hash", hash.slice(0, 7)), this.copy("subject", "Copy subject", target.row.subject)]
      : [item("jump", "Show in graph", () => this.jump(id, hash)), this.copy("name", "Copy name", target.row.title)];
    const selection = this.store.activeSelection();
    if (selection && selection.hash !== hash) {
      actions.push(item("compare", "Compare with selected commit", () => {
        this.showGraph(id);
        void this.store.compareHash(id, hash);
      }));
    }
    return [...actions, ...this.referenceActions(id, target, hash, item)];
  }
}
