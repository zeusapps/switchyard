using System.Runtime.Versioning;
using static ZeusApps.Git.Desktop.ObjectiveCRuntime;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// The macOS menu bar, through the Objective-C runtime. The window library builds one menu when it starts, from the process name
/// (the executable's file name, which is not the bundle's name), so its last item reads "Quit switchyard", and it has no About, Hide
/// or Edit menu. This replaces it with the usual app menu and an Edit menu whose items act on the first responder, the focused text box.
/// </summary>
[SupportedOSPlatform("macos")]
internal static class MacMenu
{
    private const nuint Command = 1 << 20;
    private const nuint Shift = 1 << 17;
    private const nuint Option = 1 << 19;

    public static void Install(string appName)
    {
        var mainMenu = NewMenu("");
        AddSubmenu(mainMenu, appName, menu =>
        {
            Add(menu, $"About {appName}", "orderFrontStandardAboutPanel:", "");
            Separate(menu);
            Add(menu, $"Hide {appName}", "hide:", "h");
            Add(menu, "Hide Others", "hideOtherApplications:", "h", Command | Option);
            Add(menu, "Show All", "unhideAllApplications:", "");
            Separate(menu);
            Add(menu, $"Quit {appName}", "terminate:", "q");
        });
        AddSubmenu(mainMenu, "Edit", menu =>
        {
            Add(menu, "Undo", "undo:", "z");
            Add(menu, "Redo", "redo:", "z", Command | Shift);
            Separate(menu);
            Add(menu, "Cut", "cut:", "x");
            Add(menu, "Copy", "copy:", "c");
            Add(menu, "Paste", "paste:", "v");
            Add(menu, "Select All", "selectAll:", "a");
        });

        var app = SendMessage(GetClass("NSApplication"), RegisterSelector("sharedApplication"));
        if (app != IntPtr.Zero)
        {
            SendMessage(app, RegisterSelector("setMainMenu:"), mainMenu);
        }
    }

    /// <summary>[[NSMenu alloc] initWithTitle:title]. The menus live as long as the app, so nothing is released.</summary>
    private static IntPtr NewMenu(string title) =>
        SendMessage(SendMessage(GetClass("NSMenu"), RegisterSelector("alloc")), RegisterSelector("initWithTitle:"), NewString(title));

    private static void AddSubmenu(IntPtr bar, string title, Action<IntPtr> fill)
    {
        var item = SendMessage(SendMessage(GetClass("NSMenuItem"), RegisterSelector("alloc")), RegisterSelector("init"));
        var menu = NewMenu(title);
        fill(menu);
        SendMessage(item, RegisterSelector("setSubmenu:"), menu);
        SendMessage(bar, RegisterSelector("addItem:"), item);
    }

    /// <summary>An item with no target, so the action goes to the first responder and then to the application. The key stands with Command unless the modifiers say otherwise.</summary>
    private static void Add(IntPtr menu, string title, string action, string key, nuint modifiers = Command)
    {
        var item = SendMessage(
            SendMessage(GetClass("NSMenuItem"), RegisterSelector("alloc")),
            RegisterSelector("initWithTitle:action:keyEquivalent:"),
            NewString(title),
            RegisterSelector(action),
            NewString(key));
        if (key.Length > 0)
        {
            SendMessage(item, RegisterSelector("setKeyEquivalentModifierMask:"), modifiers);
        }

        SendMessage(menu, RegisterSelector("addItem:"), item);
    }

    private static void Separate(IntPtr menu) =>
        SendMessage(menu, RegisterSelector("addItem:"), SendMessage(GetClass("NSMenuItem"), RegisterSelector("separatorItem")));
}
