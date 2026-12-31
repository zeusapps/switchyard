# Releases and updates

Switchyard is distributed from [zeusapps/switchyard](https://github.com/zeusapps/switchyard). A tag `vMAJOR.MINOR.PATCH` runs the Windows checks of Validate, then publishes the exact package that validation checked: a ZIP, its SHA-256 file, the release description (`switchyard-VERSION-win-x64.release.json`) and the description's detached signature (`.release.json.sig`). The app updates itself from these four files. How to install and use updates is in [installation.md](installation.md); this page is for the maintainer.

## The package

`./scripts/package.ps1` builds it under `artifacts/releases/` (ignored by Git): `switchyard-VERSION-win-x64.zip`, `.zip.sha256` and `.release.json`. It refuses a version that is not `MAJOR.MINOR.PATCH` or differs from `Directory.Build.props`, and a working tree with uncommitted changes. `-AllowDirty` makes a trial package, for example before a commit. It is a development build, also from a clean tree, and is never published; with uncommitted changes its commit ends in `-modified`. The workflow never passes it.

The ZIP is an installation, ready to extract:

| Path | What |
|---|---|
| `switchyard.exe` | the launcher: starts the selected version and never updates itself |
| `installation.json` | the layout (1) |
| `current.json` | the selected version |
| `versions/VERSION/` | the app and its `release.json` (every file with its size and SHA-256) |
| `licenses/` | the license of Switchyard and the license texts of everything it ships |

The description is `release.json` plus the SHA-256 of the ZIP. It is what the signature covers. Packaging fails when a shipped package has no license text (`scripts/collect-licenses.ps1` names it).

Validate also checks the package: `scripts/smoke-package.ps1` extracts the ZIP into a temporary folder and starts it through its launcher in a real window, and the package is uploaded for the release job as `windows-release`.

## Publisher signature

The `publish` job signs the exact bytes of the description with ECDSA P-256 / SHA-256 (a DER signature) and uploads the result as `switchyard-VERSION-win-x64.release.json.sig`. The private key is the `RELEASE_SIGNING_KEY` secret of the protected `release` environment. Validation never receives it, and a release without the secret fails instead of publishing unsigned. The job verifies its own signature with the repository's public key before it publishes, and it refuses to publish a version that already has a release.

The app trusts only the key built into the running version: it reads the latest stable release, checks that the four files are at `https://github.com/zeusapps/switchyard/releases/download/vVERSION/`, checks the signature over the description, and only then reads the description. A missing or invalid signature gives "not trusted" and no offer.

Both workflows also run `scripts/assert-release-description.ps1` on the description: a package built with `package.ps1 -TrialFeed` (a build for trying updates against a feed on this computer, [development.md](development.md)) or from a modified tree is refused, whatever switches were used to make it. An official build also refuses to offer a description that names a trial feed.

### The signing key

`docs/release-signing-key.pub.pem` is the public half of the maintainer's release key. The private half is stored outside the repository and as the `RELEASE_SIGNING_KEY` secret of the protected `release` environment.

To make a key, run on your own machine, with the private key written outside the repository:

~~~powershell
./scripts/new-release-key.ps1 -PrivateKeyPath <a path outside the repository> -ReplacePublicKey
~~~

The script writes the public key to `docs/release-signing-key.pub.pem`, refuses a private key path inside the repository or one that exists, prints the fingerprint, and prints the command that stores the private key as the secret:

~~~powershell
Get-Content -Raw -LiteralPath <the private key file> | gh secret set RELEASE_SIGNING_KEY --env release
~~~

Create the `release` environment on GitHub first (with required reviewers if you want a pause before publishing). Then put the printed fingerprint below and commit the public key. Keep the private key file somewhere safe: without it no release can be signed.

SHA-256 fingerprint of the DER public key: `3f5a1d7a782db8bb3220f79b5a48024b32c1816942fe9fe9660e20fb888f2cd6`

Manual check of a downloaded release (a successful check prints `Verified OK`):

~~~
openssl dgst -sha256 -verify release-signing-key.pub.pem -signature switchyard-VERSION-win-x64.release.json.sig switchyard-VERSION-win-x64.release.json
~~~

Check the ZIP against its hash file with `Get-FileHash -Algorithm SHA256`, and against `archiveHash` in the description.

### Changing the key

A client trusts only the key built into its own version, so a bridging release signed with the old key must carry the new key.

1. Make a new key pair with `scripts/new-release-key.ps1` into a new private key file. Do not set the secret yet.
2. Commit the new `docs/release-signing-key.pub.pem` and update the fingerprint above.
3. For this one bridging release only, keep `RELEASE_SIGNING_KEY` as the old private key and point the workflow's verify step at the old public key (`$verifier.ImportFromPem(...)` in `.github/workflows/release.yml` reads the repository file, which already holds the new key and would refuse the old signature).
4. Tag and publish the bridging release.
5. Set `RELEASE_SIGNING_KEY` to the new private key and revert the verify step. Later releases are signed with the new key.

A copy of Switchyard that skips the bridging release rejects a later release signed only with the new key, and its user installs a later release by hand.

## Maintainer's release checklist

1. The version is unpublished and `Version` in `Directory.Build.props` is it. Never reuse or move a tag.
2. Locked restore, Release build, the .NET and interface tests, the browser tests and `./scripts/format.ps1 -Verify` pass.
3. `./scripts/package.ps1 -AllowDirty -OutputDirectory <a temporary folder>` and `./scripts/smoke-package.ps1 -Package <that zip> -ExpectedKind development` work locally.
4. Commit and push `main`, wait for the Windows job of Validate to pass, then push the tag `vVERSION`. The release workflow calls Validate for the tag and publishes the validated package; its `publish` job alone gets write permission. A version tag runs the Windows checks only, so the release does not wait for a hosted Mac machine. A push to a branch still runs Validate on Windows and on macOS.
5. The workflow only generates notes with `--generate-notes`: paste the real release notes into the release.
6. Download all four files, check the hash, the description's hash and the signature with the commands above, extract the ZIP into a temporary folder and start it with `--data-dir` set to a temporary folder, and check that an older installed copy offers the update (the first update needs a second release; publish a version that changes only the notes to prove the path).

The release workflow and the package step cannot run until the repository is public.

## What an update does

Install update downloads the ZIP into `updates/VERSION/` of the installation, checks its hash against the signed description, extracts only `versions/VERSION/` (no absolute paths, no `..`, no links), checks every file's size and hash against the description, moves the folder into `versions/` and selects it with `pending` in `current.json`. The launcher then starts it. The version writes `versions/VERSION/.started` when its page has loaded; the launcher waits up to 60 seconds for that. If the version exits or times out first, the launcher selects the previous version again, records `updates/outcome.json`, and starts the previous version, which tells the user once that the update failed and was undone. A version that only hands its folder to a window that is already running (exit code 75 under the launcher) is not a failure. The installation keeps the selected and the previous version and removes older ones that nothing runs from.
