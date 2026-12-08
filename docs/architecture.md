# Architecture

This page records what was found by trying the window host. Step 1 (`bootstrap-desktop-app`) adds the rest of the page when its documentation task is done.

## Window host trial (task 4.3)

Tried on Windows 11 with InfiniFrame 0.62.1 on .NET 10, in a real window that was started by a throwaway program outside the repository. The program served a test page from its own local address and used the app's own window host class (`InfiniFrameWindowHost`) to show it. The page and the program are not part of the product. Display scaling was 150 percent.

| Checked | Result |
|---|---|
| Folder dialog | The app's `PickFolderAsync` opened the system folder dialog (window class `#32770`, with the title that was passed). Closing the dialog from outside, as a cancel does, made the call return null. Choosing a folder was **not** tried, because it needs a person. |
| HTML drag and drop inside the page (`draggable`, `dragstart`, `dragenter`, `dragover`, `drop`, `dragend`) | Worked in the real window: the drop received the dragged data and the source received `dragend`. The input was sent through the browser's debugging port, so it was real browser drag handling in the real window, but not the operating system's drag loop. |
| HTML drag and drop with the real mouse | **Not done.** The test would have moved the user's mouse, and another program's window covered the test window, so the check that the pointer is over the test window stopped it before any input was sent. |
| Dragging a file from Explorer onto the window | **Not tried**; it needs a person. |
| Temporary files path | `SetTemporaryFilesPath` moves the WebView2 user data: after a run, the `EBWebView` folder was inside the data folder under `webview`, and no new folder appeared in the library's default location under the system temporary folder. |
| Window size and position | The library works in physical pixels and per-monitor scaling. A window saved at one display scale is restored at the same logical size on a screen with another scale. |

### Manual step for the remaining checks

Start a build of the app with a disposable data folder and, once the step that adds drag and drop exists (step 2 for tabs, step 9 for branches), drag an element with the real mouse inside the window, and drag a folder or file from Explorer onto the window. Also choose a folder in the folder dialog. This is part of the trial at milestone C on macOS, and can be done on Windows at any time.

### Things that are easy to get wrong

- **The WebView2 runtime must be checked before the window library is called.** When it finds no runtime, the library downloads a setup program into the current folder and runs it, waiting without limit. The app asks the loader for the runtime first (`WebViewRuntime`) and stops with a message that says where to get the runtime. Tests and trials never reach the library's installer path.
- **The main thread must be an STA thread.** In a trial without `[STAThread]` the window opened but never loaded its page.
- **A GUI program is not waited for by a shell.** On Windows `switchyard` has no console: start it with `Start-Process -Wait -PassThru` to get its exit code. With `--no-window`, the connect address is printed only when standard output is redirected.
