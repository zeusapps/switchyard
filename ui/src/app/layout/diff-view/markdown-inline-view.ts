import { ChangeDetectionStrategy, Component, forwardRef, input } from "@angular/core";
import { MarkdownInline } from "./markdown-preview";

@Component({
  selector: "app-markdown-inline-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [forwardRef(() => MarkdownInlineView)],
  templateUrl: "./markdown-inline-view.html",
  styleUrl: "./markdown-inline-view.scss",
})
export class MarkdownInlineView {
  readonly item = input.required<MarkdownInline>();
  /** Set inside a table cell: a long path there may break after "/", "_" or "." (a zero-width break opportunity that is not copied). Prose never gets them. */
  readonly breaks = input(false);
  protected segments(): string[] { return this.breaks() ? this.item().text.split(/(?<=[/_.])(?=[\p{L}\p{N}])/u) : [this.item().text]; }
  protected destinationSegments(): string[] { return (this.item().destinationExcerpt ?? "").split(/(?<=[/_.])(?=[\p{L}\p{N}])/u); }
  protected children() { return this.item().children ?? []; }
}
