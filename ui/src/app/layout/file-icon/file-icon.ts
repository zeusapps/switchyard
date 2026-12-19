import { ChangeDetectionStrategy, Component, computed, input, signal } from "@angular/core";

/**
 * A decorative file or folder icon: a fixed 16 px box that stays empty while there is no icon name or the image cannot be loaded, so
 * that names never move. The icons are the static files that the build copies to file-icons/.
 */
@Component({
  selector: "app-file-icon",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (shown(); as icon) {<img [src]="'file-icons/' + icon + '.svg'" alt="" aria-hidden="true" width="16" height="16" draggable="false" (error)="failed.set(icon)" />}`,
  styleUrl: "./file-icon.scss",
  host: { "aria-hidden": "true" },
})
export class FileIcon {
  /** The icon name from the icon rules, without folder or extension. Null or empty draws the empty box. */
  readonly name = input<string | null>(null);
  /** The name of the icon whose image failed, so that the box stays empty for it without hiding the other names. */
  protected readonly failed = signal<string | null>(null);
  protected readonly shown = computed(() => {
    const name = this.name();
    return name && name !== this.failed() ? name : null;
  });
}
