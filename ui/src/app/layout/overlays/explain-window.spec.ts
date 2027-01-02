import { TestBed } from "@angular/core/testing";
import { AppStore } from "../../state/app.store";
import type { Explanation } from "../../state/with-overlay";
import { ExplainWindow } from "./explain-window";
import { RefActions } from "./ref-actions";

const choice = { available: true, branch: "feature", checkedOutHere: true, worktree: null };
const options = (source: string, target: string, sourceCommits: number, targetCommits: number) => ({
  source, sourceHash: `${source}-hash`, sourceIsRemote: false, target, targetHash: `${target}-hash`, targetIsRemote: false,
  contained: false, canFastForward: false, pushedCommits: 0, sourceCommits, targetCommits, sourceMerges: 0, keptCommits: 0, forcePush: false, fastForward: { ...choice, available: false }, merge: choice, rebase: choice,
});

function open(pull: boolean, refs: unknown) {
  const explanation: Explanation = { id: "tab", head: "feature", name: "other", intoHead: options("other", "feature", 2, 1), headOnto: options("feature", "other", 1, 2), pull };
  TestBed.configureTestingModule({ providers: [{ provide: RefActions, useValue: refs }, { provide: AppStore, useValue: { keyHints: () => false } }] });
  const fixture = TestBed.createComponent(ExplainWindow);
  fixture.componentRef.setInput("explanation", explanation);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const buttons = () => Array.from(host.querySelectorAll<HTMLButtonElement>(".choice button"));
  let closed = 0;
  fixture.componentInstance.closed.subscribe(() => closed++);
  return { explanation, host, buttons, closed: () => closed };
}

it("shows each action that can run with a button of the entry's name, and no button is the default", () => {
  const refs = { integrate: vi.fn(), pullFromExplanation: vi.fn() };
  const window = open(false, refs);
  expect(window.buttons().map((button) => button.textContent!.trim())).toEqual(["Merge other into feature", "Rebase feature onto other"]);
  // The first focus is the title: Enter chooses nothing.
  expect(window.host.querySelector("[autofocus]")!.tagName).toBe("H2");
  expect(window.host.textContent).toContain("Like a wedding");
  expect(window.host.textContent).toContain("Like moving house");
  expect(window.host.textContent).toContain("Switchyard has no squash merge");
  window.buttons()[1].click();
  expect(window.closed()).toBe(1);
  expect(refs.integrate).toHaveBeenCalledWith(window.explanation.headOnto, "rebase");
});

it("names the buttons of a pull as the entries of a pull, and they run the pull", () => {
  const refs = { integrate: vi.fn(), pullFromExplanation: vi.fn() };
  const window = open(true, refs);
  expect(window.buttons().map((button) => button.textContent!.trim())).toEqual(["Pull and merge", "Pull and rebase"]);
  window.buttons()[0].click();
  expect(refs.pullFromExplanation).toHaveBeenCalledWith(window.explanation, "merge");
  expect(refs.integrate).not.toHaveBeenCalled();
});
