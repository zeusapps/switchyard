import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import { summaryOf } from "../../state/fake-repository-service";
import { Actions } from "../overlays/actions";
import { DetailsPanel } from "./details-panel";

const HASH = "a".repeat(40);

function setup(summary = summaryOf(HASH, { message: "Subject\n\nBody\n\nCo-authored-by: Claude <noreply@anthropic.com>\nCo-authored-by: Bob Stone <bob@example.test>\nCo-authored-by: Pat Nomail" }), overrides: object = {}) {
  const sources = signal<Record<string, string>>({ "ada@example.test": "/api/avatars/k1", "noreply@anthropic.com": "agent-pictures/claude.svg" });
  const wantPicture = vi.fn();
  const pictureFor = (email: string) => sources()[email.toLowerCase()] ?? null;
  const store = {
    activeSelection: signal({ hash: HASH, index: 0 }),
    activeSummary: signal({ hash: HASH, summary }),
    activeWorkingTreeSelected: signal(false),
    activeTargets: () => [],
    activeChanges: () => undefined,
    changesRead: () => ({}),
    changesBegun: () => ({}),
    activeId: signal("tab"),
    fileListMode: signal("path"),
    shownFileListMode: signal("path"),
    activeOpenSpec: signal(null),
    openSpecReads: () => ({}),
    openSpecFolds: () => ({}),
    openSpecMarks: () => ({}),
    activeDiff: signal(null),
    comparisons: () => ({}),
    selections: () => ({}),
    graphs: () => ({}),
    writes: () => ({}),
    activeFolders: () => undefined,
    activeExpandedFolders: () => ({}),
    loadFileIcons: vi.fn(),
    keyHints: () => false,
    pictureFor: () => pictureFor,
    wantPicture,
    ...overrides,
  };
  TestBed.configureTestingModule({ providers: [{ provide: AppStore, useValue: store }, { provide: Actions, useValue: {} }] });
  const fixture = TestBed.createComponent(DetailsPanel);
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement, sources };
}

describe("DetailsPanel comparison with the uncommitted changes", () => {
  it("names that side, has the switch for the split and no swap", () => {
    const { element } = setup(undefined, {
      activeTargets: () => [{ kind: "compareWorking", base: HASH, sinceSplit: false }],
      comparisons: () => ({ tab: { hash: "", index: -1, swapped: false, sinceSplit: false, working: "second" } }),
      selections: () => ({ tab: { hash: HASH, index: 0 } }),
    });
    const sides = element.querySelector("[data-testid=comparison-sides]")!;
    expect(sides.textContent).toContain(HASH.slice(0, 7));
    expect(sides.textContent).toContain("Uncommitted changes");
    expect(element.querySelector("[data-testid=comparison-since-split]")).not.toBeNull();
    expect(element.querySelector("[data-testid=comparison-swap]")).toBeNull();
  });
});

const source = (element: Element | null) => element?.querySelector("img")?.getAttribute("src") ?? null;

describe("DetailsPanel pictures", () => {
  it("shows the author's 20 px picture before the name in the compact summary", () => {
    const { element } = setup();
    const compact = element.querySelector("[data-testid=commit-compact]")!;
    const picture = compact.querySelector<HTMLElement>("[data-testid=author-picture]")!;
    expect(source(picture)).toBe("/api/avatars/k1");
    expect(picture.style.width).toBe("20px");
    expect(picture.nextElementSibling!.getAttribute("data-testid")).toBe("compact-author");
  });

  it("shows the author's picture in the expanded details, for author and committer who are one, and for an author with a different committer", () => {
    const same = setup();
    (same.element.querySelector("[data-testid=details-toggle]") as HTMLElement).click();
    same.fixture.detectChanges();
    expect(source(same.element.querySelector("[data-testid=commit-details] [data-testid=author]"))).toBe("/api/avatars/k1");

    TestBed.resetTestingModule();
    const other = setup(summaryOf(HASH, { committer: { name: "Cy Other", email: "cy@example.test", time: "2026-11-02T10:00:00Z" } }));
    (other.element.querySelector("[data-testid=details-toggle]") as HTMLElement).click();
    other.fixture.detectChanges();
    expect(source(other.element.querySelector("[data-testid=commit-details] [data-testid=author]"))).toBe("/api/avatars/k1");
    expect(other.element.querySelector("[data-testid=committer] app-person-picture")).toBeNull();
  });

  it("shows initials in the author's circle when there is no picture", () => {
    const { fixture, element, sources } = setup();
    sources.set({});
    fixture.detectChanges();
    const picture = element.querySelector("[data-testid=author-picture]")!;
    expect(picture.querySelector("img")).toBeNull();
    expect(picture.querySelector(".initials")!.textContent).toBe("AE");
  });

  it("gives each co-author a 16 px picture: Claude's built-in one, and initials for a person without a picture or an email", () => {
    const { element } = setup();
    const badges = Array.from(element.querySelectorAll<HTMLElement>("[data-testid=co-author]"));
    expect(badges).toHaveLength(3);
    expect(source(badges[0])).toBe("agent-pictures/claude.svg");
    expect(badges[0].querySelector<HTMLElement>("[data-testid=co-author-picture]")!.style.width).toBe("16px");
    expect(badges[1].querySelector("img")).toBeNull();
    expect(badges[1].querySelector(".initials")!.textContent).toBe("BS");
    expect(badges[1].title).toBe("bob@example.test");
    expect(badges[2].querySelector(".initials")!.textContent).toBe("PN");
  });
});
