import { Injectable, signal } from "@angular/core";
import { ColorMode, IconKind, IconRules, iconFor } from "./file-icon-rules";
import { requestJson } from "../http";

/** Loads the icon rules once, on first use, and chooses icons from them. Nothing is requested at startup. */
@Injectable({ providedIn: "root" })
export class FileIconService {
  private readonly loaded = signal<IconRules | null>(null);
  private requested = false;

  /** The icon name for a file or folder name, or null until the rules have loaded or when they cannot be loaded. */
  iconFor(name: string, kind: IconKind, mode: ColorMode): string | null {
    this.load();
    return iconFor(name, kind, mode, this.loaded());
  }

  private load(): void {
    if (this.requested) return;
    this.requested = true;
    // A failure keeps the rules empty for the rest of the session: rows keep their empty space and nothing is retried.
    requestJson<IconRules>("file-icons/rules.json").then(
      (rules) => this.loaded.set(rules),
      () => undefined,
    );
  }
}
