import { chromium, type FullConfig } from "@playwright/test";

// Why this file exists: on Windows, Edge registers every page as a tab with the shell, in headless mode too. Explorer then keeps 6 GDI and
// 3 USER objects for each page and does not release them when the page or the browser closes. After a few runs of the suite the desktop
// icons break and Explorer restarts. The Edge feature below does the registration, so the tests switch it off.
//
// Edge honors only the last --disable-features switch, and Playwright puts `args` after its own, so a second switch would silently drop
// Playwright's list. We replace Playwright's switch with one that holds its list and ours. The list is read from a first start of the
// installed browser, which opens no page, so that an update of Playwright needs no change here.
const feature = "msWindowTabManagerPublic";
const prefix = "--disable-features=";
const variable = "SWITCHYARD_EDGE_DISABLE_FEATURES";

/** The global setup step: keeps Playwright's own switch for the workers. */
export default async function readPlaywrightSwitch(config: FullConfig): Promise<void> {
  const { channel, headless } = config.projects[0]!.use;
  // A visible browser (--headed, --debug, PWDEBUG) starts as always: the empty value says that nothing is to change.
  if (headless === false || process.env["PWDEBUG"]) {
    process.env[variable] = "";
    return;
  }
  // The browser gives its command line only with --enable-automation.
  const browser = await chromium.launch({ channel: channel!, headless: true, args: ["--enable-automation"] });
  try {
    const session = await browser.newBrowserCDPSession();
    const { arguments: commandLine } = await session.send("Browser.getBrowserCommandLine");
    const found = commandLine.filter((argument) => argument.startsWith(prefix));
    if (found.length !== 1) throw new Error(`Expected one ${prefix} switch from Playwright, but the browser has ${found.length}.`);
    process.env[variable] = found[0]!;
  } finally {
    await browser.close();
  }
}

/** The launch options of headless Edge on Windows. */
export function launchOptionsWithoutTabRegistration(): { ignoreDefaultArgs?: string[]; args?: string[] } {
  const own = process.env[variable];
  // The runner also loads the configuration before its global setup runs; only a worker starts browsers and must have the value.
  if (own === undefined && process.env["TEST_WORKER_INDEX"] !== undefined) {
    throw new Error(`${variable} is not set: the global setup in e2e/edge-tab-registration.ts did not run. Without it the tests would fill Explorer with objects.`);
  }
  return own ? { ignoreDefaultArgs: [own], args: [`${own},${feature}`] } : {};
}
