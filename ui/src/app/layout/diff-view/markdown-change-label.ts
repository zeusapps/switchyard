import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import { MarkdownChangeKind } from "./markdown-preview";

/**
 * Marks a change stop: a compact sign for sighted readers and a status name for screen readers. Neither takes part in selection, so
 * a copied passage never contains them. The status words are not drawn.
 */
@Component({
  selector: "app-markdown-change-label",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="markdown-change-label">@if (sign()) {<span class="markdown-sign-line" aria-hidden="true"><span class="markdown-sign" [class.added]="change() === 'added'" [class.removed]="change() === 'removed'">{{ sign() }}</span></span>}<span class="markdown-status-name">{{ name() }}</span></span>`,
  styleUrl: "./markdown-change-label.scss",
})
export class MarkdownChangeLabel {
  readonly change = input<MarkdownChangeKind | null>(null);
  readonly versionLabel = input<string | null>(null);
  protected readonly sign = computed(() => this.change() === "added" ? "+" : this.change() === "removed" ? "−" : "");
  protected readonly name = computed(() => this.versionLabel() ?? (this.change() === "removed" ? "Removed" : this.change() === "added" ? "Added" : "Changed"));
}
