import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { ChangeStatus } from "../../core/repository-types";

export const CHANGE_STATUS: Record<ChangeStatus, { letter: string; label: string }> = {
  added: { letter: "A", label: "Added" },
  modified: { letter: "M", label: "Modified" },
  deleted: { letter: "D", label: "Deleted" },
  renamed: { letter: "R", label: "Renamed" },
  copied: { letter: "C", label: "Copied" },
  typeChanged: { letter: "T", label: "Type changed" },
};

/** The shared status mark used by the changed-file list and diff header. */
@Component({
  selector: "app-file-status-badge",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [attr.data-status]="status()" [attr.aria-label]="description()" [title]="description()">{{ info().letter }}</span>`,
  styleUrl: "./file-status-badge.scss",
})
export class FileStatusBadge {
  readonly status = input.required<ChangeStatus>();
  readonly untracked = input(false);
  readonly conflicted = input(false);
  protected readonly info = computed(() => CHANGE_STATUS[this.status()]);
  protected readonly description = computed(() => {
    const special = [this.untracked() ? "untracked" : "", this.conflicted() ? "conflicted" : ""].filter(Boolean);
    return [this.info().label, ...special].join(", ");
  });
}
