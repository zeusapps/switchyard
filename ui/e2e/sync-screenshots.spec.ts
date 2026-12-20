import type { WebSocketRoute } from "@playwright/test";
import { join } from "node:path";
import { expect, test } from "./app";
import { Sandbox, git } from "./repository";
import { hook, openWithRemote, pushFromElsewhere, tabId, toolbar, typeName } from "./branches";

// Takes the pictures of step 8 for review: the toolbar, the prompt, the progress, the rejected notice, the force-push question and the new
// poses, in the light and the dark theme. It writes nothing unless SWITCHYARD_SCREENSHOT_DIR names a folder.
const folder = process.env["SWITCHYARD_SCREENSHOT_DIR"];
test.skip(!folder, "SWITCHYARD_SCREENSHOT_DIR is not set");

const sandbox = new Sandbox();
test.afterAll(() => sandbox.dispose());

for (const kind of ["light", "dark"] as const) {
  test(`the toolbar, prompt, progress, rejected notice and force-push question in the ${kind} theme`, async ({ openApp }) => {
    let live: WebSocketRoute | undefined;
    const page = await openApp(
      async (p) => {
        await p.context().request.put("/api/preferences", { data: { theme: kind, lightTheme: "switchyard", darkTheme: "switchyard" } });
        await p.routeWebSocket(/\/api\/live/, (ws) => {
          live = ws;
          ws.connectToServer();
        });
      },
      { colorScheme: kind },
    );
    const repo = await openWithRemote(page, sandbox, `pic-${kind}`, (r) => {
      r.commit("Local one", { file: "l1.txt" });
      r.git("push", "--quiet", "origin", "main");
      r.git("reset", "--quiet", "--hard", "HEAD~1");
      r.commit("Own work", { file: "own.txt" });
      r.write("notes.txt", "dirty\n");
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", kind);
    const shot = (name: string) => page.screenshot({ path: join(folder!, `step8-${name}-${kind}.png`) });
    await expect(toolbar(page, "pull").getByTestId("toolbar-behind")).toBeVisible();
    await shot("toolbar");

    await toolbar(page, "branch").click();
    await typeName(page, "bad..name");
    await expect(page.getByTestId("prompt-problem")).toContainText("not a valid");
    await shot("prompt");
    await page.keyboard.press("Escape");

    hook(repo, "pre-push", "sleep 8");
    pushFromElsewhere(repo, sandbox, `pic-${kind}-sam`);
    await toolbar(page, "fetch").click();
    await expect(page.getByTestId("sync-note")).toBeVisible();
    await expect(page.getByTestId("sync-note")).toBeHidden({ timeout: 10_000 });
    await toolbar(page, "push").click();
    const id = await tabId(page);
    await expect.poll(async () => (await (await page.request.get(`/api/repositories/${id}/sync`)).json()).operationId).toBeTruthy();
    const operationId = (await (await page.request.get(`/api/repositories/${id}/sync`)).json()).operationId as string;
    live!.send(JSON.stringify({ type: 1, target: "SyncProgress", arguments: [{ id, operationId, kind: "push", phase: "Writing objects", percent: 62 }] }) + "\u001e");
    await expect(page.getByTestId("sync-text")).toContainText("62%");
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-pose", "push");
    await shot("progress");
    await page.getByTestId("sync-cancel").click();
    await expect(page.getByTestId("sync-note")).toHaveText("Cancelled.");

    git(repo.path, ["config", "core.hooksPath", "none"]);
    await toolbar(page, "push").click();
    await expect(page.getByTestId("repo-notice")).toHaveAttribute("data-kind", "rejected");
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-pose", "problem");
    await shot("rejected");

    await page.getByTestId("repo-notice-force").click();
    await expect(page.getByTestId("confirmation")).toBeVisible();
    await expect(page.getByTestId("mascot")).toHaveAttribute("data-pose", "forcePush");
    await shot("force-push");
  });
}
