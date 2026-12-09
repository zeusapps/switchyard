#if DEBUG
using Photino.NET;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// A hand-trial aid, compiled only into Debug builds and started with <c>--trial-host-features</c>. It replaces the app's page with a small
/// panel to try two things in the real window: the native folder dialog, and dragging files or folders from the file manager onto the page.
/// Not part of the product: delete this file, its call in <see cref="PhotinoWindowHost"/> and the option when a later step has real uses for both.
/// </summary>
internal static class TrialHostFeatures
{
    /// <summary>Shows the panel in the window and wires its "Choose folder" button to <see cref="IWindowHost.PickFolderAsync"/>.</summary>
    public static void Show(PhotinoWindow window, IWindowHost host)
    {
        window.RegisterWebMessageReceivedHandler((_, message) =>
        {
            if (message != "pick-folder")
            {
                return;
            }

            _ = Task.Run(async () =>
            {
                string reply;
                try
                {
                    var chosen = await host.PickFolderAsync("Switchyard trial: choose a folder");
                    reply = "picked:" + (chosen ?? "(cancelled)");
                }
                catch (Exception e)
                {
                    reply = "picked:(error) " + e.Message;
                }

                window.SendWebMessage(reply);
            });
        });
        window.LoadRawString(Html);
    }

    private const string Html = """
        <!doctype html>
        <meta charset="utf-8">
        <title>Switchyard host trial</title>
        <style>
          body { font: 14px system-ui, sans-serif; margin: 24px; color-scheme: light; background: #fff; color: #111; }
          button { font: inherit; padding: 6px 14px; }
          div#drop { margin-top: 24px; border: 2px dashed #888; padding: 40px; text-align: center; }
          div#drop.over { border-color: #07c; background: #eef6ff; }
          pre { white-space: pre-wrap; background: #f4f4f4; padding: 8px; }
        </style>
        <h1>Host features trial</h1>
        <p><button id="pick">Choose folder</button></p>
        <pre id="picked">Chosen folder: (nothing yet)</pre>
        <div id="drop">Drop files or folders here</div>
        <pre id="dropped">Dropped: (nothing yet)</pre>
        <script>
          const send = (m) => window.external.sendMessage(m);
          window.external.receiveMessage((m) => {
            if (m.startsWith('picked:')) document.getElementById('picked').textContent = 'Chosen folder: ' + m.slice(7);
          });
          document.getElementById('pick').onclick = () => send('pick-folder');

          const zone = document.getElementById('drop');
          // Without this the webview would open the dropped file in place of this page.
          for (const type of ['dragover', 'drop']) window.addEventListener(type, (e) => e.preventDefault());
          zone.addEventListener('dragover', () => zone.classList.add('over'));
          zone.addEventListener('dragleave', () => zone.classList.remove('over'));
          zone.addEventListener('drop', (e) => {
            zone.classList.remove('over');
            const lines = [];
            const items = [...e.dataTransfer.items];
            items.forEach((item, i) => {
              const file = item.kind === 'file' ? item.getAsFile() : null;
              const entry = item.webkitGetAsEntry?.();
              let line = `${i + 1}. kind=${item.kind}`;
              if (entry) line += ` | ${entry.isDirectory ? 'FOLDER' : 'file'} | name=${entry.name} | fullPath=${entry.fullPath}`;
              if (file) {
                line += ` | size=${file.size} | type=${file.type || '(none)'} | file.path=${file.path ?? '(not exposed)'} | webkitRelativePath=${file.webkitRelativePath || '(empty)'}`;
                try {
                  const native = window.chrome?.webview?.getFileSystemPath?.(file);
                  line += ` | getFileSystemPath=${native ?? '(not available)'}`;
                } catch (error) { line += ` | getFileSystemPath=(error ${error.message})`; }
              }
              lines.push(line);
            });
            lines.push('types: ' + [...e.dataTransfer.types].join(', '));
            document.getElementById('dropped').textContent = 'Dropped:\n' + lines.join('\n');
          });
        </script>
        """;
}
#endif
