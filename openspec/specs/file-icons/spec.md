# file-icons Specification

## Purpose

File and folder icons like VS Code's beside file names, so that the user can tell file types apart at a glance, whatever language a repository uses.

## Requirements

### Requirement: Icons beside file and folder names

The file list SHALL show an icon for each file row in List, Tree and All files, placed between the status badge and the name, and an icon for each folder row in Tree and All files. The diff header SHALL show the icon of the open file before its path. Icons SHALL be decorative: they are hidden from assistive technology, they take no focus, and they change neither the row height, the selection, the keyboard behavior nor the context menus of a row.

#### Scenario: A file row shows its icon
- **WHEN** the user opens a commit that changed `src/Program.cs` and `ui/src/app/app.component.ts`
- **THEN** the C# icon is shown before `Program.cs` and the Angular component icon before `app.component.ts`, in List, Tree and All files

#### Scenario: Folder rows show folder icons
- **WHEN** the file list is in Tree or All files mode and shows the folders `src`, `docs` and `misc-stuff`
- **THEN** `src` and `docs` show Material's icons for those folder names and `misc-stuff` shows the plain folder icon
- **AND** an expanded folder shows the open form of its icon and a collapsed folder the closed form

#### Scenario: The diff header shows the icon
- **WHEN** the user opens a diff of `pom.xml`
- **THEN** the diff header shows the Maven icon before the path

#### Scenario: Icons do not change how rows behave
- **WHEN** the user moves through the file list with the keyboard, selects several files, opens a context menu and uses a screen reader
- **THEN** each row behaves and is announced as without icons, and the row height is unchanged

#### Scenario: Unchanged and deleted files
- **WHEN** All files shows an unchanged file and a deleted file
- **THEN** both show the icon of their type, dimmed with the unchanged row as the row's text is

### Requirement: The icon for a name follows the icon set's rules

The app SHALL bundle the whole icon set and choose an icon from its rules, comparing names without regard to case: first an exact file name, then the longest matching extension, including compound extensions such as `component.ts` or `spec.ts`, then the language that the extension usually stands for, and otherwise the generic file icon. Folders SHALL use the set's folder name rules, otherwise the plain folder icon. A rule that names the parent folder as well, such as `.github/workflows` for a folder or `.devcontainer/devcontainer.json` for a file, SHALL win over a rule for the name alone. The choice SHALL depend only on the path, never on the file's content.

#### Scenario: Languages of other stacks
- **WHEN** the file list shows `Main.java`, `app.py`, `main.go`, `lib.rs`, `index.php`, `Gemfile` and `build.gradle`
- **THEN** each shows the icon the icon set assigns to it, not the generic file icon

#### Scenario: An exact file name wins over the extension
- **WHEN** the file list shows `package.json` and `data.json`
- **THEN** `package.json` shows the Node.js icon and `data.json` the JSON icon

#### Scenario: The longest extension wins
- **WHEN** the file list shows `user.service.ts`, `user.service.spec.ts` and `user.ts`
- **THEN** they show the Angular service icon, the TypeScript test icon and the TypeScript icon

#### Scenario: Case does not matter
- **WHEN** the file list shows `NOTES.MD`, `ReadMe.md`, `Dockerfile` and `DOCKERFILE`
- **THEN** `NOTES.MD` shows the Markdown icon, `ReadMe.md` the icon set's readme icon, and both Docker files the Docker icon

#### Scenario: A rule with a parent folder
- **WHEN** Tree mode shows the folder `.github/workflows` and the file `.devcontainer/devcontainer.json`
- **THEN** the folder shows the icon set's workflows folder icon and the file the icon set's container icon, not the plain folder and JSON icons

#### Scenario: An unknown type
- **WHEN** the file list shows `notes.qqq` and a file named `LICENSE-OTHER` without an extension
- **THEN** each shows the generic file icon, unless the icon set has a rule for that exact name

### Requirement: Icons follow the color mode

In light mode, an icon that the icon set provides in a light variant SHALL be shown in that variant; in dark mode the regular variant. Changing the color mode or previewing a theme of the other mode SHALL update the icons on screen without reopening the list.

#### Scenario: A light variant
- **WHEN** the file list shows a file whose icon has a light variant, and the user switches from dark to light mode
- **THEN** the icon changes to its light variant at once

### Requirement: Icons load when needed

Starting the app SHALL NOT load the icon rules or any icon. The rules SHALL load once, when the first file or folder row or diff header is shown. An icon SHALL load only when a row that needs it is drawn, and each icon SHALL load at most once while the app runs. Until the rules have loaded, a row SHALL keep an empty space of the icon's size, so that the names do not move when the icons appear. If the rules or an icon cannot be loaded, the row SHALL keep the empty space and work as before.

#### Scenario: A large folder
- **WHEN** the user opens All files on a folder of 20,000 files of 30 types and scrolls through it
- **THEN** only the icons of the drawn rows load, no icon loads twice, and scrolling is as smooth as without icons

#### Scenario: No icons at startup
- **WHEN** the app starts with no repository open
- **THEN** neither the icon rules nor any icon is requested

#### Scenario: Rules that cannot be loaded
- **WHEN** the icon rules cannot be loaded
- **THEN** every row keeps an empty icon space, names stay aligned, and the file list works as before

### Requirement: The icon set's license ships with the app

The packaged app SHALL include the icon set's license text and name the icon set and its version.

#### Scenario: The license is in the package
- **WHEN** the Windows package is built
- **THEN** it contains the icon set's MIT license text and a note naming Material Icon Theme and its version
