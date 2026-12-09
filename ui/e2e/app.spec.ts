import { test, expect } from "./app";

test("the interface shows the app name and versions and connects to the live hub", async ({ signedIn: page }) => {
  await expect(page.getByTestId("app-name")).toHaveText("Switchyard");
  await expect(page.getByTestId("app-version")).toContainText(/Version 0\.1\.0/);
  await expect(page.getByTestId("git-version")).toContainText(/Git \d+\.\d+/);
  await expect(page.getByTestId("status")).toHaveText("Connected");
});

test("the main view says that no repository is open and offers to open one", async ({ signedIn: page }) => {
  await expect(page.getByRole("heading", { name: "No repository open" })).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(5); // the three theme buttons, and the two that open a repository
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
