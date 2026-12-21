import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from "@angular/core";
import { SidebarState } from "../../core/repository-types";
import { MenuItem } from "../../shared/menu-target";
import { Mascot } from "../mascot/mascot";
import { AppStore } from "../../state/app.store";
import { SidebarRow, buildTree } from "./sidebar-tree";
import { isMac } from "../../shared/platform";
import { RefActions } from "../overlays/ref-actions";

const NOTHING_COLLAPSED: SidebarState = { collapsedSections: [], collapsedFolders: [] };

/** The branches, remotes, worktrees, stashes and tags of the active repository, with a filter, the keyboard and jumps to the graph. */
@Component({
  selector: "app-sidebar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MenuItem, Mascot],
  templateUrl: "./sidebar.html",
  styleUrl: "./sidebar.scss",
})
export class Sidebar {
  protected readonly store = inject(AppStore);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly refActions = inject(RefActions);

  private readonly references = computed(() => this.store.references()[this.store.activeId() ?? ""]);
  protected readonly rows = computed<SidebarRow[]>(() => {
    const references = this.references();
    const id = this.store.activeId();
    if (!references || !id) return [];
    return buildTree(references, this.store.referenceFilter(), this.store.sidebarStates()[id] ?? NOTHING_COLLAPSED);
  });

  /** The row that the keyboard is on, by key. */
  private readonly focusedKey = signal<string | null>(null);
  protected readonly focused = computed(() => {
    const rows = this.rows();
    return rows.find((row) => row.key === this.focusedKey()) ?? rows[0] ?? null;
  });
  protected readonly activeDescendant = computed(() => {
    const focused = this.focused();
    return focused ? `sidebar-row-${this.rows().indexOf(focused)}` : null;
  });

  protected retry(id: string): void {
    this.store.retryRead(id);
  }

  protected setFilter(event: Event): void {
    this.store.setReferenceFilter((event.target as HTMLInputElement).value);
  }

  protected filterKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.store.setReferenceFilter("");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      this.tree().focus();
    }
  }

  protected click(row: SidebarRow, event: MouseEvent): void {
    this.focusedKey.set(row.key);
    this.choose(row, event);
  }

  /** A double-click checks out a branch, local or remote. A single click only jumps to its commit, as before. */
  protected doubleClick(row: SidebarRow): void {
    if (row.hash && (row.kind === "local" || row.kind === "remote-branch")) this.refActions.checkout(row.kind, row.title, row.hash);
  }

  /** Enter, or a click: sections and folders open and close, the rest jump to their commit or open their worktree. */
  private choose(row: SidebarRow, event?: MouseEvent): void {
    const id = this.store.activeId();
    if (!id) return;
    if (row.expandable) {
      if (row.kind === "section") this.store.toggleSection(id, row.collapseKey);
      else this.store.toggleFolder(id, row.collapseKey);
    } else if (row.kind === "worktree") {
      const worktree = row.worktree!;
      if (worktree.missing || worktree.isCurrent) return;
      // The tab id was read when the repository's references were; the tab may have been closed since then.
      if (worktree.tabId && this.store.tabs().some((tab) => tab.id === worktree.tabId)) void this.store.activate(worktree.tabId);
      else void this.store.openPath(worktree.path);
    } else if (row.hash) {
      const compareModifier = isMac() ? event?.metaKey : event?.ctrlKey;
      if (compareModifier) void this.store.compareHash(id, row.hash);
      else void this.store.jumpTo(id, row.hash);
    }
  }

  private setExpanded(row: SidebarRow, open: boolean): void {
    const id = this.store.activeId();
    if (!id || !row.expandable || row.expanded === open || this.store.referenceFilter().trim() !== "") return;
    if (row.kind === "section") this.store.toggleSection(id, row.collapseKey);
    else this.store.toggleFolder(id, row.collapseKey);
  }

  protected keydown(event: KeyboardEvent): void {
    const rows = this.rows();
    const current = this.focused();
    if (!current || event.ctrlKey || event.metaKey || event.altKey) return;
    const at = rows.indexOf(current);
    switch (event.key) {
      case "ArrowDown":
        this.moveTo(rows[Math.min(at + 1, rows.length - 1)]);
        break;
      case "ArrowUp":
        this.moveTo(rows[Math.max(at - 1, 0)]);
        break;
      case "Home":
        this.moveTo(rows[0]);
        break;
      case "End":
        this.moveTo(rows[rows.length - 1]);
        break;
      case "ArrowRight":
        if (current.expandable && !current.expanded) this.setExpanded(current, true);
        else if (current.expandable && rows[at + 1]?.parent === current.key) this.moveTo(rows[at + 1]);
        break;
      case "ArrowLeft":
        if (current.expandable && current.expanded && this.store.referenceFilter().trim() === "") this.setExpanded(current, false);
        else if (current.parent) this.moveTo(rows.find((row) => row.key === current.parent)!);
        break;
      case "Enter":
      case " ":
        this.choose(current);
        break;
      case "Escape":
        if (this.store.referenceFilter() === "") return;
        this.store.setReferenceFilter("");
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private moveTo(row: SidebarRow): void {
    this.focusedKey.set(row.key);
    setTimeout(() => this.element.nativeElement.querySelector('[data-focused="true"]')?.scrollIntoView({ block: "nearest" }));
  }

  private tree(): HTMLElement {
    return this.element.nativeElement.querySelector<HTMLElement>('[role="tree"]')!;
  }

  protected branchTitle(row: SidebarRow): string {
    const branch = row.branch;
    if (!branch?.upstream) return row.title;
    if (branch.otherUpstream) return `${row.title}: tracks ${branch.otherUpstream}, a branch of another name`;
    if (branch.upstreamGone) return `${row.title}: upstream ${branch.upstream} is gone`;
    return `${row.title}: ${branch.ahead} ahead, ${branch.behind} behind ${branch.upstream}`;
  }

  protected worktreeTitle(row: SidebarRow): string {
    return row.worktree?.missing ? `${row.title} (the folder is missing)` : row.title;
  }
}
