# Mutation results (QA 3, Windows)

Each change was made in a disposable copy of the target without `.git`, only the named test file or class run, then the file was restored from the unmutated copy.

| Finding | Reverted line | Test run | Result |
| --- | --- | --- | --- |
| ANALYSIS-022 | the `* Unmerged path` block in `DraftInput.cs` removed | `DraftInputTests` + `DraftClientTests` (40) | 1 failed: `An_unmerged_path_line_does_not_end_up_in_the_diff_of_the_file_before_it` (`Assert.DoesNotContain` found "Unmerged") |
| ANALYSIS-023 | `&& draft.id === store.activeId()` removed in `app.store.ts` | `app-store-drafts.spec.ts` | 1 failed: "holds the ticket out only for the draft of the active tab" (`expected 'ticket' not to be 'ticket'`) |
| ANALYSIS-024 | the `service.cancel(...)` call removed in `with-drafts.ts` | `with-drafts.spec.ts` | 1 failed: "ends the run on a cancelled event and when the connection was lost" (`expected [] to deeply equal ['d1']`) |
| ANALYSIS-025 | Cancel entry gated again on `activeWorkingTreeSelected()` in `actions.ts` | `actions.spec.ts` | 1 failed: `expected [...] to include 'draft-cancel'` |
| QA-021 | `result.ExitCode != 0` replaced by `false` in `ClaudeDraftClient.Unreadable` | `DraftClientTests` (24) | 1 failed: `Claude_failing_with_an_exit_code_and_no_output_gets_the_failure_message_with_advice` |
