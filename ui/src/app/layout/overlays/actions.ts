import { ApplicationRef, Injectable, computed, effect, inject, signal } from "@angular/core";
import { bundledThemesInfo } from "shiki/themes";
import type { DiffLayout, FileListMode, KeyFileContent, MarkdownView } from "../../core/api-client";
import type { FileWriteAction, IgnoreEntry, IntegrationAction, IntegrationOptions, LocalBranch, References, RepositoryTab, Stash } from "../../core/repository-types";
import type { ThemeKind } from "../../core/themes/theme-mapping";
import { GROUP_COLORS } from "../../core/group-colors";
import { tabName } from "../../core/tab-name";
import { AppStore } from "../../state/app.store";
import { errorText } from "../../state/notice";
import { watchPresses } from "../../shared/watch-presses";
import type { WorkingLink } from "../../core/repository-types";
import { rowAt } from "../../state/with-graph";
import { MenuTarget } from "../../state/with-overlay";
import { ChangesData, ChosenFile, FileGroupId, groupsOf, resolvable, writable } from "../../state/with-changes";
import { entryKey } from "../../state/with-writes";
import { RefActions, stashIndex } from "./ref-actions";
import { isMac } from "../../shared/platform";
import { GROUPS, KEY_LAYOUTS, KeyMap, Place, keyFor, layoutOf } from "./keymap";
import { pictureOf, sentenceOf, type Picture, effectOf } from "./integration-words";
import { Navigation } from "../keyboard/navigation";
import type { PictureControls } from "../diff-view/raster-view";
import { PanelId, Panels } from "../keyboard/panels";
import { Side, SidePanels } from "../keyboard/side-panels";

/** How many files a question about all files names before it says how many more there are. */
const ALL_LISTED = 10;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const firstListed = (names: string[]) => (names.length > ALL_LISTED ? [...names.slice(0, ALL_LISTED), `and ${names.length - ALL_LISTED} more`] : names);

/** What a key that writes does in the open diff, or why it does nothing. */
export type DiffKeyAction = { reason: string } | { run: () => void };

interface DiffControls {
  markdown: () => boolean;
  /** To the next or the previous change, on across the files. */
  step: (direction: 1 | -1) => void;
  /** Scrolls the diff by half of the view's height. The cursor stays, and so does the change that the next step starts from. */
  scroll: (direction: 1 | -1) => void;
  /** Stage or unstage, or discard, the chosen lines or the change at the cursor. */
  change: (discard: boolean) => DiffKeyAction;
  /** The diff can be switched between the whole file and the changes. */
  hasWholeFile: () => boolean;
  wholeFile: () => void;
  /** The whole file is about to leave its group from inside the diff: the diff keeps the focus for the file that comes next. */
  keep: () => void;
  layout: (layout: DiffLayout) => void;
  view: (view: MarkdownView) => void;
  /** What Escape does in the view: it lets go of the chosen lines first, then closes the diff. */
  back: (byKey?: boolean) => void;
  /** Lets go of the chosen lines. Says whether there were any. */
  letGo: () => boolean;
  /** The file before or after the open one, when there is one. */
  hasFile: (step: 1 | -1) => boolean;
  file: (step: 1 | -1) => void;
  /** The pictures that are shown and can be zoomed, or null. */
  picture?: () => PictureControls | null;
}

/** What the commit box gives the commit and draft commands. */
interface CommitControls {
  /** Why Commit cannot run now, or null. */
  reason: () => string | null;
  /** The box is empty and Draft can start: the commit command then drafts. */
  drafts: () => boolean;
  commit: () => void;
  draft: () => void;
}

/** A command as the key map names it, whether or not it can run now. */
export interface Command {
  id: string;
  title: string;
  /** Where it can run. */
  places: readonly Place[];
  /** When it cannot run, its key is left to what has the focus, and nothing is said. */
  quiet?: boolean;
  /** A held key runs it again and again. */
  repeats?: boolean;
}

const WINDOW: readonly Place[] = ["window"];
const READING: readonly Place[] = ["fileList", "diff"];
const run = (id: string, title: string, places = WINDOW, more: Partial<Command> = {}): Command => ({ id, title, places, ...more });

/** Every action that a key can run (design decision 1). The command panel lists those that can run now. */
export const COMMANDS: readonly Command[] = [
  run("command-panel", "Command panel"),
  run("open", "Open repository"),
  run("close", "Close tab"),
  run("next", "Next tab", WINDOW, { repeats: true }),
  run("previous", "Previous tab", WINDOW, { repeats: true }),
  run("move-tab-left", "Move tab left", WINDOW, { repeats: true }),
  run("move-tab-right", "Move tab right", WINDOW, { repeats: true }),
  run("find", "Find commits"),
  run("fetch", "Fetch all remotes"),
  run("pull", "Pull"),
  run("push", "Push"),
  run("create-branch", "Create branch"),
  run("stash", "Stash changes"),
  run("pop", "Pop the newest stash"),
  run("stage-all", "Stage all"),
  run("unstage-all", "Unstage all"),
  run("commit", "Commit"),
  run("draft", "Draft a commit message", ["commitMessage"]),
  run("continue-operation", "Continue the merge or rebase"),
  run("abort-operation", "Abort the merge or rebase"),
  run("end", "End comparison", ["graph"], { quiet: true, repeats: true }),
  run("close-diff", "Close diff", WINDOW, { quiet: true, repeats: true }),
  run("next-file", "Next file", READING, { repeats: true }),
  run("previous-file", "Previous file", READING, { repeats: true }),
  run("toggle-layout", "Side by side or one column", READING),
  run("toggle-markdown", "Rendered or source", READING),
  // The control's own choice and the menu of what has the focus. The command panel takes the focus, so it does not list them.
  run("mark-file", "Choose the file with others", ["fileList"], { quiet: true, repeats: true }),
  run("toggle-line", "Choose the line", ["diff"], { quiet: true, repeats: true }),
  run("open-menu", "Open the menu", WINDOW, { quiet: true }),
  run("go-in", "Go in", ["graph", "fileList"], { quiet: true }),
  run("go-back", "Go back", READING, { quiet: true }),
  run("next-change", "Next change", READING, { repeats: true }),
  run("previous-change", "Previous change", READING, { repeats: true }),
  run("scroll-down", "Scroll changes down", READING, { repeats: true }),
  run("scroll-up", "Scroll changes up", READING, { repeats: true }),
  run("stage-cursor", "Stage or unstage", READING),
  run("stage-change", "Stage or unstage the change or the chosen lines", ["diff"]),
  run("discard-cursor", "Discard", READING),
  run("whole-file", "Whole file or changes", READING),
  run("toggle-tree", "Tree or flat list"),
  run("show-openspec", "Show OpenSpec"),
  run("show-all-files", "All files"),
  run("openspec-place", "Set the OpenSpec folder"),
  run("go-uncommitted", "Go to the uncommitted changes"),
  run("panel-next", "Next panel"),
  run("panel-previous", "Previous panel"),
  run("panel-sidebar", "Go to the sidebar"),
  run("panel-main", "Go to the main view"),
  run("panel-files", "Go to the changed files"),
  run("panel-message", "Go to the commit message"),
  run("shortcuts", "Keyboard shortcuts"),
  run("reload-keys", "Reload key map"),
  run("open-key-file", "Open key file"),
  run("key-hints", "Show or hide the key hints"),
  run("key-layout", "Choose the key layout"),
  run("toggle-sidebar", "Collapse or show the sidebar"),
  run("toggle-details", "Collapse or show the details panel"),
  run("toggle-panels", "Collapse or bring back both panels"),
  // Only while the diff shows a picture; else the key is left to what has the focus.
  run("zoom-in", "Zoom in", ["diff"], { quiet: true, repeats: true }),
  run("zoom-out", "Zoom out", ["diff"], { quiet: true, repeats: true }),
  run("zoom-fit", "Fit the picture", ["diff"], { quiet: true }),
  run("zoom-width", "Fit the picture to the width", ["diff"], { quiet: true }),
  run("zoom-actual", "Actual size of the picture", ["diff"], { quiet: true }),
];

export const commandOf = (id: string): Command | undefined => COMMANDS.find((command) => command.id === id);

/** The commands that move the focus to a panel of its own, with what is said when that panel is not shown. */
const TO_PANEL: Record<string, [PanelId, string]> = {
  "panel-sidebar": ["sidebar", "The sidebar is not shown."],
  "panel-main": ["main", "The main view is not shown."],
  "panel-files": ["files", "No changed files are shown."],
};

/** The panels that can be collapsed, by the panel of the keys that lies in them. */
const SIDE_OF: Partial<Record<PanelId, Side>> = { sidebar: "sidebar", files: "details" };

export interface Action {
  id: string;
  title: string;
  group: string;
  /** The key that the entry shows, as the key map writes it. */
  shortcut?: string;
  /** A menu entry that says something and cannot be chosen. */
  disabled?: boolean;
  /** Marked as the choice in use, in the command panel. */
  current?: boolean;
  /** The entry is a row of these choices, of which one is marked: the menu shows them side by side. */
  choices?: readonly Action[];
  /** For a color choice: the number of its lane color, or null for No color. */
  swatch?: number | null;
  /** A menu entry that shows what it would do: the picture and the sentence under its title. */
  picture?: Picture;
  detail?: string;
  /** Why such an entry cannot run here. It is marked, and `disabled` is set with it. */
  unavailable?: string;
  /** The entry is the way out for the entry above it, and is shown as a part of it. */
  attached?: boolean;
  /** Its picture and sentence say that nothing changes, so it is not where a menu starts. */
  idle?: boolean;
  run: () => void;
}

const ACTIONS: readonly IntegrationAction[] = ["fastForward", "merge", "rebase"];
const NO_OPENSPEC = "This checkout has no OpenSpec folder.";
const EXPLAIN = "What is the difference?";

/** The words of an integration action between two refs (design decision 7): who changes and in which direction. */
export function integrationTitle(action: IntegrationAction, source: string, target: string): string {
  switch (action) {
    case "fastForward":
      return `Fast-forward ${target} to ${source}`;
    case "merge":
      return `Merge ${source} into ${target}`;
    default:
      return `Rebase ${source} onto ${target}`;
  }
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

@Injectable({ providedIn: "root" })
export class Actions {
  private readonly store = inject(AppStore);
  private readonly refs = inject(RefActions);
  private readonly keys = inject(KeyMap);
  private readonly panels = inject(Panels);
  private readonly sides = inject(SidePanels);
  private readonly navigation = inject(Navigation);
  private readonly app = inject(ApplicationRef);

  constructor() {
    // The saved choice of the layout, which arrives with the preferences, and every later one.
    effect(() => this.keys.layout.set(this.store.keyLayout?.() ?? KEY_LAYOUTS[0].id));
  }

  /** The choices of the key layout, for the command panel and the shortcuts screen. */
  layouts(): Action[] {
    return KEY_LAYOUTS.map(({ id, title }) => ({ id, title, group: "Keys", run: () => this.store.setKeyLayout(id) }));
  }

  /** The layout in use: the default one for a saved choice that this build does not know. */
  currentLayout(): string {
    return layoutOf(this.store.keyLayout()).id;
  }

  toggleKeyHints(): void {
    this.store.setKeyHints(!this.store.keyHints());
  }

  /** A short word about something that just happened, shown as a toast. */
  readonly copyMessage = signal("");

  /** The open view owns the reading position. Both entry points must use its anchor-preserving transitions. */
  private readonly diffControls = signal<DiffControls | null>(null);

  registerDiff(controls: DiffControls): () => void {
    this.diffControls.set(controls);
    return () => this.diffControls.update((current) => current === controls ? null : current);
  }

  private readonly commitControls = signal<CommitControls | null>(null);

  registerCommit(controls: CommitControls): () => void {
    this.commitControls.set(controls);
    return () => this.commitControls.update((current) => current === controls ? null : current);
  }

  private timer?: ReturnType<typeof setTimeout>;

  /** Shows a sentence as a toast for a short time. */
  say(message: string): void {
    this.copyMessage.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copyMessage.set(""), 3500);
  }

  /** The key that a button or a menu shows for a command. */
  keyOf(id: string): string | undefined {
    return this.keys.key(id);
  }

  /**
   * Shows the changed files as a tree or a flat list, All files, or the OpenSpec folder, with the list's cursor on the file it is on.
   * OpenSpec is a list of its own: a keyboard that was in the list that goes away moves into the one that comes. A collapsed details
   * panel opens, or the switch would not be seen.
   */
  setFileList(mode: FileListMode): void {
    this.sides.open("details");
    this.panels.list()?.hold(true);
    const before = this.panels.current?.() === "files" ? this.panels.entry("files") : null;
    this.store.setFileListMode(mode);
    if (!before) return;
    const follow = () => {
      this.app.tick();
      // A mode button that was clicked keeps the focus.
      if (!before.isConnected && !document.activeElement?.closest("app-details-panel")) this.panels.focus("files");
    };
    follow();
    // A command panel that closes gives the focus to the tab when what had it is gone.
    setTimeout(follow);
  }

  /** The prompt for the place of the OpenSpec folder. A refused path keeps it open with the reason. */
  private askOpenSpecPlace(id: string): void {
    this.store.askPrompt({
      title: "OpenSpec folder",
      lines: ["A path from the top of the checkout, for every worktree of this repository. Leave it empty for the default, openspec."],
      name: { label: "Path of the folder", value: this.store.openSpecs()[id]?.setting ?? "", optional: true },
      confirm: "Set",
      accept: ({ name }) => this.store.setOpenSpecPlace(id, name),
      run: () => undefined,
    });
  }

  /** Reads the user's key file, which the key map lays over the keys of the layout. A read that fails leaves the keys as they are. */
  async loadKeys(announce = false): Promise<void> {
    let file: KeyFileContent;
    try {
      file = await this.store.readKeyFile();
    } catch (error) {
      console.error(error);
      this.keys.user.update((read) => ({ ...read, readFault: `The key file could not be read. ${errorText(error)}` }));
      return;
    }
    const commands = new Map(COMMANDS.map((command) => [command.id, command.places]));
    this.keys.user.set({ entries: file.entries, faults: file.faults, commands });
    if (announce && this.keys.notice().length === 0) this.say("The key map was read again.");
  }

  /** Makes the key file, which lists the keys in use as comments, when there is none, and opens it. When it cannot be opened, the notice says where it is. */
  private async openKeyFile(): Promise<void> {
    const mac = isMac();
    const keys = new Map<string, Set<string>>();
    for (const entry of this.keys.entries()) keys.set(entry.command, (keys.get(entry.command) ?? new Set()).add(keyFor(entry, mac)));
    // Every command, in the groups of the shortcuts screen, also one without a key, so that the user can give it one.
    const named = new Set(GROUPS.flatMap(([, ids]) => ids));
    const groups = [...GROUPS, ["Other", COMMANDS.map((command) => command.id).filter((id) => !named.has(id))] as const];
    const lines = groups.flatMap(([group, ids]) => ids.filter((id) => commandOf(id)).map((command) => ({ command, keys: [...(keys.get(command) ?? [])], group })));
    let path = "";
    try {
      path = (await this.store.createKeyFile(lines)).path;
      await this.store.openKeyFile();
    } catch (error) {
      console.error(error);
      this.keys.notice.set([path ? `${errorText(error)} The key file is ${path}` : errorText(error)]);
    }
  }

  private copy(id: string, title: string, value: string): Action {
    return {
      id, title, group: "Copy",
      run: async () => {
        try {
          await navigator.clipboard.writeText(value);
          this.say("Copied");
        } catch {
          this.say("Nothing was copied. Clipboard access failed.");
        }
      },
    };
  }

  private close(id: string, title = "Close tab"): Action {
    return { id: "close", title, group: "Repository", shortcut: this.keyOf("close"), run: () => this.store.askClose(id) };
  }

  /**
   * What can be done with a group of worktrees, for its menu and for the command panel, in the menu's order. An entry that cannot run
   * now is disabled; the two that close some tabs are there only when such tabs are.
   */
  private group(key: string): Action[] {
    const store = this.store;
    const members = store.tabs().filter((tab) => tab.group === key);
    if (members.length === 0) return [];
    const first = members[0];
    const project = first.groupName ?? "";
    const main = members.find((tab) => tab.isMain);
    const removed = members.filter((tab) => tab.state === "removed");
    // Fetch runs in one tab of the project, the active one when it can.
    const ready = members.filter((tab) => tab.state === "ready");
    const source = ready.find((tab) => tab.id === store.activeId()) ?? ready[0];
    const unopened = store.unopened();
    const entry = (id: string, title: string, run: () => void, disabled = false): Action => ({ id, title, group: "Group", disabled, run });
    const actions: Action[] = [
      { ...entry("group-color", "Color", () => undefined), choices: this.colorChoices(first, "Group") },
      entry("group-rename", "Rename project", () => store.askRename({ id: first.id, scope: "project" })),
      entry("new-worktree", "New worktree", () => source && store.askWorktree(source.id), !source),
      entry("open-worktrees", "Open all worktrees", () => void store.openWorktrees(first.id), !(unopened?.group === key && unopened.count > 0)),
      entry("group-fetch", "Fetch", () => source && void store.fetchGroup(source.id, project), !source || members.some((tab) => !!store.syncRuns()[tab.id])),
      { ...this.copy("group-path", "Copy project path", first.mainPath ?? ""), group: "Group" },
    ];
    if (removed.length > 0) actions.push(entry("close-removed", "Close removed worktrees", () => void store.closeTabs(removed.map((tab) => tab.id))));
    if (main && members.length > 1) {
      actions.push(entry("close-others", "Close all but Main", () => this.askCloseTabs(members.filter((tab) => tab !== main).map((tab) => tab.id), project, "Main stays open.")));
    }
    actions.push(entry("close-group", "Close group", () => this.askCloseTabs(members.map((tab) => tab.id), project)));
    // Last, so that no entry moves when it appears, after the sidebar of the group has been read.
    if (members.some((tab) => this.hasFinished(tab.id))) actions.push(entry("group-cleanup", "Clean up worktrees", () => store.showCleanup((main ?? source ?? first).id)));
    return actions;
  }

  /** Whether a worktree of the tab's repository looks finished, as far as its sidebar was read. */
  private hasFinished(id: string): boolean {
    return !!this.store.references()[id]?.worktrees.some((tree) => tree.finished);
  }

  /** New worktree, for a tab whose repository can be read. */
  private newTab(tab: RepositoryTab): Action[] {
    if (tab.mainPath === null || tab.state !== "ready") return [];
    return [{ id: "new-worktree", title: "New worktree", group: "Worktree", run: () => this.store.askWorktree(tab.id) }];
  }

  /** Remove worktree, for a tab of a linked worktree whose folder is there. */
  private removeTab(tab: RepositoryTab, title = "Remove worktree"): Action[] {
    if (tab.isMain || tab.mainPath === null || tab.state !== "ready") return [];
    return [{ id: "remove-worktree", title, group: "Worktree", run: () => this.store.askRemoval(tab.id, tab.path) }];
  }

  /** The colors of the tab's repository, one of them current. */
  private colorChoices(tab: RepositoryTab, group: string): Action[] {
    return GROUP_COLORS.map((name, color): Action => ({
      id: `group-color-${color}`, title: name, group, swatch: color, current: tab.groupColor === color,
      run: () => void this.store.setGroupColor(tab.id, color),
    }));
  }

  /** The color choice of a single tab, with No color. A tab of a group has its color from the group, and an unknown repository has none. */
  private tabColors(tab: RepositoryTab): Action[] {
    if (tab.group || tab.mainPath === null) return [];
    const none: Action = {
      id: "group-color-none", title: "No color", group: "Repository", swatch: null, current: tab.groupColor === null,
      run: () => void this.store.setGroupColor(tab.id, null),
    };
    return [{ id: "tab-color", title: "Color", group: "Repository", run: () => undefined, choices: [...this.colorChoices(tab, "Repository"), none] }];
  }

  /** Rename for a tab: a tab of a group names its worktree, a single tab its project, which must be known. */
  private rename(tab: RepositoryTab, title = "Rename tab"): Action[] {
    if (!tab.group && tab.mainPath === null) return [];
    return [{ id: "rename", title, group: "Repository", run: () => this.store.askRename({ id: tab.id, scope: tab.group ? "tab" : "project" }) }];
  }

  /** A row of choices as entries of the command panel, one by one, with the name of what they color. */
  private colorCommands(row: Action, name: string): Action[] {
    return row.choices!.map((color) => ({ ...color, title: `Color of ${name}: ${color.title}` }));
  }

  private askCloseTabs(ids: string[], project: string, stays?: string): void {
    this.store.askConfirmation({
      title: `Close ${plural(ids.length, "tab")} of ${project}?`,
      lines: [...(stays ? [stays] : []), "The worktrees and their files will not change."],
      items: [],
      confirm: ids.length === 1 ? "Close tab" : "Close tabs",
      // As the question for one tab: nothing is lost, so Enter closes.
      defaultConfirm: true,
      run: () => void this.store.closeTabs(ids),
    });
  }

  /** The group's entries of the command panel, each with the project's name: the colors one by one, and only what can run. */
  private groupCommands(key: string, project: string): Action[] {
    const titles: Record<string, string> = {
      "group-rename": `Rename project ${project}`,
      "open-worktrees": `Open all worktrees of ${project}`,
      // The panel has its own entry for the active tab's repository.
      "new-worktree": `New worktree in ${project}`,
      "group-fetch": `Fetch ${project}`,
      "group-path": `Copy project path of ${project}`,
      "close-removed": `Close removed worktrees of ${project}`,
      "close-others": `Close all tabs of ${project} but Main`,
      "close-group": `Close group ${project}`,
      "group-cleanup": `Clean up worktrees of ${project}`,
    };
    return this.group(key).flatMap((action) =>
      action.choices
        ? this.colorCommands(action, project)
        : action.disabled ? [] : [{ ...action, title: titles[action.id] }],
    );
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

  /** Writes whole files. The list is told first, so that its cursor can move on from a file that leaves. */
  private async write(id: string, action: FileWriteAction, files: readonly ChosenFile[], group: FileGroupId): Promise<void> {
    // Discarding every change there is leaves nothing to stand on: the focus then goes to the history.
    const listed = action === "discard" ? groupsOf(this.store.activeChanges()).flatMap((part) => part.files.map((file) => `${part.id}:${file.path}`)) : [];
    const discarded = new Set(files.map((file) => `${file.group}:${file.path}`));
    const last = listed.length > 0 && listed.every((key) => discarded.has(key));
    this.panels.list()?.leaving(action, files);
    if (!(await this.store.writeFiles(id, action, files, group))) return this.refused(id, files);
    this.panels.list()?.wrote(files);
    this.clearRefusal(id);
    if (last) this.navigation.afterDiscard(id);
  }

  /**
   * A refused write of files. Its message stands under the lists of the uncommitted changes. When the tab of the write does not show
   * them (the write came from the menu of their row), it becomes the notice of that tab, above the graph.
   */
  private refused(id: string, files: readonly ChosenFile[]): void {
    this.panels.list()?.stayed(files);
    const message = this.store.writes()[id]?.message;
    if (!message || (this.store.workingTreeSelected()[id] && !this.sides.collapsed("details"))) return;
    this.store.setNotice(id, { kind: "message", text: `Could not ${message.action ?? "change"}: ${message.text}`, ofFiles: true });
    this.store.dismissWriteMessage(id);
  }

  /** A write of files worked, so the notice of an earlier refused one is out of date. Other notices stay. */
  private clearRefusal(id: string): void {
    const notice = this.store.notices()[id];
    if (notice?.kind === "message" && notice.ofFiles) this.store.dismissNotice(id);
  }

  /** Every change of the working tree was discarded from the diff. */
  discardedLast(id: string): void {
    this.navigation.afterDiscard(id);
  }

  /** Stage, unstage or discard whole files; discarding asks first and names what is lost. */
  writeFiles(action: FileWriteAction, files: readonly ChosenFile[]): void {
    const id = this.store.activeId();
    const entries = files.filter(writable);
    if (!id || entries.length === 0) return;
    const group = entries[0].group;
    const run = () => void this.write(id, action, entries, group);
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

  /**
   * Discard all of the unstaged group: every file of the list, in one write, after a question that gives the number, lists up to ten
   * files (the new ones first, marked, since discarding deletes them) and says that it cannot be undone. Staged parts and conflicted
   * files are not part of it.
   */
  discardAll(files: readonly ChosenFile[]): void {
    const id = this.store.activeId();
    const entries = files.filter((file) => writable(file) && file.group === "unstaged");
    if (!id || entries.length === 0) return;
    const created = entries.filter((file) => file.untracked);
    const listed = [...created, ...entries.filter((file) => !file.untracked)];
    const names = listed.map((file) => (file.untracked ? `${file.path} (new file, will be deleted)` : file.path));
    // Beside the question, which does not wait for it: the line comes when the list does.
    void this.store.loadAgents();
    this.store.askConfirmation({
      agentsIn: this.store.tabs().find((tab) => tab.id === id)?.path,
      title: `Discard changes to ${plural(entries.length, "file")}?`,
      lines: [
        `Every unstaged change in the working folder will be lost: ${plural(entries.length, "file")}.`,
        ...(created.length > 0 ? [`${plural(created.length, "new file")} will be deleted permanently.`] : []),
      ],
      items: firstListed(names),
      after: ["Staged changes stay. This cannot be undone."],
      confirm: "Discard all",
      run: () => void this.write(id, "discard", entries, "unstaged"),
    });
  }

  /**
   * What "all" acts on in the uncommitted changes, for the command panel and for the menu of their row. An action with nothing to act
   * on is null. `untracked` is what "Ignore the untracked files" takes: not a new `.gitignore`, which holds the lines.
   */
  private all(id: string, changes: ChangesData | null | undefined) {
    const groups = groupsOf(changes ?? undefined);
    const entries = (group: FileGroupId): ChosenFile[] => {
      const found = groups.find((candidate) => candidate.id === group);
      return (found?.files ?? []).map((file) => ({ ...file, group, target: found!.target }));
    };
    const unstaged = entries("unstaged");
    const staged = entries("staged");
    // As their buttons, which are disabled then: a second stroke would send the same files again.
    const write = (action: FileWriteAction, group: FileGroupId, files: ChosenFile[]) => () => {
      if (!this.store.writes()[id]?.pending.some((key) => key.startsWith(`${group}:`))) this.writeFiles(action, files);
    };
    return {
      stage: unstaged.length > 0 ? write("stage", "unstaged", unstaged) : null,
      unstage: staged.length > 0 ? write("unstage", "staged", staged) : null,
      discard: unstaged.length > 0 ? () => this.discardAll(unstaged) : null,
      untracked: unstaged.filter((file) => file.untracked && file.path !== ".gitignore"),
    };
  }

  /** Adds lines to `.gitignore`. The files leave the list as discarded ones do, so its cursor is told in the same way. */
  private async ignore(id: string, kind: IgnoreEntry["kind"], files: readonly ChosenFile[]): Promise<void> {
    const pending = this.store.writes()[id]?.pending ?? [];
    if (files.some((file) => pending.includes(entryKey(file)))) return;
    this.panels.list()?.leaving("discard", files);
    const entries = files.map((file) => ({ path: file.path, kind }));
    if (!(await this.store.ignoreFiles(id, entries, files))) return this.refused(id, files);
    this.panels.list()?.wrote(files);
    this.clearRefusal(id);
  }

  /** Ignoring every untracked file asks first, and lists them as Discard all does. */
  private askIgnoreAll(id: string, files: readonly ChosenFile[]): void {
    if (files.length === 0) return;
    this.store.askConfirmation({
      title: `Ignore ${plural(files.length, "untracked file")}?`,
      lines: [`.gitignore at the top of the checkout gets a line for ${files.length === 1 ? "it" : "each"}.`],
      items: firstListed(files.map((file) => file.path)),
      after: [files.length === 1 ? "The file stays on the disk." : "The files stay on the disk."],
      confirm: "Ignore",
      // Nothing is lost, so the button is not the red one, and Enter chooses it.
      defaultConfirm: true,
      run: () => void this.ignore(id, "file", files),
    });
  }

  /** The entries that ignore the chosen files, when every one of them is an untracked file of the uncommitted changes. */
  private ignoreEntries(id: string, chosen: readonly ChosenFile[], item: (id: string, title: string, run: () => void) => Action): Action[] {
    if (!chosen.every((file) => writable(file) && file.group === "unstaged" && file.untracked)) return [];
    const entry = (name: string, title: string, kind: IgnoreEntry["kind"]) => item(name, title, () => void this.ignore(id, kind, chosen));
    if (chosen.length > 1) return [entry("ignore-file", `Ignore ${plural(chosen.length, "file")}`, "file")];
    // A nested repository is listed as a folder, with a "/" at its end.
    const path = chosen[0].path;
    const repository = path.endsWith("/");
    const parts = (repository ? path.slice(0, -1) : path).split("/");
    const name = parts.pop()!;
    const dot = name.lastIndexOf(".");
    return [
      entry("ignore-file", repository ? `Ignore folder ${path}` : "Ignore file", "file"),
      ...(parts.length > 0 ? [entry("ignore-folder", `Ignore folder ${parts.join("/")}/`, "folder")] : []),
      // A name without a dot, or with only a leading one, has no ending.
      ...(!repository && dot > 0 ? [entry("ignore-ending", `Ignore *${name.slice(dot)}`, "ending")] : []),
    ];
  }

  /**
   * The menu of the row of the uncommitted changes. `changes` say which entries have something to act on. A chosen entry acts on the
   * lists as they are then: the shown ones, else a new read, and not when another tab is in view by then. An entry that asks first
   * also does nothing when the user pressed the mouse or a key during that read.
   */
  private uncommittedEntries(id: string, changes: ChangesData | null, item: (id: string, title: string, run: () => void) => Action): Action[] {
    const now = this.all(id, changes);
    const act = (run: (all: ReturnType<Actions["all"]>) => void, asks = false) => () => {
      const shown = this.store.shownWorkingChanges(id);
      if (shown) return run(this.all(id, shown));
      const presses = watchPresses();
      void this.store.readWorkingChanges(id).then(
        (read) => {
          presses.stop();
          if (this.store.activeId() === id && !(asks && presses.pressed())) run(this.all(id, read));
        },
        (error) => {
          presses.stop();
          console.error(error);
          this.say(errorText(error));
        },
      );
    };
    const entry = (name: string, title: string, available: unknown, run: () => void, command?: string): Action => ({
      ...item(name, title, run),
      disabled: !available,
      shortcut: command ? this.keyOf(command) : undefined,
    });
    const stash = this.store.activeToolbar().buttons.stash.enabled;
    return [
      entry("stage-all", "Stage all", now.stage, act((all) => all.stage?.()), "stage-all"),
      entry("unstage-all", "Unstage all", now.unstage, act((all) => all.unstage?.()), "unstage-all"),
      entry("stash", "Stash changes", stash, () => this.refs.stash(), "stash"),
      entry("stash-message", "Stash with a message…", stash, () => this.refs.stashWithMessage()),
      entry("ignore-untracked", "Ignore the untracked files", now.untracked.length > 0, act((all) => this.askIgnoreAll(id, all.untracked), true)),
      entry("discard-all", "Discard all", now.discard, act((all) => all.discard?.(), true)),
    ];
  }

  /** Opens a conflicted file with the system's default application for its type. */
  openInEditor(file: ChosenFile): void {
    const id = this.store.activeId();
    if (id && file.conflicted) void this.store.openInEditor(id, file.path);
  }

  /** Stages a conflicted file. Conflict markers that are left in it are asked about first. */
  async markResolved(file: ChosenFile): Promise<void> {
    const id = this.store.activeId();
    if (!id || !resolvable(file)) return;
    const outcome = await this.store.markResolved(id, file.path, false);
    if (typeof outcome !== "object") return;
    const unreadable = !outcome.markers;
    this.store.askConfirmation({
      title: unreadable ? `${file.path} could not be read` : `${file.path} still has conflict markers`,
      lines: unreadable ? [outcome.ask] : ["A line of the file starts with <<<<<<<, ======= or >>>>>>>. Marking it as resolved stages the file as it is."],
      items: [],
      confirm: "Mark resolved anyway",
      run: () => void this.store.markResolved(id, file.path, true),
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

  find(text = "", byKey = false): Action {
    return {
      id: text ? "find-query" : "find", group: "Search", title: text ? `Find commits for “${text}”` : "Find commits", shortcut: text ? undefined : this.keys.key("find"),
      run: () => {
        const id = this.store.activeId();
        if (!id) return;
        this.showGraph(id);
        this.store.openSearch(id);
        if (text) this.store.typeSearch(id, text);
        const enter = () => {
          const box = document.querySelector<HTMLInputElement>("app-graph-view input");
          box?.focus();
          box?.select();
        };
        if (!byKey) return void requestAnimationFrame(enter);
        this.app.tick();
        enter();
      },
    };
  }

  readonly searchable = computed(() => this.store.activeGraph()?.status === "ready");

  /** Abort of the merge or rebase in progress, after the question: the button of the bar and the command. */
  abortOperation(id: string): void {
    const operation = this.store.operations()[id];
    if (!operation) return;
    const merge = operation.kind === "merge";
    this.store.askConfirmation({
      title: merge ? "Abort the merge?" : "Abort the rebase?",
      lines: [
        "The resolutions made so far will be lost.",
        merge ? "The branch goes back to where it was before the merge." : `${operation.source ?? "The branch"} goes back to where it was before the rebase.`,
      ],
      items: [],
      confirm: merge ? "Abort merge" : "Abort rebase",
      run: () => void this.store.abortOperation(id),
    });
  }

  /**
   * The command that a key or the key strip runs: the same entry as in the command panel when it can run now, else one that says why
   * in `unavailable`. `target` is what had the focus, for the commands of a control.
   */
  command(id: string, target: EventTarget | null = null): Action {
    const element = target instanceof HTMLElement ? target : null;
    const action = this.resolve(id, element);
    if (!element) return action;
    // By a key: a surface that the command opened is drawn at once, so that what is typed next lands in its field.
    return {
      ...action,
      run: () => {
        action.run();
        if (this.store.overlay?.()) this.app.tick();
      },
    };
  }

  private resolve(id: string, element: HTMLElement | null): Action {
    const info = commandOf(id);
    const title = info?.title ?? id;
    const can = (run: () => void): Action => ({ id, title, group: "Keys", run });
    const cannot = (reason: string): Action => ({ ...can(() => this.say(reason)), unavailable: reason });
    const store = this.store;
    switch (id) {
      case "command-panel":
        return can(() => store.showCommands());
      case "open-menu": {
        const typing = !element || !!element.closest("input,textarea") || element.isContentEditable;
        if (typing || document.getSelection()?.isCollapsed === false) return cannot("There is no menu here.");
        return can(() => element.dispatchEvent(new Event("appmenu", { bubbles: true })));
      }
      case "mark-file":
      case "toggle-line": {
        // The control has the focus itself, not one of its buttons, and its keyboard stands on a row or a line.
        const control = id === "mark-file" ? '[data-testid="file-list"]' : ".diff-viewport";
        if (!element?.matches(`${control}[aria-activedescendant]`)) return cannot("Nothing can be chosen here.");
        return can(() => element.dispatchEvent(new Event(id === "mark-file" ? "togglemark" : "toggleline")));
      }
      case "go-in":
      case "go-back": {
        // From the panel that has the focus; from the command panel, which has taken it, the one that had it before.
        const from = this.panels.panelOf(element) ?? this.panels.current();
        const into = id === "go-in";
        if (into ? !this.navigation.canGoIn(from) : !this.navigation.canGoBack(from)) return cannot(into ? "There is nothing to go into here." : "There is nothing to go back to here.");
        return can(() => {
          if (into) this.navigation.goIn(from, !!element);
          // Chosen lines of the diff are let go of first, as the close command does.
          else if (from !== "main" || !this.diffControls()?.letGo()) this.navigation.goBack(from, !!element);
        });
      }
      case "go-uncommitted":
        return store.activeId() ? can(() => this.navigation.goUncommitted((message) => this.say(message), !!element)) : cannot("No tab is open.");
      case "panel-next":
      case "panel-previous":
        return can(() => this.walk(id === "panel-next" ? 1 : -1, !!element));
      case "stage-cursor":
        // Files: the list's cursor, and from inside the diff the file that it shows.
        return this.inDiff(element) ? this.wholeFromDiff(can, cannot) : this.atCursor(false, can, cannot);
      case "stage-change": {
        const controls = this.diffControls();
        if (!controls || !this.inDiff(element)) return cannot("Go into a diff to stage a part of it.");
        const change = controls.change(false);
        return "reason" in change ? cannot(change.reason) : can(change.run);
      }
      case "discard-cursor": {
        const controls = this.diffControls();
        if (!controls || !this.inDiff(element)) return this.atCursor(true, can, cannot);
        const change = controls.change(true);
        return "reason" in change ? cannot(change.reason) : can(change.run);
      }
      case "scroll-down":
      case "scroll-up": {
        const controls = this.diffControls();
        if (!controls || !store.activeDiff()) return cannot("Open a diff first.");
        return can(() => controls.scroll(id === "scroll-down" ? 1 : -1));
      }
      case "next-change":
      case "previous-change": {
        const controls = this.diffControls();
        if (!controls || !store.activeDiff()) return cannot("Open a diff first.");
        return can(() => controls.step(id === "next-change" ? 1 : -1));
      }
      case "whole-file": {
        const controls = this.diffControls();
        if (!controls || !store.activeDiff()) return cannot("Open a diff first.");
        return controls.hasWholeFile() ? can(() => controls.wholeFile()) : cannot("This diff has no such view.");
      }
      case "close-diff": {
        // By a key the focus is in the history before the next key. The entry of the command panel waits for the panel to close.
        const controls = this.diffControls();
        if (!element || !controls || !store.activeDiff()) break;
        return can(() => controls.back(true));
      }
      case "toggle-tree":
        return store.activeChanges() ? can(() => this.setFileList(store.fileListMode() === "path" ? "tree" : "path")) : cannot("No changed files are shown.");
      case "show-openspec":
        if (!store.activeId()) return cannot("No tab is open.");
        if (!store.activeOpenSpec()) return cannot(NO_OPENSPEC);
        return store.activeChanges() ? can(() => this.setFileList("openspec")) : cannot("No changed files are shown.");
      case "show-all-files":
        return store.activeChanges() ? can(() => this.setFileList("all")) : cannot("No changed files are shown.");
      case "find":
        // By a key the box has the focus before the next key; from the command panel it gets it after the panel is gone.
        if (!element || !this.searchable()) break;
        return can(() => this.find("", true).run());
      case "panel-message":
        return this.toMessage(can, cannot, !!element);
      case "panel-sidebar":
      case "panel-main":
      case "panel-files":
        return this.panels.entry(TO_PANEL[id][0], true) ? can(() => this.toPanel(id, !!element)) : cannot(TO_PANEL[id][1]);
      case "commit": {
        const box = this.commitControls();
        // From the command panel, which has the focus, the panel that had it before counts.
        const inMessage = element ? !!element.closest('[data-testid="commit-box"]') : this.panels.current() === "message";
        if (!box || !inMessage) return this.toMessage(can, cannot, !!element);
        const reason = box.reason();
        return reason === null || box.drafts() ? can(() => box.commit()) : cannot(reason);
      }
      case "draft": {
        const box = this.commitControls();
        if (box && store.activeDraftReason() === null && !store.activeDraftRunning()) return can(() => box.draft());
        return cannot(store.activeDraftReason() ?? (store.activeDraftRunning() ? "A draft is being made." : "Open the uncommitted changes to draft a message."));
      }
    }
    return this.commands().find((action) => action.id === id) ?? cannot(this.whyNot(id));
  }

  /** To the commit message, selecting the uncommitted changes when a commit of the history is selected. */
  private toMessage(can: (run: () => void) => Action, cannot: (reason: string) => Action, byKey: boolean): Action {
    if (!this.store.activeId()) return cannot("No tab is open.");
    if (!this.store.activeWorkingTreeSelected() && !this.store.activeStatus()?.hasChanges) return cannot("There are no changes.");
    return can(() => this.navigation.goMessage((message) => this.say(message), byKey));
  }

  /** Whether a command acts in the diff: what has the focus is in it, or, from the command panel, the main view had it before. */
  private inDiff(element: HTMLElement | null): boolean {
    if (!this.store.activeDiff()) return false;
    return element ? !!element.closest('[data-testid="diff-view"]') : this.panels.current() === "main";
  }

  /** Stages or unstages the whole file that the diff shows (design decision 12). */
  private wholeFromDiff(can: (run: () => void) => Action, cannot: (reason: string) => Action): Action {
    if (!this.store.activeDiff()) return cannot("Open a diff first.");
    if (!this.store.activeWorkingTreeSelected()) return cannot("Open the uncommitted changes to stage.");
    const chosen = this.store.activeChosen();
    if (chosen?.conflicted) return cannot("This file is in conflict. Mark it as resolved to stage it.");
    if (!chosen || !writable(chosen)) return cannot("There is nothing to stage here.");
    return can(() => {
      if (this.writing(chosen)) return;
      this.panels.list()?.toFile();
      this.diffControls()?.keep();
      this.writeFiles(chosen.group === "staged" ? "unstage" : "stage", [chosen]);
    });
  }

  /** Whether a write of this file is not read yet: a key that writes it, or a part of it, does nothing then, as it would repeat or miss. */
  writing(file: ChosenFile): boolean {
    return !!this.store.writes()[this.store.activeId() ?? ""]?.pending.includes(`${file.group}:${file.path}`) || !!this.panels.list()?.waits(file);
  }

  /** Stage or unstage, or discard, what the cursor of the changed files list is on (design decisions 12 and 13). */
  private atCursor(discard: boolean, can: (run: () => void) => Action, cannot: (reason: string) => Action): Action {
    const verb = discard ? "discard" : "stage";
    if (!this.store.activeId()) return cannot("No tab is open.");
    if (!this.store.activeWorkingTreeSelected()) return cannot(`Open the uncommitted changes to ${verb}.`);
    const list = this.panels.list();
    const at = list?.cursorTarget();
    if (!list || !at || at.kind === "other") return cannot(`There is nothing to ${verb} here.`);
    if (at.kind === "folder") return cannot(`A folder cannot be ${discard ? "discarded" : "staged or unstaged"}. Choose its files.`);
    if (at.kind === "conflicted") return cannot(discard ? "A file in conflict cannot be discarded." : "This file is in conflict. Mark it as resolved to stage it.");
    if (discard && at.group === "staged") return cannot("Unstage the file to discard its changes.");
    // The write of the cursor's file is not shown yet: the stroke does nothing, and says nothing.
    if (at.files.length === 0) return can(() => undefined);
    const action = discard ? "discard" : at.group === "staged" ? "unstage" : "stage";
    return can(() => {
      list.hold();
      this.writeFiles(action, at.files);
    });
  }

  /**
   * By a key the focus moves at once: a key that follows it must find the new place, not the field that was left. From the command
   * panel it moves after this turn, so that the closing panel has given the focus back first.
   */
  private walk(step: 1 | -1, byKey = false): void {
    if (byKey) this.panels.walk(step);
    else setTimeout(() => this.panels.walk(step));
  }

  private toPanel(id: string, byKey = false): void {
    const [panel, missing] = TO_PANEL[id];
    const go = () => {
      const side = SIDE_OF[panel];
      if (side) this.sides.open(side);
      if (!this.panels.focus(panel)) this.say(missing);
    };
    if (byKey) go();
    else setTimeout(go);
  }

  /** Why a command that the command panel leaves out cannot run now. */
  private whyNot(id: string): string {
    const store = this.store;
    switch (id) {
      case "openspec-place":
        return store.activeId() ? "The repository is still being read." : "No tab is open.";
      case "close":
      case "move-tab-left":
      case "move-tab-right":
        return store.activeId() ? "There is no other tab." : "No tab is open.";
      case "next":
      case "previous":
        return "There is no other tab.";
      case "find":
        return "The history is not read yet.";
      case "fetch":
      case "pull":
      case "push":
      case "stash":
      case "pop":
      case "create-branch": {
        if (!store.activeId()) return "No tab is open.";
        const button = store.activeToolbar().buttons[id === "create-branch" ? "branch" : id];
        return button.reason ?? "Reading the repository.";
      }
      case "stage-all":
        return store.activeWorkingTreeSelected() ? "There is nothing to stage." : "Open the uncommitted changes to stage.";
      case "unstage-all":
        return store.activeWorkingTreeSelected() ? "Nothing is staged." : "Open the uncommitted changes to unstage.";
      case "continue-operation":
        return "No merge or rebase can continue now.";
      case "abort-operation":
        return "No merge or rebase is in progress.";
      case "end":
        return "No comparison is open.";
      case "close-diff":
        return "No diff is open.";
      case "next-file":
        return store.activeDiff() ? "There is no next file." : "Open a diff first.";
      case "previous-file":
        return store.activeDiff() ? "There is no previous file." : "Open a diff first.";
      default:
        return store.activeDiff() ? "This diff has no such view." : "Open a diff first.";
    }
  }

  /**
   * The commands of the command panel. The panel shows only its first entries for an empty text, so what is done with the repository
   * comes first and must not be pushed out: then the ways around the window, the keyboard's entries ("keys" finds them), and last
   * those of the side panels.
   */
  readonly commands = computed((): Action[] => [...this.current(), ...this.moves(), ...this.keyboard(), ...this.sidePanels(), ...this.openSpec()]);

  /** The entries of the OpenSpec folder. They stand after all others, so that none of those leaves the first ones of an empty text. */
  private readonly openSpec = computed(() => {
    const store = this.store;
    const id = store.activeId();
    const actions: Action[] = [];
    const add = (group: string, command: string, run: () => void) => actions.push({ group, id: command, title: commandOf(command)!.title, run, shortcut: this.keys.key(command) });
    if (!id) return actions;
    // As the other modes, it needs a file list to show.
    if (store.activeOpenSpec?.() && store.activeChanges()) add("Files", "show-openspec", () => this.setFileList("openspec"));
    // The overview says what the setting is now, which the prompt starts from.
    if (store.openSpecs?.()[id]) add("Repository", "openspec-place", () => this.askOpenSpecPlace(id));
    return actions;
  });

  /** The ways around the window, those that can be taken now. */
  private readonly moves = computed(() => {
    const store = this.store;
    const actions: Action[] = [];
    const add = (id: string, run: () => void) => actions.push({ group: "Keys", id, title: commandOf(id)!.title, run, shortcut: this.keys.key(id) });
    if (!store.activeId()) return actions;
    const from = this.panels.current();
    add("go-uncommitted", () => this.command("go-uncommitted").run());
    if (this.navigation.canGoIn(from)) add("go-in", () => this.navigation.goIn(from));
    if (this.navigation.canGoBack(from)) add("go-back", () => this.command("go-back").run());
    add("panel-next", () => this.walk(1));
    add("panel-previous", () => this.walk(-1));
    add("panel-sidebar", () => this.toPanel("panel-sidebar"));
    add("panel-main", () => this.toPanel("panel-main"));
    if (store.activeWorkingTreeSelected() || store.activeSelection()) add("panel-files", () => this.toPanel("panel-files"));
    if (store.activeWorkingTreeSelected() || store.activeStatus()?.hasChanges) add("panel-message", () => this.command("panel-message").run());
    // The file under the cursor of the list, by the command of its key.
    for (const id of ["stage-cursor", "discard-cursor", "stage-change"]) {
      if (!this.command(id).unavailable) add(id, () => this.command(id).run());
    }
    return actions;
  });

  private readonly keyboard = computed(() => {
    const entry = (id: string, title: string, run: () => void): Action => ({ group: "Keys", id, title, run, shortcut: this.keys.key(id) });
    return [
      entry("shortcuts", "Keyboard shortcuts", () => this.store.showShortcuts()),
      entry("reload-keys", "Reload key map", () => void this.loadKeys(true)),
      entry("open-key-file", "Open key file", () => void this.openKeyFile()),
      entry("key-hints", "Show or hide the key hints", () => this.toggleKeyHints()),
      entry("key-layout", "Choose the key layout", () => this.store.showCommands("keys")),
    ];
  });

  /** Collapse and show the side panels, each named by what it does now. */
  private readonly sidePanels = computed(() => {
    const sides = this.sides;
    const entry = (id: string, title: string, run: () => void): Action => ({ group: "View", id, title, run, shortcut: this.keys.key(id) });
    return [
      entry("toggle-sidebar", sides.collapsed("sidebar") ? "Show sidebar" : "Collapse sidebar", () => sides.toggle("sidebar")),
      entry("toggle-details", sides.collapsed("details") ? "Show details panel" : "Collapse details panel", () => sides.toggle("details")),
      entry("toggle-panels", sides.collapsed("sidebar") && sides.collapsed("details") ? "Bring the panels back" : "Collapse both panels", () => sides.toggleBoth()),
    ];
  });

  /** Availability is evaluated against the current tab each time its state changes. */
  private readonly current = computed(() => {
    const store = this.store;
    const id = store.activeId();
    const actions: Action[] = [];
    const add = (group: string, id: string, title: string, run: () => void) => actions.push({ group, id, title, run, shortcut: this.keys.key(id) });
    add("Repository", "open", "Open repository", () => store.openWithDialog());
    if (id) {
      // The command panel names the project and the worktree of a tab of a group.
      const active = store.tabs().find((tab) => tab.id === id);
      if (active?.state === "removed" && active.canOpenMain) add("Repository", "open-main", "Open main worktree", () => void store.openMain(id));
      actions.push(this.close(id, active?.group ? `Close tab ${tabName(active)}` : undefined));
    }
    if (store.tabs().length > 1) {
      add("Repository", "next", "Next tab", () => store.activateNeighbor(1));
      add("Repository", "previous", "Previous tab", () => store.activateNeighbor(-1));
      add("Repository", "move-tab-left", "Move tab left", () => store.moveActive(-1));
      add("Repository", "move-tab-right", "Move tab right", () => store.moveActive(1));
    }
    for (const mode of ["system", "light", "dark"] as const) {
      add("Appearance", mode, `${mode[0].toUpperCase() + mode.slice(1)} mode`, () => store.setTheme(mode));
    }
    for (const kind of ["light", "dark"] as const) {
      add("Appearance", "theme-" + kind, `Choose ${kind} color theme`, () => store.showCommands(kind));
    }
    actions.push(this.calmMode());
    add("Updates", "check-updates", "Check for updates", () => {
      store.showUpdates();
      void store.checkForUpdates();
    });
    add("Updates", "automatic-updates", store.automaticUpdateChecks() ? "Turn automatic update checks off" : "Turn automatic update checks on", () => store.setAutomaticUpdateChecks(!store.automaticUpdateChecks()));
    add("Appearance", "author-pictures", store.authorPictures() ? "Show author initials instead of pictures" : "Show author pictures", () => store.showAuthorPictures(!store.authorPictures()));
    if (this.searchable()) actions.push(this.find());
    const selection = store.activeSelection();
    if (selection) actions.push(this.hash(selection.hash));
    if (id && store.activeComparison()) {
      add("History", "end", "End comparison", () => store.endComparison(id));
      if (!store.activeComparison()!.working) add("History", "swap", "Swap comparison", () => store.swapComparison(id));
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
    if (id && chosen?.conflicted) {
      add("Changes", "open-editor", "Open conflicted file in editor", () => this.openInEditor(chosen));
      if (resolvable(chosen)) add("Changes", "mark-resolved", "Mark conflicted file resolved", () => void this.markResolved(chosen));
    }
    if (id && store.activeWorkingTreeSelected()) {
      const all = this.all(id, store.activeChanges());
      if (all.stage) add("Changes", "stage-all", "Stage all", all.stage);
      if (all.discard) add("Changes", "discard-all", "Discard all", all.discard);
      if (all.unstage) add("Changes", "unstage-all", "Unstage all", all.unstage);
    }
    const operation = id ? store.operations?.()[id] : undefined;
    if (id && operation && !store.integrating()[id]) {
      if (operation.conflicted === 0) add("Sync", "continue-operation", "Continue the merge or rebase", () => void store.continueOperation(id));
      add("Sync", "abort-operation", "Abort the merge or rebase", () => this.abortOperation(id));
    }
    const commit = this.commitControls();
    // Outside the message the command goes to it, so it can run also while the box is not shown.
    if (!this.command("commit").unavailable) add("Commit", "commit", "Commit", () => this.command("commit").run());
    // Cancel is offered while a draft runs, whatever is selected; Draft follows the commit box's rule (working tree selected).
    if (id && store.activeDraftRunning()) add("Commit", "draft-cancel", "Cancel the commit message draft", () => void store.cancelDraft(id));
    else if (id && store.activeWorkingTreeSelected() && store.activeDraftReason() === null) {
      add("Commit", "draft", "Draft a commit message", () => (commit ? commit.draft() : store.requestDraft(id)));
    }
    add("Commit", "draft-client", "Choose the AI client for commit message drafts", () => store.showDraftSettings("client"));
    if (id) add("Commit", "draft-instructions", "Edit the instructions for commit message drafts", () => store.showDraftSettings("instructions"));
    if (store.activeChanges()?.parts.some((part) => part.list?.files.length)) {
      add("Files", "list", "List files", () => this.setFileList("path"));
      add("Files", "tree", "Tree of files", () => this.setFileList("tree"));
      add("Files", "toggle-tree", "Tree or flat list", () => this.setFileList(store.fileListMode() === "path" ? "tree" : "path"));
    }
    if (store.activeChanges()) add("Files", "show-all-files", commandOf("show-all-files")!.title, () => this.setFileList("all"));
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
    if (id && open) {
      add("Diff", "close-diff", "Close diff", () => {
        if (controls) controls.back();
        else this.showGraph(id);
      });
    }
    if (controls && open) {
      if (controls.hasFile(-1)) add("Diff", "previous-file", "Previous file", () => controls.file(-1));
      if (controls.hasFile(1)) add("Diff", "next-file", "Next file", () => controls.file(1));
      add("Diff", "next-change", "Next change", () => controls.step(1));
      add("Diff", "previous-change", "Previous change", () => controls.step(-1));
      add("Diff", "scroll-down", "Scroll changes down", () => controls.scroll(1));
      add("Diff", "scroll-up", "Scroll changes up", () => controls.scroll(-1));
      if (controls.hasWholeFile?.()) add("Diff", "whole-file", "Whole file or changes", () => controls.wholeFile());
    }
    const picture = open ? controls?.picture?.() : null;
    if (picture) {
      add("Diff", "zoom-in", "Zoom in", () => picture.zoomIn());
      add("Diff", "zoom-out", "Zoom out", () => picture.zoomOut());
      add("Diff", "zoom-fit", "Fit the picture", () => picture.fit());
      add("Diff", "zoom-width", "Fit the picture to the width", () => picture.fitWidth());
      add("Diff", "zoom-actual", "Actual size of the picture", () => picture.actualSize());
    }
    if (controls && open?.status === "ready" && diff && (diff.kind === "text" || diff.kind === "whitespaceOnly")) {
      const markdown = controls.markdown();
      if (!markdown || open.markdownView === "source") {
        add("Diff", "toggle-layout", "Side by side or one column", () => controls.layout(store.diffLayout() === "sideBySide" ? "unified" : "sideBySide"));
      }
      if (markdown) add("Diff", "toggle-markdown", "Rendered or source", () => controls.view(open.markdownView === "source" ? "rendered" : "source"));
    }
    for (const tab of store.tabs()) {
      const duplicate = !tab.group && store.tabs().some((other) => !other.group && !other.renamed && other.id !== tab.id && other.name.toLowerCase() === tab.name.toLowerCase());
      // A renamed tab is also found by its folder's name.
      const title = tab.renamed ? `${tabName(tab)} · ${tab.name}` : duplicate ? `${tab.name} · ${tab.parentName}` : tabName(tab);
      add("Tab", tab.id, title, () => store.activate(tab.id));
    }
    const current = store.tabs().find((tab) => tab.id === id);
    if (current) actions.push(...this.rename(current, `Rename tab ${tabName(current)}`));
    if (current?.group) actions.push(...this.groupCommands(current.group, current.groupName ?? ""));
    else if (current) actions.push(...this.tabColors(current).flatMap((row) => this.colorCommands(row, tabName(current))));
    if (!id) return actions;
    const refs = store.references()[id];
    if (!refs) return actions;
    // A tab of a group has this entry with the group's.
    if (current && this.newTab(current).length > 0) add("Worktree", "new-worktree", "New worktree", () => store.askWorktree(id));
    if (current && !current.group && this.hasFinished(id)) add("Worktree", "cleanup", `Clean up worktrees of ${tabName(current)}`, () => store.showCleanup(id));
    const place = (group: string, name: string, hash: string) => add(group, group + name, name, () => this.jump(id, hash));
    for (const branch of refs.local) place("Branch", branch.name, branch.targetHash);
    for (const remote of refs.remotes) for (const branch of remote.branches) place("Remote branch", branch.fullName, branch.targetHash);
    for (const tag of refs.tags) place("Tag", tag.name, tag.targetHash);
    for (const stash of refs.stashes) place("Stash", `${stash.name} ${stash.message}`, stash.hash);
    for (const tree of refs.worktrees) {
      if (!tree.missing && !tree.isCurrent) add("Worktree", tree.path, tree.name, () => void this.store.showWorktree(tree));
    }
    // The first worktree that git lists is the main one, which is not removed.
    for (const tree of refs.worktrees.slice(1)) {
      add("Worktree", `remove:${tree.path}`, `${tree.missing ? "Forget" : "Remove"} worktree ${tree.name}`, () => store.askRemoval(id, tree.path));
    }
    this.addGitActions(id, refs, add);
    return actions;
  });

  /** Fetch, pull, push, branches, tags and stashes of the active repository. An action that cannot run now is left out. */
  private addGitActions(id: string, refs: References, add: (group: string, id: string, title: string, run: () => void) => void): void {
    const buttons = this.store.activeToolbar().buttons;
    if (buttons.fetch.enabled) add("Sync", "fetch", "Fetch all remotes", () => this.refs.fetchRemotes());
    if (buttons.pull.enabled) {
      add("Sync", "pull", "Pull", () => this.refs.pull());
      add("Sync", "pull-merge", "Pull and merge", () => this.refs.pullMerge());
      add("Sync", "pull-rebase", "Pull and rebase", () => this.refs.pullRebase());
      const current = refs.local.find((branch) => branch.isHead);
      if (current?.upstream && current.ahead > 0 && current.behind > 0) add("Sync", "explain", `${EXPLAIN} (pull: merge or rebase)`, () => void this.refs.explainPull());
    }
    if (buttons.push.enabled) add("Sync", "push", "Push", () => this.refs.push());
    if (buttons.updateAll.enabled) add("Sync", "update-all", "Update all branches", () => this.refs.updateAll());
    for (const branch of refs.local) {
      if (branch.isHead) continue;
      for (const update of this.branchUpdates(refs, branch)) add("Sync", `${update.id}-${branch.name}`, `${update.verb} ${branch.name}${update.where}`, update.run);
    }
    const selected = this.store.activeSelection();
    const selectedRow = selected ? rowAt(this.store.activeGraph(), selected.index)?.row : undefined;
    const commit = selected && selectedRow?.kind === "commit" ? selected.hash : refs.head.hash;
    // With the row of the uncommitted changes chosen first, the commit of the selection is the compared one.
    const chosenAs = this.store.activeComparison()?.working === "first" ? "compared" : "selected";
    if (buttons.branch.enabled) add("Branch", "create-branch", "Create branch", () => this.refs.createBranch());
    if (commit) {
      if (selected && commit === selected.hash && commit !== refs.head.hash) add("Branch", "create-branch-here", `Create branch at the ${chosenAs} commit`, () => this.refs.createBranch(commit));
      add("Tag", "create-tag", commit === selected?.hash ? `Create tag at the ${chosenAs} commit` : "Create tag at the checked-out commit", () => this.refs.createTag(commit));
    }
    for (const branch of refs.local) {
      if (!branch.isHead) add("Check out", `checkout-${branch.name}`, `Check out ${branch.name}`, () => this.refs.checkout("local", branch.name, branch.targetHash));
    }
    for (const remote of refs.remotes) {
      for (const branch of remote.branches) add("Check out", `checkout-remote-${branch.fullName}`, `Check out ${branch.fullName}`, () => this.refs.checkout("remote-branch", branch.fullName, branch.targetHash));
    }
    // Merge, rebase and fast-forward against the checked-out branch. Whether one can run is read when it is chosen, and the answer is said if not.
    const head = refs.head.branch;
    if (head) {
      const others = [...refs.local.filter((branch) => !branch.isHead).map((branch) => branch.name), ...refs.remotes.flatMap((remote) => remote.branches.map((branch) => branch.fullName))];
      for (const name of others) {
        for (const action of ACTIONS) {
          const [source, target] = action === "rebase" ? [head, name] : [name, head];
          add("Integrate", `${action}-${name}`, integrationTitle(action, source, target), () => void this.refs.integrateWithHead(name, action));
        }
      }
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
      return [
        item("create-branch", "Create branch here", () => this.refs.createBranch(hash)),
        item("new-worktree", "New worktree from here", () => this.store.askWorktree(id, { kind: "commit", value: hash })),
        item("create-tag", "Create tag here", () => this.refs.createTag(hash)),
      ];
    }
    if (target.kind !== "reference") return [];
    const name = target.row.title;
    switch (target.row.kind) {
      case "local": {
        const branch = refs.local.find((candidate) => candidate.name === name);
        if (!branch) return [];
        const buttons = this.store.activeToolbar().buttons;
        const entries: Action[] = [];
        if (!branch.isHead) {
          entries.push(item("checkout", "Check out", () => this.refs.checkout("local", name, hash)));
          entries.push(...this.branchUpdates(refs, branch).map((update) => item(update.id, update.verb + update.where, update.run)));
        }
        entries.push(
          item("create-branch", "Create branch here", () => this.refs.createBranch(hash)),
          item("new-worktree", "New worktree from here", () => this.store.askWorktree(id, { kind: "branch", value: name })),
          item("rename", "Rename", () => this.refs.renameBranch(branch)),
        );
        if (branch.isHead) {
          if (buttons.pull.enabled) entries.push({ ...item("pull", "Pull", () => this.refs.pull()), shortcut: this.keyOf("pull") });
          if (buttons.push.enabled) entries.push({ ...item("push", "Push", () => this.refs.push()), shortcut: this.keyOf("push") });
        } else {
          entries.push(...this.branchIntegration(id, name, item));
          entries.push(item("delete", "Delete", () => void this.refs.deleteBranch(name, hash)));
        }
        return entries;
      }
      case "remote-branch":
        return [
          item("checkout", "Check out", () => this.refs.checkout("remote-branch", name, hash)),
          item("new-worktree", "New worktree from here", () => this.store.askWorktree(id, { kind: "remoteBranch", value: name })),
          ...this.branchIntegration(id, name, item),
          item("delete-remote", "Delete on the remote", () => this.refs.deleteRemoteBranch(name, hash)),
        ];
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

  /**
   * Check out and pull, Pull and Push of a branch that is not checked out here, as far as each can run now: what its menu and the
   * command panel offer. `where` names the other worktree whose files a Pull changes. While network work runs there are none.
   */
  private branchUpdates(refs: References, branch: LocalBranch): { id: string; verb: string; where: string; run: () => void }[] {
    if (this.store.activeRunKind()) return [];
    const holder = refs.worktrees.find((tree) => !tree.isCurrent && tree.branch === branch.name);
    const updates: { id: string; verb: string; where: string; run: () => void }[] = [];
    if (branch.upstream && !branch.upstreamGone) {
      if (!holder) updates.push({ id: "checkout-pull", verb: "Check out and pull", where: "", run: () => void this.refs.checkoutAndPull(branch.name, branch.targetHash) });
      updates.push({ id: "pull", verb: "Pull", where: holder ? ` in worktree ${holder.name}` : "", run: () => this.refs.pull(branch.name) });
    }
    if (refs.remotes.length > 0) updates.push({ id: "push", verb: "Push", where: "", run: () => this.refs.push(branch.name) });
    return updates;
  }

  /**
   * The entries of a branch's menu that bring it together with the checked-out branch: merge it in, rebase the checked-out branch onto
   * it, fast-forward the checked-out branch to it. Each is there when the backend said it can run, so they appear a moment after the menu.
   */
  private branchIntegration(id: string, name: string, item: (id: string, title: string, run: () => void) => Action): Action[] {
    const read = this.store.branchMenu();
    if (!read || read.id !== id || read.name !== name) return [];
    const entries: Action[] = [];
    const into = read.intoHead;
    if (into?.merge.available) entries.push(item("merge", integrationTitle("merge", name, read.head), () => void this.refs.integrate(into, "merge")));
    const onto = read.headOnto;
    if (onto?.rebase.available) entries.push(item("rebase", integrationTitle("rebase", read.head, name), () => void this.refs.integrate(onto, "rebase")));
    if (into?.fastForward.available) entries.push(item("fast-forward", integrationTitle("fastForward", name, read.head), () => void this.refs.integrate(into, "fastForward")));
    if (into?.merge.available && onto?.rebase.available) {
      entries.push(item("explain", EXPLAIN, () => this.store.showExplanation({ id, head: read.head, name, intoHead: into, headOnto: onto, pull: false })));
    }
    return entries;
  }

  /**
   * The drop menu: each entry with its direction and what it would do, then, when nothing is left to do, that. An entry whose branch
   * another worktree holds says so and cannot run; the way to open that worktree stands below the last entry that needs it.
   */
  private dropEntries(options: IntegrationOptions, tab: string, item: (id: string, title: string, run: () => void) => Action): Action[] {
    const offered = ACTIONS.filter((action) => options[action].available);
    const entries: Action[] = [];
    offered.forEach((action, index) => {
      const choice = options[action];
      const holder = choice.worktree;
      const title = integrationTitle(action, options.source, options.target);
      const picture = pictureOf(options, action);
      const entry = { picture, detail: sentenceOf(picture, options.pushedCommits, options.forcePush), idle: effectOf(picture) === "nothing" };
      if (!holder) {
        const name = action === "fastForward" || choice.checkedOutHere || !choice.branch ? title : `${title} (${choice.branch} will be checked out first)`;
        entries.push({ ...item(action, name, () => void this.refs.integrate(options, action, tab)), ...entry });
        return;
      }
      entries.push({ ...item(action, title, () => undefined), ...entry, disabled: true, unavailable: `${choice.branch} is checked out in worktree ${holder.name}.` });
      if (offered.slice(index + 1).every((later) => options[later].worktree?.path !== holder.path)) {
        entries.push({ ...item(`open-${holder.path}`, `Open worktree ${holder.name}`, () => void this.store.showWorktree(holder)), attached: true });
      }
    });
    if (entries.length === 0) entries.push({ ...item("together", `${options.source} and ${options.target} are already together`, () => undefined), disabled: true });
    return entries;
  }

  /** Open the target folder, offered only for a folder that is there, and copy the target. */
  private linkEntries(id: string, link: WorkingLink, item: (id: string, title: string, run: () => void) => Action): Action[] {
    const open = item("open-target", "Open target folder", () => void this.openTarget(id, link.path));
    return [...(link.folder && !link.missing ? [open] : []), this.copy("target", "Copy target", link.target)];
  }

  private async openTarget(id: string, path: string): Promise<void> {
    try {
      await this.store.openLinkTarget(id, path);
    } catch (error) {
      console.error(error);
      this.say(errorText(error));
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

  /** The picture of the two branches of a drop as they are, above the entries; none when there is nothing to do. */
  now(target: MenuTarget): Picture | null {
    return target.kind === "drop" && !target.options.contained ? pictureOf(target.options, "now") : null;
  }

  menu(target: MenuTarget): Action[] {
    const id = this.store.activeId();
    const item = (id: string, title: string, run: () => void): Action => ({ id, title, run, group: "Menu" });
    if (target.kind === "mascot") return [this.calmMode()];
    if (target.kind === "group") return this.group(target.key);
    if (target.kind === "tab") {
      // The menu was opened with the tab as it was then; its color can have changed since.
      const tab = this.store.tabs().find((candidate) => candidate.id === target.tab.id) ?? target.tab;
      return [...this.tabColors(tab), ...this.rename(tab), this.close(tab.id), this.copy("path", "Copy full path", tab.path), ...this.newTab(tab), ...this.removeTab(tab)];
    }
    if (!id) return [];
    if (target.kind === "branches") {
      const refs = this.store.references()[id];
      return target.names
        .filter((name) => !refs?.local.find((branch) => branch.name === name)?.isHead)
        .map((name) => item(`checkout-${name}`, `Check out ${name}`, () => this.refs.checkout("local", name, target.hash)));
    }
    if (target.kind === "worktrees") {
      const tab = this.store.tabs().find((candidate) => candidate.id === id);
      return tab ? this.newTab(tab) : [];
    }
    if (target.kind === "folder-link") return this.linkEntries(id, target.link, item);
    if (target.kind === "stash-button") return [item("stash-message", "Stash with a message…", () => this.refs.stashWithMessage())];
    if (target.kind === "pull-button") return [item("update-all", "Update all branches", () => this.refs.updateAll())];
    if (target.kind === "drop") return this.dropEntries(target.options, target.tab, item);
    if (target.kind === "uncommitted") return this.uncommittedEntries(id, target.changes ?? null, item);
    if (target.kind === "file") {
      const file = target.file;
      // A link with no content of its own in this list.
      if (target.link && target.inert) {
        return [...this.linkEntries(id, target.link, item), this.copy("path", "Copy file path", file.path)];
      }
      const chosen = target.files && target.files.length > 1 ? target.files : [file];
      const many = chosen.length > 1;
      const write: Action[] = [];
      if (writable(file)) {
        if (file.group === "unstaged") {
          write.push({ ...item("stage", many ? `Stage ${plural(chosen.length, "file")}` : "Stage", () => this.writeFiles("stage", chosen)), shortcut: this.keyOf("stage-cursor") });
          write.push({ ...item("discard", many ? `Discard ${plural(chosen.length, "file")}` : "Discard changes", () => this.writeFiles("discard", chosen)), shortcut: this.keyOf("discard-cursor") });
        } else {
          write.push({ ...item("unstage", many ? `Unstage ${plural(chosen.length, "file")}` : "Unstage", () => this.writeFiles("unstage", chosen)), shortcut: this.keyOf("stage-cursor") });
        }
      }
      const conflict: Action[] = file.conflicted ? [item("open-editor", "Open in editor", () => this.openInEditor(file))] : [];
      if (resolvable(file)) conflict.push(item("mark-resolved", "Mark resolved", () => void this.markResolved(file)));
      return [
        item("open", file.unchanged ? "Open file" : "Open changes", () => this.store.openChosenFile(id, file)),
        ...write,
        ...this.ignoreEntries(id, chosen, item),
        ...conflict,
        this.copy("path", "Copy file path", file.path),
        this.copy("name", "Copy file name", file.path.split("/").pop()!),
        ...(target.link ? this.linkEntries(id, target.link, item) : []),
      ];
    }
    if (target.kind === "reference" && target.row.worktree) {
      const tree = target.row.worktree;
      const actions = [this.copy("path", "Copy full path", tree.path)];
      if (!tree.missing && !tree.isCurrent) actions.unshift(item("open", "Open worktree", () => void this.store.showWorktree(tree)));
      const linked = (this.store.references()[id]?.worktrees.findIndex((other) => other.path === tree.path) ?? 0) > 0;
      if (linked) actions.push(item("remove-worktree", tree.missing ? "Forget worktree" : "Remove worktree", () => this.store.askRemoval(id, tree.path)));
      return actions;
    }
    const hash = target.row.hash;
    if (!hash) return [];
    const actions = target.kind === "commit"
      ? [this.hash(hash), this.copy("short", "Copy short hash", hash.slice(0, 7)), this.copy("subject", "Copy subject", target.row.subject)]
      : [item("jump", "Show in graph", () => this.jump(id, hash)), this.copy("name", "Copy name", target.row.title)];
    const selection = this.store.activeSelection();
    // Beside a comparison whose first side is the uncommitted changes, the selection is the compared commit and not a selected one.
    if (selection && selection.hash !== hash && this.store.activeComparison()?.working !== "first") {
      actions.push(item("compare", "Compare with selected commit", () => {
        this.showGraph(id);
        void this.store.compareHash(id, hash);
      }));
    }
    actions.push({
      ...item("compare-working", "Compare with uncommitted changes", () => {
        this.showGraph(id);
        void this.store.compareHashWithWorking(id, hash);
      }),
      disabled: !this.store.statuses()[id]?.hasChanges,
    });
    return [...actions, ...this.referenceActions(id, target, hash, item)];
  }
}
