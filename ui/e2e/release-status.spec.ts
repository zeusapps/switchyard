import type { Page } from "@playwright/test";
import { test, expect, buildVersion } from "./app";

async function reloadWithInfo(page: Page, info: object): Promise<void> {
  await page.route("**/api/info", (route) => route.fulfill({ json: { name: "Switchyard", title: "Switchyard", ...info } }));
  await page.reload();
  await expect(page.getByTestId("app-version")).toBeVisible();
}

test("a development build says so beside its version", async ({ signedIn: page }) => {
  await expect(page).toHaveTitle("Switchyard (development build)");
  await expect(page.getByTestId("development-build")).toHaveText("development build");
  await expect(page.getByTestId("development-build")).toHaveAttribute("title", "Not a release: built from source, or a package for a trial.");
  await expect(page.getByTestId("app-version")).toContainText(`Version ${buildVersion} (`);
  await expect(page.getByTestId("update-undone")).toHaveCount(0);
});

test("an installed release shows its number alone and the commit on hover", async ({ signedIn: page }) => {
  await reloadWithInfo(page, { version: "0.1.0", commit: "abc1234", development: false, undoneUpdate: null });

  await expect(page.getByTestId("app-version")).toHaveText("Version 0.1.0");
  await expect(page.getByTestId("app-version")).toHaveAttribute("title", "Version 0.1.0, commit abc1234");
  await expect(page.getByTestId("development-build")).toHaveCount(0);
  await expect(page).toHaveTitle("Switchyard");
});

test("a trial feed package keeps its commit on hover", async ({ signedIn: page }) => {
  await reloadWithInfo(page, { version: "0.1.0 (trial feed)", commit: "abc1234", development: true, undoneUpdate: null });

  await expect(page.getByTestId("app-version")).toHaveAttribute("title", "Version 0.1.0 (trial feed), commit abc1234");
  await expect(page.getByTestId("development-build")).toBeVisible();
});

test("the version that took over after a failed update says so", async ({ signedIn: page }) => {
  await reloadWithInfo(page, { version: "0.1.0", commit: "abc1234", development: false, undoneUpdate: "0.1.1" });

  await expect(page.getByTestId("update-undone")).toHaveText("Update to 0.1.1 failed and was undone");
});
