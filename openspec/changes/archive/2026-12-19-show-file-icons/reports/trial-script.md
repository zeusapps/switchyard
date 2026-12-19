# Trial script: step 6a, file icons

This script is for your trial of step 6a on Windows, after your trial of step 6. Tick each box that behaves as described. For anything else, write a short note under the item, or tell the PM in chat. Your feedback goes into the ledger.

Items marked **(choice N)** were decided by the PM in your place. Say whether you keep each one.

## Before you start

- **Start the app** with `artifacts\trial-step6a\Start-Switchyard.cmd` in the main checkout. It uses its own preferences folder, `artifacts\trial-step6a\data`.
- This build contains step 6, which can stage, discard and commit. For this trial you only **look**, so your own repositories are safe to open. Don't stage or discard in them.
- Open two or three of your own repositories, for example a .NET and Angular one. If you have a clone of a Java, Python or Go project, open that one too. Any public project will do.

## 1. Icons beside the names

- [ ] **1.1** Select a commit. In the List, each file has an icon between the status badge and the name, and the badge stays **(choice 1)**.
- [ ] **1.2** C# files, `.csproj` and `.sln`, Razor, and Angular components, services, modules, pipes, guards and tests each have their own icon.
- [ ] **1.3** Switch to Tree. Folders have folder icons, open and closed, and special ones for names such as `src`, `docs`, `test` and `.github` **(choice 2)**.
- [ ] **1.4** Files known by their full name get their own icon, such as `Dockerfile`, `package.json`, `.gitignore`, `.editorconfig` and `README.md`. So do files known by their folder, such as a workflow under `.github/workflows` **(choice 5)**.
- [ ] **1.5** Open All files. Unchanged files and folders have icons too, dimmed with their row **(choice 8)**. Also try it on a commit that changed nothing, if a repository has one: icons appear right away.
- [ ] **1.6** Open a diff. The diff header shows the file's icon beside its name.
- [ ] **1.7** In a project of another stack (Java, Python, Go and so on), its files have their usual VS Code Material icons.
- [ ] **1.8** Rows keep their height, names line up, and the keyboard, multiple selection and the context menu work as before.

## 2. Light and dark

- [ ] **2.1** Switch between light and dark mode. Icons that have a light variant use it in light mode **(choice 3)**.
- [ ] **2.2** Preview a theme of the other mode in the theme picker. The icons follow the preview.
- [ ] **2.3** In Light+, Solarized Light, Dark+ and Dracula, the icons are clear against the background.

## 3. Uncommitted changes

- [ ] **3.1** In a sandbox clone (as in step 6's trial), change a few files. The Unstaged and Staged groups show icons, and the Stage and Discard buttons still appear on hover without moving the name.

## 4. Speed

- [ ] **4.1** The app starts as fast as before.
- [ ] **4.2** In a large repository, scroll All files quickly. Icons appear with the rows, without flicker or a pause.

## 5. Scope and settings

- [ ] **5.1** Icons appear only in the file list and the diff header, not in the graph, the sidebar, the command panel or the tab titles **(choice 7)**. Say if you want them elsewhere.
- [ ] **5.2** There is no setting to turn icons off and no choice of icon set **(choice 6)**. The icon set's default settings are used: Angular icons on, folder colors unchanged **(choice 4)**.

## 6. Two older defects found during this work

Both are older than steps 6 and 6a and are not fixed in this build. The PM recommends one small change for both after step 6a. Say whether you agree.

- **All files forgets opened folders.** In All files, open a folder without changes, switch to List or Tree and back: the folder shows open with no rows, and the first click only closes it.
- **The command panel can search commits instead of jumping to a branch**, when you type before the branch commands have arrived.

## 7. Overall

- [ ] **7.1** The icons make the lists easier to read.
- Notes:
