import { TestBed } from "@angular/core/testing";
import { HistoryPicture } from "./history-picture";
import { remoteWords, sentenceOf, type Picture } from "./integration-words";

const picture = (top: number, bottom: number, action: Picture["action"], mover: Picture["mover"] = "top"): Picture => ({
  top: { name: "main", count: top }, bottom: { name: "feature", count: bottom }, action, mover, merges: 0, kept: 0,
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

it("cuts a long name in the middle, never the count, and keeps the full name for the pointer", () => {
  const long = (name: string, count: number) => render({ ...picture(1, 1, "now"), bottom: { name, count } });
  const merge = long("change/explain-to-people-what-a-merge-and-a-rebase", 1);
  expect(merge.text(1)).toMatch(/^change\/.+….+rebase$/);
  expect(merge.label(1).querySelector("title")!.textContent).toBe("change/explain-to-people-what-a-merge-and-a-rebase");
  expect(long("change/explain-to-people-what-a-merge-and-a-revert", 1).text(1)).not.toBe(merge.text(1));
  expect(long("WWWWWWWWWWWWWWWWWWWWWW-WORK", 11).text(1)).toMatch(/^W+…W*-?WORK · 11 commits$/);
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
});

it("puts both names side by side at the one dot where two branches end", () => {
  const onlyMerge: Picture = { ...picture(1, 1, "rebase", "bottom"), merges: 1 };
  for (const shown of [onlyMerge, picture(0, 2, "fastForward")]) {
    const drawn = render(shown);
    expect(drawn.label(0).getAttribute("y")).toBe(drawn.label(1).getAttribute("y"));
    expect(Number(drawn.label(1).getAttribute("x"))).not.toBe(Number(drawn.label(0).getAttribute("x")));
    expect(drawn.host.querySelector(".stem")).toBeNull();
  }
  // The only merge commit goes: both names are on the upper row, away from the faint dot below.
  expect(render(onlyMerge).label(1).getAttribute("y")).toBe("11");
});

it("keeps the commits that git keeps solid, and copies only the ones after them", () => {
  const kept: Picture = { ...picture(0, 3, "rebase", "bottom"), merges: 1, kept: 1 };
  expect(render(kept).dots()).toEqual(["commit 16,24", "commit 48,48", "replaced 80,48", "replaced 112,48", "copy 80,24"]);
  expect(sentenceOf(kept)).toBe("1 of feature's commits stays as it is. 1 is copied after them, and replaces its old one, without the merge commit.");
  expect(sentenceOf({ ...kept, merges: 1, kept: 2 }, 1, true)).toBe(
    "2 of feature's commits stay as they are. A rebase only leaves the merge commit out. 1 of them is already on a remote, so feature will need a force push.",
  );
});

it("shows a rebase that leaves merge commits out, also when the branch already contains the other one", () => {
  const merged = (top: number, bottom: number, merges: number): Picture => ({ ...picture(top, bottom, "rebase", "bottom"), merges });
  expect(sentenceOf(merged(0, 3, 1), 2, true)).toBe(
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
  expect(sentenceOf(picture(1, 2, "rebase", "bottom"), 2, true)).toBe(`${rebase} 2 of them are already on a remote, so feature will need a force push.`);
  // On a remote branch that a push of feature does not go to, nothing needs a force push.
  expect(sentenceOf(picture(1, 2, "rebase", "bottom"), 2)).toBe(`${rebase} 2 of them are also on another remote branch, which keeps the old ones.`);
  expect(remoteWords("1 commit of feature", 1, "feature", false)).toBe("1 commit of feature is also on another remote branch, which keeps the old one.");
  // A rebase onto a commit that the branch already has changes nothing, and draws no copy.
  expect(sentenceOf(picture(0, 2, "rebase", "bottom"))).toBe("feature already has every commit of main, so nothing changes.");
  expect(render(picture(0, 2, "rebase", "bottom")).dots().join()).not.toContain("copy");
});
