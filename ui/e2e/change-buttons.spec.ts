import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, gutterOf, openWorkingTree } from "./writing";

/** The buttons and the counter for the changes of a code diff, beside the keys, in both layouts of the diff. */
const sandbox = new Sandbox();
test.afterAll(async () => sandbox.dispose());

const CHANGED = [10, 40, 70, 100, 130, 160, 190];
const numbered = (changed: number[] = []) => Array.from({ length: 200 }, (_, index) => (changed.includes(index) ? `changed ${index}` : `line ${index}`)).join("\n") + "\n";

const viewport = (page: Page) => page.getByTestId("diff-viewport");
const count = (page: Page) => page.getByTestId("code-change-count");
const previous = (page: Page) => page.getByTestId("code-previous-change");
const next = (page: Page) => page.getByTestId("code-next-change");
// The cursor of a change stands on its first changed line, which is the removed one.
const cursorText = (page: Page, text: string) => viewport(page).locator(".cursor-line").getByText(text, { exact: true });
const stepDown = (page: Page) => page.keyboard.press("ControlOrMeta+ArrowDown");

/** The line stands in the middle of the view, within two rows. */
async function expectCentered(page: Page, line: Locator): Promise<void> {
  await expect.poll(async () => {
    const [at, view] = [await line.boundingBox(), await viewport(page).boundingBox()];
    return at && view ? Math.abs(at.y + at.height / 2 - (view.y + view.height / 2)) : Number.POSITIVE_INFINITY;
  }).toBeLessThanOrEqual(40);
}

for (const layout of ["unified", "sideBySide"] as const) {
  test(`the buttons step through the changes of a code diff as the keys do, ${layout}`, async ({ openApp }) => {
    const page = await openApp(async (p) => {
      await p.context().request.put("/api/preferences", { data: { diffLayout: layout } });
    });
    const repo = sandbox.create(`steps-${layout}`);
    repo.write("a.txt", numbered());
    repo.write("b.txt", "one\n");
    repo.write("c.txt", "kept\n");
    commitAll(repo, "Start");
    repo.write("a.txt", numbered(CHANGED));
    repo.write("b.txt", "two\n");
    await openWorkingTree(page, repo);
    await page.getByTestId("file-list").getByText("a.txt").click();
    await page.getByTestId("whole-file").check();

    await expect(count(page)).toHaveText("7 changes");
    await expect(previous(page)).toBeDisabled();
    const place = (await next(page).boundingBox())!.x;
    await next(page).click();
    await expect(count(page)).toHaveText("1 of 7");
    // The button stays where the pointer is.
    expect((await next(page).boundingBox())!.x).toBe(place);
    await next(page).click();
    await expect(count(page)).toHaveText("2 of 7");
    await expect(cursorText(page, "line 40")).toBeVisible();
    await expectCentered(page, cursorText(page, "line 40"));

    // The key and the button agree.
    await stepDown(page);
    await expect(count(page)).toHaveText("3 of 7");
    await previous(page).click();
    await expect(count(page)).toHaveText("2 of 7");
    await expect(cursorText(page, "line 40")).toBeVisible();

    // A click that moves the cursor.
    await stepDown(page);
    const gutter = layout === "unified" ? gutterOf(page, "changed 40") : page.getByTestId("diff-side-new").filter({ hasText: "changed 40" }).getByTestId("line-gutter");
    await gutter.click();
    await expect(count(page)).toHaveText("2 of 7");
    await page.keyboard.press("Escape");
    await expect(count(page)).toHaveText("2 of 7");

    // At the last change: by the button, whose key then goes on to the next file.
    for (let at = 3; at <= 7; at++) {
      await next(page).click();
      await expect(count(page)).toHaveText(`${at} of 7`);
    }
    await expect(next(page)).toBeDisabled();
    await expect(previous(page)).toBeEnabled();

    // The button that the click made unavailable does not hold the key back.
    await stepDown(page);
    await expect(page.getByTestId("diff-path")).toHaveText("b.txt");
    await expect(count(page)).toHaveText("1 of 1");

    // A new read of the file starts over.
    await page.getByTestId("file-list").getByText("a.txt").click();
    await expect(count(page)).toHaveText("7 changes");
    await next(page).click();
    await expect(count(page)).toHaveText("1 of 7");
    repo.write("a.txt", numbered([...CHANGED, 120]));
    await expect(count(page)).toHaveText("8 changes");

    // An unchanged file has no changes to step through.
    await page.getByTestId("mode-all").click();
    await page.getByTestId("file-list").getByText("c.txt").click();
    await expect(page.getByTestId("diff-kind")).toHaveText("Unchanged");
    await expect(viewport(page)).toContainText("kept");
    await expect(count(page)).toHaveCount(0);
    await expect(next(page)).toHaveCount(0);
  });
}

test("a click of a change button gives the keyboard to the diff, and a press by key leaves it on the button", async ({ openApp }) => {
  const page = await openApp();
  const repo = sandbox.create("keys-after-a-button");
  repo.write("a.txt", numbered());
  commitAll(repo, "Start");
  repo.write("a.txt", numbered(CHANGED));
  await openWorkingTree(page, repo);
  await page.getByTestId("file-list").getByText("a.txt").click();
  await expect(count(page)).toHaveText("7 changes");

  await next(page).click();
  await expect(viewport(page)).toBeFocused();
  await page.keyboard.press("Shift+Space");
  // The change is staged, and no step was taken: the cursor went on to the first of the six that are left.
  await expect(count(page)).toHaveText("1 of 6");
  expect(repo.git("show", ":a.txt").trim()).toBe(numbered([10]).trim());

  await next(page).focus();
  await page.keyboard.press("Enter");
  await expect(count(page)).toHaveText("2 of 6");
  await expect(next(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(count(page)).toHaveText("3 of 6");
  await expect(next(page)).toBeFocused();
});
