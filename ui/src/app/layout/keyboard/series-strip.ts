import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { Keys } from "./keys";

/** The strip at the bottom of the window while a key series waits: the second keys and what they run. */
@Component({
  selector: "app-series-strip",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      @if (keys.series(); as series) {
        <div class="strip" data-testid="series-strip">
          <kbd class="leader">{{ series.leader }}</kbd>
          @for (entry of series.keys; track entry.key) {
            <span class="entry" data-testid="series-key" [class.unavailable]="!!entry.unavailable" [attr.title]="entry.unavailable"><kbd>{{ entry.key }}</kbd> {{ entry.title }}</span>
          }
          <span class="entry cancel"><kbd>Esc</kbd> Cancel</span>
        </div>
      }
    </div>
  `,
  styles: `
    .strip {
      position: fixed;
      z-index: 20;
      left: 50%;
      bottom: 36px;
      transform: translateX(-50%);
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px 16px;
      width: max-content;
      max-width: calc(100% - 24px);
      padding: 8px 14px;
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 10px 32px var(--shadow);
      font-size: var(--text-md);
    }
    .unavailable, .cancel { color: var(--muted); }
  `,
})
export class SeriesStrip {
  protected readonly keys = inject(Keys);
}
