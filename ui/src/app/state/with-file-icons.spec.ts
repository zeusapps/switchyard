import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { signalStore, withProps } from "@ngrx/signals";
import { FileIconService } from "../core/file-icons/file-icon-service";
import { IconRules } from "../core/file-icons/file-icon-rules";
import { ThemeKind } from "../core/themes/theme-mapping";
import { withFileIcons } from "./with-file-icons";

const rules: IconRules = {
  file: "file",
  folder: "folder",
  folderOpen: "folder-open",
  fileNames: {},
  fileExtensions: { toml: "toml", ts: "typescript" },
  languageIds: {},
  folderNames: {},
  folderNamesOpen: {},
  languages: {},
  light: { fileNames: {}, fileExtensions: { toml: "toml_light" }, languageIds: {}, folderNames: {}, folderNamesOpen: {} },
};

const Store = signalStore(
  { providedIn: "root", protectedState: false },
  withProps(() => {
    const shown = signal<ThemeKind>("dark");
    return { shown, visibleKind: shown.asReadonly() };
  }),
  withFileIcons(),
);

function setup(load: () => Promise<IconRules>) {
  const service = { load: vi.fn(load) };
  TestBed.configureTestingModule({ providers: [{ provide: FileIconService, useValue: service }] });
  return { store: TestBed.inject(Store), service };
}

describe("withFileIcons", () => {
  it("loads nothing until asked, then loads the rules once", async () => {
    const { store, service } = setup(async () => rules);
    expect(service.load).not.toHaveBeenCalled();
    expect(store.fileIconFor()("a.ts", "file")).toBeNull();

    store.loadFileIcons();
    store.loadFileIcons();
    await vi.waitFor(() => expect(store.fileIconFor()("a.ts", "file")).toBe("typescript"));
    store.loadFileIcons();
    expect(service.load).toHaveBeenCalledTimes(1);
  });

  it("follows the color mode, and a preview of the other mode", async () => {
    const { store } = setup(async () => rules);
    store.loadFileIcons();
    await vi.waitFor(() => expect(store.fileIconFor()("a.toml", "file")).toBe("toml"));
    store.shown.set("light");
    expect(store.fileIconFor()("a.toml", "file")).toBe("toml_light");
    store.shown.set("dark");
    expect(store.fileIconFor()("a.toml", "file")).toBe("toml");
  });

  it("keeps answering no icon, without a second request, when the rules cannot be loaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { store, service } = setup(() => Promise.reject(new Error("GET file-icons/rules.json returned 404")));
    store.loadFileIcons();
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled());
    store.loadFileIcons();
    expect(store.fileIconFor()("a.ts", "file")).toBeNull();
    expect(store.fileIconFor()("src", "folder-open")).toBeNull();
    expect(service.load).toHaveBeenCalledTimes(1);
  });
});
