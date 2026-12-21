import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { FullResult, Reporter, Suite } from "@playwright/test/reporter";

// Names the specs that failed and then passed on a retry, so that a retry in GitHub Validate does not hide them (roadmap step 8d removes the retry).
// The names go to the job summary ($GITHUB_STEP_SUMMARY) and to ui/test-results/flaky-specs.txt, whose presence makes the workflow upload the report.
// The configuration adds this reporter only when SWITCHYARD_E2E_RETRIES is above 0.
export const flakyListPath = "test-results/flaky-specs.txt";

export default class FlakyReporter implements Reporter {
  private suite: Suite | undefined;

  onBegin(_config: unknown, suite: Suite): void {
    this.suite = suite;
  }

  onEnd(_result: FullResult): void {
    const flaky = (this.suite?.allTests() ?? []).filter((test) => test.outcome() === "flaky");
    if (flaky.length === 0) return;
    const names = flaky.map((test) => `${test.location.file.replace(/^.*[\\/]e2e[\\/]/, "")}:${test.location.line} ${test.titlePath().slice(3).join(" > ")}`);
    mkdirSync(dirname(flakyListPath), { recursive: true });
    writeFileSync(flakyListPath, `${names.join("\n")}\n`);
    const summary = process.env["GITHUB_STEP_SUMMARY"];
    if (summary) {
      const lines = [
        `### Flaky browser specs (${flaky.length})`,
        "",
        "These failed once and passed on the retry. Each is a finding for roadmap step 8d, which removes the retry.",
        "",
        ...names.map((name) => `- ${name.replace(/[`|]/g, "'")}`),
        "",
      ];
      appendFileSync(summary, lines.join("\n"));
    }
  }
}
