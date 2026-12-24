import { TestBed } from "@angular/core/testing";
import { HistoryPicture } from "./history-picture";
import { sentenceOf, type Picture } from "./integration-words";

const picture = (top: number, bottom: number, action: Picture["action"], mover: Picture["mover"] = "top"): Picture => ({
  top: { name: "main", count: top }, bottom: { name: "feature", count: bottom }, action, mover, merges: 0,
});

function render(shown: Picture) {
  const fixture = TestBed.createComponent(HistoryPicture);
  fixture.componentRef.setInput("picture", shown);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const dots = () => Array.from(host.querySelectorAll("[data-dot]")).map((dot) => `${dot.getAttribute("data-dot")} ${dot.getAttribute("cx")},${dot.getAttribute("cy")}`);
  const label = (side: number) => host.querySelector(`[data-label="${side}"]`)!;
  const text = (side: number) => label(side).firstChild!.textContent!.trim();
  return { host, dots, label, text };
}

it("draws a dot for each commit of a side after the common one, and at most three with the number in the name", () => {
  const now = render(picture(1, 2, "now"));
  expect(now.dots()).toEqual(["commit 16,24", "commit 48,24", "commit 48,48", "commit 80,48"]);
  expect([now.text(0), now.text(1)]).toEqual(["main", "feature"]);
  expect(now.host.getAttribute("aria-hidden")).toBe("true");
  const many = render(picture(0, 12, "now"));
  expect(many.dots()).toHaveLength(4);
  expect(many.text(1)).toBe("feature · 12 commits");
});

it("cuts a long name and keeps the full one for the pointer", () => {
  const name = "feature/a-very-long-branch-name-indeed";
  const shown = render({ ...picture(1, 1, "now"), bottom: { name, count: 1 } });
  expect(shown.text(1)).toBe("feature/a-very-long…");
  expect(shown.label(1).querySelector("title")!.textContent).toBe(name);
});

it("keeps the dots that an action does not change at their places", () => {
  const now = render(picture(1, 2, "now")).dots();
  const merge = render(picture(1, 2, "merge")).dots();
  const rebase = render(picture(1, 2, "rebase", "bottom")).dots();
  // The merge commit is new, is a ring, and is on the branch that changes.
  expect(merge).toEqual([...now, "merge 112,24"]);
  // The old commits stay where they were, faint; the dashed copies follow the other branch's commit on its row.
  expect(rebase).toEqual(["commit 16,24", "commit 48,24", "replaced 48,48", "replaced 80,48", "copy 80,24", "copy 112,24"]);
  // A fast-forward makes no commit.
  expect(render(picture(0, 2, "fastForward")).dots()).toEqual(render(picture(0, 2, "now")).dots());
});

it("writes a copied branch's name on the line of the dots it moved to, when there is room", () => {
  const line = (shown: Picture, side: number) => render(shown).label(side).getAttribute("y");
  expect(line(picture(1, 2, "rebase", "bottom"), 1)).toBe(line(picture(1, 2, "rebase", "bottom"), 0));
  // A fast-forward puts both names at one dot, so each keeps its own line.
  expect(line(picture(0, 2, "fastForward"), 0)).not.toBe(line(picture(0, 2, "fastForward"), 1));
});

it("shows a rebase that leaves merge commits out, also when the branch already contains the other one", () => {
  const merged = (top: number, bottom: number, merges: number): Picture => ({ ...picture(top, bottom, "rebase", "bottom"), merges });
  expect(sentenceOf(merged(0, 3, 1), 2)).toBe(
    "feature's commits are copied into one straight line on top of main, without the merge commit. The old ones are replaced. 2 of them are already on a remote, so feature will need a force push.",
  );
  // Three commits stay faint where they were, and only the two that are not merges are drawn again.
  expect(render(merged(0, 3, 1)).dots().join(" ").match(/copy|replaced/g)).toEqual(["replaced", "replaced", "replaced", "copy", "copy"]);
  expect(render(merged(0, 5, 1)).text(1)).toBe("feature · 4 commits");
  expect(render(merged(0, 4, 2)).text(1)).toBe("feature");
  expect(sentenceOf(merged(0, 1, 1))).toBe("feature has only a merge commit of its own, and a rebase leaves it out, so feature moves to main's last commit.");
  expect(render(merged(0, 1, 1)).dots().join()).not.toContain("copy");
});

it("says what happens in one sentence, and speaks of a force push only when a remote has commits", () => {
  expect(sentenceOf(picture(0, 2, "fastForward"))).toBe("main has nothing of its own, so it just moves up to feature. No new commit.");
  expect(sentenceOf(picture(1, 2, "merge"))).toBe("Every commit stays as it is. One new commit on main joins the two sides.");
  const rebase = "feature's commits are copied and put on top of main, in one straight line. The old ones are replaced.";
  expect(sentenceOf(picture(1, 2, "rebase", "bottom"))).toBe(rebase);
  expect(sentenceOf(picture(1, 2, "rebase", "bottom"), 2)).toBe(`${rebase} 2 of them are already on a remote, so feature will need a force push.`);
  // A rebase onto a commit that the branch already has changes nothing, and draws no copy.
  expect(sentenceOf(picture(0, 2, "rebase", "bottom"))).toBe("feature already has every commit of main, so nothing changes.");
  expect(render(picture(0, 2, "rebase", "bottom")).dots().join()).not.toContain("copy");
});
