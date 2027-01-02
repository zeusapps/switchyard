import type { Page, Route } from "@playwright/test";
import { join } from "node:path";
import { test, expect } from "./app";
import { Sandbox } from "./repository";
import { commitAll, openWorkingTree } from "./writing";

// The backend of these specs is a development build, so the update state is stubbed here: the backend's own behavior is tested in .NET.
// Pictures of each state in both themes are written only when SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

interface Stub {
  state: Record<string, unknown>;
  calls: string[];
  restart: { status: number; error?: string };
}

const base = {
  installed: true,
  current: "0.1.0",
  automatic: true,
  lastChecked: null,
  checking: false,
  offer: null,
  phase: "idle",
  percent: 0,
  message: null,
  checkKind: null,
  checkMessage: null,
};
const offer = { version: "0.1.1", notesUrl: "https://github.com/zeusapps/switchyard/releases/tag/v0.1.1" };

/** Opens the command panel with the Commands button of the top bar: these specs test the update commands, and overlays.spec.ts covers the shortcut. */
async function openCommands(page: Page): Promise<void> {
  await page.getByTestId("commands").click();
  await expect(page.getByRole("combobox")).toBeFocused();
}

async function stubUpdates(page: Page, stub: Stub): Promise<void> {
  await page.route(/\/api\/updates(\/[a-z]+)?$/, async (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/updates", "") || "/";
    stub.calls.push(`${request.method()} ${path}`);
    if (request.method() === "POST" && path === "/restart") {
      await route.fulfill({ status: stub.restart.status, json: stub.restart.error ? { error: stub.restart.error } : {} });
    } else if (request.method() === "POST" && path === "/install") {
      stub.state = { ...stub.state, phase: "downloading", percent: 40 };
      await route.fulfill({ status: 202 });
    } else if (request.method() === "DELETE") {
      stub.state = { ...stub.state, phase: "idle", percent: 0 };
      await route.fulfill({ status: 204 });
    } else if (request.method() === "POST" && path === "/notes") {
      await route.fulfill({ status: 204 });
    } else {
      await route.fulfill({ json: stub.state });
    }
  });
}

const open = (page: Page) => page.getByTestId("update-notice").click();
const shot = (name: string) => join(folder!, `release-first-beta-${name}.png`);

test("an offer shows in the status bar and the panel shows its notes link and Install update", async ({ openApp }) => {
  const stub: Stub = { state: { ...base, offer }, calls: [], restart: { status: 200 } };
  const page = await openApp((p) => stubUpdates(p, stub));

  await expect(page.getByTestId("update-notice")).toHaveText("Update 0.1.1 available");
  await open(page);

  await expect(page.getByTestId("update-offer")).toContainText("Version 0.1.1");
  await expect(page.getByTestId("update-notes")).toHaveAttribute("href", offer.notesUrl);
  await page.getByTestId("update-notes").click();
  expect(stub.calls).toContain("POST /notes");
  await expect(page.getByTestId("update-install")).toBeVisible();
  await expect(page.getByTestId("update-automatic")).toBeChecked();
});

test("a press on the release notes link moves no Enter", async ({ openApp }) => {
  const stub: Stub = { state: { ...base, offer }, calls: [], restart: { status: 200 } };
  const page = await openApp((p) => stubUpdates(p, stub));
  await open(page);
  const install = page.getByTestId("update-install");
  await expect(install).toBeVisible();
  await install.focus();
  const hint = install.locator("app-keys.enter");
  await expect(hint).toBeVisible();

  const box = (await page.getByTestId("update-notes").boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();
  await expect(install).toBeFocused();
  await expect(hint).toBeVisible();
  await page.mouse.move(box.x + 5, box.y - 30);
  await page.mouse.up();

  await expect(install).toBeFocused();
  await expect(hint).toBeVisible();
  expect(stub.calls).not.toContain("POST /notes");
});

// The button with Enter is disabled, then removed, by the click on it: Enter passes to no button that acts.
for (const [pressed, gone] of [["Check for updates", "disabled"], ["Install update", "removed"]] as const) {
  test(`Enter passes to no other action when the button that has it is ${gone}`, async ({ openApp }) => {
    const stub: Stub = { state: { ...base, offer }, calls: [], restart: { status: 200 } };
    const page = await openApp((p) => stubUpdates(p, stub));
    await open(page);
    if (gone === "disabled") {
      // The check never answers, so the button stays disabled.
      await page.route(/\/api\/updates\/check$/, (route) => { stub.calls.push("POST /check"); });
    }
    const check = page.getByTestId("update-check");
    await expect(check).toBeVisible();
    await check.focus();

    await page.getByRole("button", { name: pressed }).click();

    await expect.poll(() => stub.calls.filter((call) => call.startsWith("POST")).length).toBe(1);
    await expect(gone === "disabled" ? check : page.getByTestId("update-cancel")).toBeVisible();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    expect(stub.calls.filter((call) => !call.startsWith("GET"))).toHaveLength(1);
  });
}

test("Install update shows the progress and Cancel, and Cancel returns to the offer", async ({ openApp }) => {
  const stub: Stub = { state: { ...base, offer }, calls: [], restart: { status: 200 } };
  const page = await openApp((p) => stubUpdates(p, stub));
  await open(page);

  await page.getByTestId("update-install").click();

  await expect(page.getByTestId("update-progress")).toContainText("40%");
  await page.getByTestId("update-cancel").click();
  await expect(page.getByTestId("update-install")).toBeVisible();
});

test("an installed update offers Restart now and the next start, and a refusal says why", async ({ openApp }) => {
  const stub: Stub = { state: { ...base, offer, phase: "ready" }, calls: [], restart: { status: 409, error: "Wait for the push to finish, then restart." } };
  const page = await openApp((p) => stubUpdates(p, stub));
  await open(page);
  await expect(page.getByTestId("update-ready")).toContainText("next start");

  await page.getByTestId("update-restart").click();

  await expect(page.getByTestId("update-refusal")).toHaveText("Wait for the push to finish, then restart.");
  await page.getByTestId("update-later").click();
  await expect(page.getByTestId("update-panel")).toHaveCount(0);
});

test("Restart now asks first about a typed commit message, names the repository and says it will be lost", async ({ openApp }) => {
  const repo = sandbox.create("typed-message");
  repo.write("a.txt", "x\n");
  commitAll(repo, "Start");
  repo.write("a.txt", "y\n");
  const stub: Stub = { state: { ...base, offer, phase: "ready" }, calls: [], restart: { status: 200 } };
  const page = await openApp((p) => stubUpdates(p, stub));
  await openWorkingTree(page, repo);
  await page.getByTestId("commit-summary").fill("A message in progress");
  await open(page);

  await page.getByTestId("update-restart").click();

  const question = page.getByTestId("confirmation");
  await expect(question).toContainText("typed-message");
  await expect(question).toContainText("will be lost");
  expect(stub.calls).not.toContain("POST /restart");
  await page.getByTestId("confirmation-confirm").click();
  await expect.poll(() => stub.calls).toContain("POST /restart");
});

test("Check for updates in the command panel says that Switchyard is up to date", async ({ openApp }) => {
  const stub: Stub = { state: { ...base }, calls: [], restart: { status: 200 } };
  const page = await openApp(async (p) => {
    await stubUpdates(p, stub);
    await p.route("**/api/updates/check", (route) => {
      stub.state = { ...stub.state, checkKind: "upToDate", checkMessage: "Switchyard is up to date." };
      return route.fulfill({ json: stub.state });
    });
  });
  await expect(page.getByTestId("update-notice")).toHaveCount(0);

  await openCommands(page);
  await page.getByRole("combobox").fill("check for updates");
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("update-check-message")).toHaveText("Switchyard is up to date.");
});

test("the automatic-check setting is saved with the preferences", async ({ openApp }) => {
  const stub: Stub = { state: { ...base }, calls: [], restart: { status: 200 } };
  const page = await openApp((p) => stubUpdates(p, stub));
  await openCommands(page);
  await page.getByRole("combobox").fill("update checks");
  const saved = page.waitForRequest((request) => request.method() === "PUT" && request.url().endsWith("/api/preferences") && request.postData()?.includes("automaticUpdateChecks") === true);

  await page.keyboard.press("Enter");

  expect(JSON.parse((await saved).postData()!)).toEqual({ automaticUpdateChecks: false });
});

test("a development build says that it does not update", async ({ signedIn: page }) => {
  await expect(page.getByTestId("update-notice")).toHaveCount(0);
  await openCommands(page);
  await page.getByRole("combobox").fill("check for updates");
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("update-development")).toHaveText("Development builds do not update.");
});

test.describe("pictures for review", () => {
  test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

  for (const mode of ["light", "dark"] as const) {
    test(`the update states in the ${mode} theme`, async ({ openApp }) => {
      const stub: Stub = { state: { ...base, offer }, calls: [], restart: { status: 409, error: "Wait for the push to finish, then restart." } };
      const page = await openApp((p) => stubUpdates(p, stub));
      await page.request.put("/api/preferences", { data: { theme: mode } });
      await page.reload();
      await expect(page.getByTestId("update-notice")).toBeVisible();
      await page.screenshot({ path: shot(`${mode}-status-bar`), clip: { x: 0, y: 860, width: 1440, height: 40 } });
      await open(page);
      await page.getByTestId("update-panel").screenshot({ path: shot(`${mode}-offer`) });
      stub.state = { ...stub.state, phase: "downloading", percent: 40 };
      await page.reload();
      await open(page);
      await expect(page.getByTestId("update-progress")).toBeVisible();
      await page.getByTestId("update-panel").screenshot({ path: shot(`${mode}-progress`) });
      stub.state = { ...stub.state, phase: "ready", percent: 0 };
      await page.reload();
      await open(page);
      await page.getByTestId("update-restart").click();
      await expect(page.getByTestId("update-refusal")).toBeVisible();
      await page.getByTestId("update-panel").screenshot({ path: shot(`${mode}-ready`) });
    });
  }
});
