import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { Repo, Sandbox } from "./repository";
import { menuItem } from "./branches";
import { bar, conflicting, dragAndDrop, entryOf, featureAhead, localRow, mascot, mergeInApp, open, poses, recordPoses } from "./integration";
import { press, selectWorkingTree } from "./writing";

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());


async function resolveAll(page: Page, repo: Repo): Promise<void> {
  await selectWorkingTree(page);
  for (const file of ["shared.txt", "other.txt"]) {
    repo.write(file, "one\nboth\nthree\n");
    await press(entryOf(page, file), "mark-resolved-file");
  }
}

test.describe("the mascot during merges and conflicts", () => {
  test("pulls the lever once after a merge and rests", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "mm-lever"));
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    await recordPoses(page);
    await mergeInApp(page);
    await expect(mascot(page)).toHaveAttribute("data-pose", "merge");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 5000 });
    expect((await poses(page)).filter((pose) => pose === "merge")).toHaveLength(1);
  });

  test("pulls the lever after a fast-forward as well", async ({ signedIn: page }) => {
    await open(page, featureAhead(sandbox, "mm-ff"));
    await recordPoses(page);
    await dragAndDrop(page, localRow(page, "feature"), localRow(page, "main"));
    await menuItem(page, "Fast-forward main to feature").click();
    await expect(mascot(page)).toHaveAttribute("data-pose", "merge");
  });

  test("shows no lever in calm mode", async ({ openApp }) => {
    const page = await openApp();
    await page.request.put("/api/preferences", { data: { calmMode: true } });
    await page.reload();
    await open(page, featureAhead(sandbox, "mm-calm"));
    await recordPoses(page);
    await mergeInApp(page);
    await expect.poll(async () => (await page.request.get("/api/repositories")).ok()).toBe(true);
    await expect(page.getByTestId("graph").locator('[data-testid="node"][data-node="merge"]')).toHaveCount(1);
    expect(await poses(page)).not.toContain("merge");
  });

  test("holds the conflict pose while files are conflicted, turns the signal green once at the last resolution, and rests", async ({ signedIn: page }) => {
    const repo = await open(page, conflicting(sandbox, "mm-conflict"));
    await recordPoses(page);
    await mergeInApp(page);
    await expect(bar(page)).toBeVisible();
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    // Proves that the pose is held, well beyond the time of a reaction.
    await page.waitForTimeout(2500);
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    await resolveAll(page, repo);
    await expect.poll(() => poses(page)).toContain("signalGreen");
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting", { timeout: 5000 });
    const seen = await poses(page);
    expect(seen.filter((pose) => pose === "signalGreen")).toHaveLength(1);
    expect(seen.indexOf("conflict")).toBeLessThan(seen.indexOf("signalGreen"));
    // Continue ends the merge without another reaction.
    await page.getByTestId("operation-continue").click();
    await expect(bar(page)).toHaveCount(0);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    expect((await poses(page)).filter((pose) => pose === "signalGreen")).toHaveLength(1);
  });

  test("plays nothing when the merge is aborted", async ({ signedIn: page }) => {
    await open(page, conflicting(sandbox, "mm-abort"));
    await recordPoses(page);
    await mergeInApp(page);
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    await page.getByTestId("operation-abort").click();
    // He gets to the question after a move. The answer waits for him, so that the poses below do not depend on the speed.
    await expect(page.locator("dialog [data-testid=mascot]")).toHaveAttribute("data-pose", "resting");
    await page.getByTestId("confirmation-confirm").click();
    await expect(bar(page)).toHaveCount(0);
    await expect(mascot(page)).toHaveAttribute("data-pose", "resting");
    // Proves that no reaction follows the abort.
    await page.waitForTimeout(1500);
    // At rest, the conflict, at rest beside the question, the conflict until git has aborted, and at rest: no reaction.
    expect(await poses(page)).toEqual(["resting", "conflict", "resting", "conflict", "resting"]);
  });

  test("holds the conflict pose still with reduced motion", async ({ openApp }) => {
    const page = await openApp(undefined, { reducedMotion: "reduce" });
    await open(page, conflicting(sandbox, "mm-reduced"));
    await mergeInApp(page);
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
  });

  test("holds the conflict pose in calm mode, without motion", async ({ openApp }) => {
    const page = await openApp();
    await page.request.put("/api/preferences", { data: { calmMode: true } });
    await page.reload();
    await open(page, conflicting(sandbox, "mm-calm-conflict"));
    await mergeInApp(page);
    await expect(mascot(page)).toHaveAttribute("data-pose", "conflict");
    await expect(mascot(page).locator("svg")).toHaveClass(/still/);
  });
});
