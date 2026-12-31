import { Injectable, signal, untracked } from "@angular/core";
import { FITTED, Zoom, otherFile } from "./zoom";

/**
 * The zoom of the pictures, for as long as the page: one for the app, not saved. It belongs to the file that was opened last; another
 * file takes over the way and starts at its top.
 */
@Injectable({ providedIn: "root" })
export class PictureZoom {
  private readonly last = signal<{ file: string; zoom: Zoom }>({ file: "", zoom: FITTED });

  /** The zoom for a file. */
  of(file: string): Zoom {
    const last = this.last();
    return last.file === file ? last.zoom : otherFile(last.zoom);
  }

  set(file: string, zoom: Zoom): void {
    this.last.set({ file, zoom });
  }

  /** A file was opened, with a picture or without one: the place of the file before it is gone. */
  open(file: string): void {
    untracked(() => {
      if (this.last().file !== file) this.set(file, this.of(file));
    });
  }
}
