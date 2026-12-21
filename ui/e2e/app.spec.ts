import { test, expect, buildVersion } from "./app";

test("the interface shows the app name and versions and connects to the live hub", async ({ signedIn: page }) => {
  await expect(page.getByTestId("app-name")).toHaveText("Switchyard");
  await expect(page.getByTestId("app-version")).toContainText(`Version ${buildVersion}`);
  await expect(page.getByTestId("git-version")).toContainText(/Git \d+\.\d+/);
  await expect(page.getByTestId("status")).toHaveText("Connected");
});

test("the main view says that no repository is open and offers to open one", async ({ signedIn: page }) => {
  await expect(page.getByRole("heading", { name: "No repository open" })).toBeVisible();
  for (const area of [page.getByRole("banner"), page.getByRole("main")]) {
    await expect(area.getByRole("button", { name: "Open repository", exact: true })).toBeVisible();
  }
});

test("the content security policy blocks images from other hosts", async ({ signedIn: page }) => {
  await expect(page.getByTestId("status")).toHaveText("Connected");
  const blocked = await page.evaluate(
    () =>
      new Promise<string>((done) => {
        document.addEventListener("securitypolicyviolation", (event) => done(event.violatedDirective), { once: true });
        const image = new Image();
        image.src = "http://example.invalid/pixel.png";
        document.body.append(image);
      }),
  );
  expect(blocked).toContain("img-src");
});
