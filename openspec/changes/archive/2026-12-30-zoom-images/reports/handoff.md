# Handoff: steps 10b and 10c at the close

Written by the PM on 2026-12-29 (UTC evening), because the user restarts the computer. It covers both changes. Delete this file in the commit that archives `zoom-images`.

## The user's decisions

- The user tried both trial packages and approved push and merge of both changes ("yes, push and merge both. record what you need to record"). No further approval is needed for the steps below. A release (a version tag) is not approved.
- The macOS job of the CI check does not hold a close when no hosted runner takes it: rerun once at most, then close with a note.

## Step 10b, `collapse-side-panels`

- Branch `change/collapse-side-panels`, pushed. Its ledger is complete up to gate B.
- The CI run `Validate` of that push was still running on Windows when this was written; the macOS job was cancelled without a runner.
- Left to do: when the Windows job passed, merge the branch into `main` with a merge commit ("Merge step 10b: ..."), push `main`, archive the change with the OpenSpec archive workflow, set the roadmap's row 10b to done with its known limits, record the CI result and the merge in the ledger before the archive, remove the branch here and on the remote, and remove the trial folder `switchyard-trial-10b` in the temporary folder.

## Step 10c, `zoom-images`

- Worktree `ZeusApps.Git-worktrees/zoom-images`, branch `change/zoom-images`, not pushed.
- The commit that holds this file merges `change/collapse-side-panels` into the branch. Three conflicts, each solved by keeping both sides, step 10b's entries first: `COMMANDS` in `overlays/actions.ts`, `DEFAULT_KEYS` and `GROUPS` in `overlays/keymap.ts`, and the rows 10b and 10c of the roadmap.
- NOT verified yet on the merged code: the checks were running when the user restarted. Run them again through `scripts/quiet.ps1`, on Windows: `dotnet build -c Release --no-restore`, `scripts/format.ps1 -Verify`, `npm test` in `ui/`, and in Edge with 2 workers the specs `side-panels`, `image-zoom`, `keyboard-operation`, `keyboard-diff`, `keyboard-scenario`, `code-diff-view`, `raster-image-preview`. A test that lists the command IDs in order may need the developer when it fails; the PM does not change tests.
- Then: record the result in the ledger, merge `main` once step 10b is on it (it adds only the merge and close commits of 10b), push the branch, wait for `Validate`, merge into `main` ("Merge step 10c: ..."), push, archive, set the roadmap's row 10c to done with its known limits, remove the worktree, the branch here and on the remote, and the trial folder `switchyard-trial-10c`.
- If a check fails on the merged code, stop and tell the user before any merge.

## After both

- The roadmap's next planned step follows; plan it and stop at gate A.
