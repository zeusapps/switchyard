import type { Page } from "@playwright/test";
import { test, expect } from "./app";
import { Repo, Sandbox } from "./repository";
import { commitAll, entries, graph, openRepo, openWorkingTree, selectWorkingTree, waitForWorkingTreeRow } from "./writing";

// The list is shorter or taller here without a resize of the window: the commit message box and the details of a commit take its room.
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

const list = (page: Page) => page.getByTestId("file-list");
const description = (page: Page) => page.getByTestId("commit-description");
const name = (index: number) => `file${String(index).padStart(2, "0")}.txt`;
const lines = (count: number) => Array.from({ length: count }, (_, index) => `Line ${index + 1}`).join("\n");
const COUNT = 60;
const LAST = COUNT - 1;

/** A commit that adds more files than the list shows, and a change of each of them in the working tree. */
function manyFiles(repoName: string, body?: string): Repo {
  const repo = sandbox.create(repoName);
  for (let index = 0; index < COUNT; index++) repo.write(name(index), "one\n");
  commitAll(repo, body ? `Add the files\n\n${body}` : "Add the files");
  for (let index = 0; index < COUNT; index++) repo.write(name(index), "one\ntwo\n");
  return repo;
}

async function openManyFiles(page: Page, repo: Repo): Promise<void> {
  await openWorkingTree(page, repo);
  await expect(entries(page).first()).toBeVisible();
}

const height = async (page: Page) => Math.round((await list(page).boundingBox())!.height);

/** Puts a long message into the box and leaves the keyboard where it is, as a draft that arrives does. */
const messageArrives = (page: Page, text: string) =>
  description(page).evaluate((field: HTMLTextAreaElement, value) => {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, text);

/** The cursor's file, and by how many pixels its row reaches under the pinned header or below the bottom edge of the list. */
const cursorPlace = (page: Page) =>
  list(page).evaluate((element) => {
    const row = element.querySelector(".row.cursor");
    if (!row) return { file: null, above: 0, below: 0 };
    const box = row.getBoundingClientRect();
    const top = element.getBoundingClientRect().top;
    const covered = element.parentElement!.querySelector(".sticky-clip")?.getBoundingClientRect().bottom ?? top;
    return {
      file: row.querySelector("[data-testid=file-name]")?.textContent ?? null,
      above: Math.max(0, Math.round(covered - box.top)),
      below: Math.max(0, Math.round(box.bottom - (top + element.clientHeight))),
    };
  });

const inside = (page: Page, index: number) => expect.poll(() => cursorPlace(page), `the row of ${name(index)} in a list ${COUNT} files long`).toEqual({ file: name(index), above: 0, below: 0 });

const scrollTop = (page: Page) => list(page).evaluate((element) => Math.round(element.scrollTop));

/** Waits for a painted frame: the list's resize observer has run for the size that the list has now. */
const painted = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/** How far the list is from its end. */
const fromEnd = (page: Page) => list(page).evaluate((element) => Math.round(element.scrollHeight - element.clientHeight - element.scrollTop));

async function arrowDownTo(page: Page, from: number, to: number): Promise<void> {
  for (let index = from + 1; index <= to; index++) {
    await page.keyboard.press("ArrowDown");
    await inside(page, index);
  }
}

async function cursorOnFirstFile(page: Page): Promise<void> {
  await entries(page).first().click();
  await expect(list(page)).toBeFocused();
  await inside(page, 0);
}

test("after the commit message box grew, the arrow keys keep the cursor's row in the list, to its end", async ({ signedIn: page }) => {
  await openManyFiles(page, manyFiles("grown-box"));
  const tall = await height(page);
  await description(page).fill(lines(18));
  await expect.poll(() => height(page)).toBeLessThan(tall - 150);

  await cursorOnFirstFile(page);
  await arrowDownTo(page, 0, LAST);
  await expect.poll(() => fromEnd(page)).toBe(0);
});

test("when the message is cleared, rows fill the taller list", async ({ signedIn: page }) => {
  // A tall window, so that the list grows by more than the rows that are drawn beyond its view.
  await page.setViewportSize({ width: 1440, height: 1400 });
  const repo = manyFiles("cleared-message");
  await openManyFiles(page, repo);
  await description(page).fill(lines(60));
  // The list is made anew while the message is long, so it starts out short.
  await graph(page).getByText("Add the files", { exact: true }).click();
  await expect(page.getByTestId("commit-box")).toBeHidden();
  await selectWorkingTree(page);
  await expect(description(page)).toHaveValue(lines(60));
  await expect(entries(page).first()).toBeVisible();
  const short = await height(page);
  await list(page).evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  await expect(entries(page).filter({ hasText: name(LAST) })).toBeVisible();

  await description(page).fill("");

  await expect.poll(() => height(page)).toBeGreaterThan(short + 500);
  /** The height of the band at the bottom of the list that no row covers. */
  await expect.poll(() => list(page).evaluate((element) => {
    const rows = [...element.querySelectorAll(".row")].map((row) => row.getBoundingClientRect().bottom);
    return Math.max(0, Math.round(element.getBoundingClientRect().top + element.clientHeight - Math.max(...rows)));
  })).toBe(0);
});

test("a list that gets shorter under the keyboard scrolls the cursor's row back into it", async ({ signedIn: page }) => {
  await openManyFiles(page, manyFiles("shorter-under-cursor"));
  const tall = await height(page);
  await cursorOnFirstFile(page);
  // The last file that the list shows whole: the header of the group takes the first row.
  const low = Math.floor(tall / 26) - 2;
  await arrowDownTo(page, 0, low);

  await messageArrives(page, lines(18));

  await expect.poll(() => height(page)).toBeLessThan(tall - 150);
  await expect(list(page)).toBeFocused();
  await inside(page, low);
});

test("a list that the user scrolled away from the cursor stays where it is when it gets shorter", async ({ signedIn: page }) => {
  await openManyFiles(page, manyFiles("scrolled-away"));
  const tall = await height(page);
  await cursorOnFirstFile(page);
  await arrowDownTo(page, 0, 1);

  // Far enough that the cursor's row leaves the view, and far from the end of the list.
  await list(page).hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => scrollTop(page)).toBe(400);
  await messageArrives(page, lines(18));

  await expect.poll(() => height(page)).toBeLessThan(tall - 150);
  await painted(page);
  await expect(list(page)).toBeFocused();
  expect(await scrollTop(page)).toBe(400);
});

test("an arrow at the last row brings that row back into the list", async ({ signedIn: page }) => {
  await openManyFiles(page, manyFiles("arrow-at-end"));
  const tall = await height(page);
  await cursorOnFirstFile(page);
  await page.keyboard.press("End");
  await inside(page, LAST);
  // The keyboard is in the box while the list gets shorter, so the list does not scroll.
  await description(page).fill(lines(18));
  await expect.poll(() => height(page)).toBeLessThan(tall - 150);
  await page.getByTestId("commit-summary").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(list(page)).toBeFocused();
  await painted(page);
  expect((await cursorPlace(page)).below).toBeGreaterThan(0);

  await page.keyboard.press("ArrowDown");

  await inside(page, LAST);
});

test("in the files of a commit whose details are expanded, the arrow keys keep the cursor's row in the list", async ({ signedIn: page }) => {
  await openRepo(page, manyFiles("commit-files", lines(40)));
  await waitForWorkingTreeRow(page);
  await graph(page).getByText("Add the files", { exact: true }).click();
  await expect(entries(page).first()).toBeVisible();
  const tall = await height(page);
  await page.getByTestId("details-toggle").click();
  await expect.poll(() => height(page)).toBeLessThan(tall - 100);

  await cursorOnFirstFile(page);
  await arrowDownTo(page, 0, LAST);
  await expect.poll(() => fromEnd(page)).toBe(0);
});
