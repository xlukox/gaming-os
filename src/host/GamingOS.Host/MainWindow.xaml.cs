using System.IO;
using System.Windows;
using System.Windows.Threading;
using GamingOS.Activity;
using GamingOS.Boost;
using GamingOS.Core;
using GamingOS.Hardware;
using GamingOS.Intel;
using GamingOS.Library;
using Microsoft.Web.WebView2.Core;

namespace GamingOS.Host;

/// <summary>Borderless window (or full screen, see SetFullscreen) that hosts the React UI in WebView2 and answers its requests.</summary>
public partial class MainWindow : Window
{
    private const string UiOrigin = "https://app.gamingos.local";
    private readonly IpcRouter _router = new();
    private readonly string _dataDir;
    private readonly Database _db;

    public MainWindow()
    {
        InitializeComponent();
        WebView.DefaultBackgroundColor = System.Drawing.Color.FromArgb(7, 6, 22);

        SetFullscreen(false);

        // GAMINGOS_DATA_DIR lets several dev instances (git worktrees) run without sharing data.
        _dataDir = Environment.GetEnvironmentVariable("GAMINGOS_DATA_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GamingOS");
        _db = new Database(Path.Combine(_dataDir, "gamingos.db"));

        LibraryModule.Register(_router, _db, PickGameExe, () => ActivityModule.Totals(_db), Path.Combine(_dataDir, "artwork"),
            PickImage, onLaunched: MinimizeForGame);
        IntelModule.Register(_router);
        ActivityModule.Register(_router, _db);
        HardwareModule.Register(_router);
        _router.Register("window.setFullscreen", parameters =>
        {
            var fullscreen = parameters?.GetProperty("fullscreen").GetBoolean() ?? throw new ArgumentException("fullscreen is required.");
            Dispatcher.Invoke(() => SetFullscreen(fullscreen));
            return Task.FromResult<object?>(null);
        });
        // Background priority: the reply to the UI is sent before the window goes away.
        _router.Register("window.minimize", _ =>
        {
            Dispatcher.InvokeAsync(() => WindowState = WindowState.Minimized, DispatcherPriority.Background);
            return Task.FromResult<object?>(null);
        });
        _router.Register("window.close", _ =>
        {
            Dispatcher.InvokeAsync(Close, DispatcherPriority.Background);
            return Task.FromResult<object?>(null);
        });

        Loaded += async (_, _) =>
        {
            try
            {
                await StartAsync();
            }
            catch (Exception e)
            {
                MessageBox.Show(this, e.Message, "Gaming OS", MessageBoxButton.OK, MessageBoxImage.Error);
                Close();
            }
        };
    }

    private async Task StartAsync()
    {
        ActivityModule.Start(_db, LibraryModule.InstalledGames);
        BoostModule.Register(_router, _db, LibraryModule.InstalledGames);
        var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(_dataDir, "WebView2"));
        await WebView.EnsureCoreWebView2Async(environment);
        var web = WebView.CoreWebView2;

        // GAMINGOS_UI_URL points the window at the Vite dev server (http://localhost:5173) during UI work.
        var devUrl = Environment.GetEnvironmentVariable("GAMINGOS_UI_URL");
        var origin = devUrl is null ? UiOrigin : new Uri(devUrl).GetLeftPart(UriPartial.Authority);

        // Trust boundary: only our own UI may talk to the host or stay loaded in the window.
        web.NavigationStarting += (_, e) => e.Cancel = !IsFrom(origin, e.Uri) && !e.Uri.StartsWith("data:", StringComparison.Ordinal);
        web.NewWindowRequested += (_, e) => e.Handled = true;
        web.WebMessageReceived += async (_, e) =>
        {
            if (!IsFrom(origin, e.Source)) return;
            var response = await _router.HandleAsync(e.WebMessageAsJson);
            if (response is not null) web.PostWebMessageAsJson(response);
        };
        // Module events (e.g. library.changed after a background refresh) may come from any thread.
        _router.EventRaised += json => Dispatcher.InvokeAsync(() => web.PostWebMessageAsJson(json));

        // Game artwork already on disk. DenyCors lets <img> and CSS show it but keeps scripts from reading the files.
        foreach (var (host, folder) in LibraryModule.ArtworkFolders())
            web.SetVirtualHostNameToFolderMapping(host, folder, CoreWebView2HostResourceAccessKind.DenyCors);

        if (devUrl is not null)
        {
            web.Navigate(devUrl);
            return;
        }

        var uiDir = Path.Combine(AppContext.BaseDirectory, "ui");
        if (!File.Exists(Path.Combine(uiDir, "index.html")))
        {
            web.NavigateToString(
                "<body style='background:#070616;color:#f1eeff;font:20px Segoe UI;padding:48px'>" +
                "UI build not found. Run <b>npm run build</b> in src/ui, then build the host again.</body>");
            return;
        }

        web.SetVirtualHostNameToFolderMapping(new Uri(UiOrigin).Host, uiDir, CoreWebView2HostResourceAccessKind.Deny);
        web.Navigate($"{UiOrigin}/index.html");
    }

    /// <summary>
    /// Borderless (default): fills the desktop work area, so the taskbar stays visible.
    /// Full screen: covers the whole monitor, taskbar included (what a maximized window without a frame does in WPF).
    /// </summary>
    private void SetFullscreen(bool fullscreen)
    {
        WindowState = WindowState.Normal;
        if (fullscreen)
        {
            WindowState = WindowState.Maximized;
            return;
        }

        var area = SystemParameters.WorkArea;
        Left = area.Left;
        Top = area.Top;
        Width = area.Width;
        Height = area.Height;
    }

    /// <summary>
    /// After a game was started, steps out of the way: our window fills the screen and would otherwise keep the
    /// launcher or the game hidden behind it. The user comes back through the taskbar or Alt+Tab.
    /// </summary>
    private void MinimizeForGame() => Dispatcher.InvokeAsync(() => WindowState = WindowState.Minimized);

    /// <summary>
    /// The window's own file picker for "Add game". The path never comes from the UI, so the UI cannot make
    /// the host start a program the user did not pick here.
    /// </summary>
    private string? PickGameExe() => Dispatcher.Invoke(() =>
    {
        var dialog = new Microsoft.Win32.OpenFileDialog
        {
            Filter = "Program (*.exe)|*.exe",
            CheckFileExists = true,
            Multiselect = false,
            DereferenceLinks = true,
        };
        return dialog.ShowDialog(this) == true ? dialog.FileName : null;
    });

    /// <summary>The window's own picker for a game's picture ("Change picture"); the path never comes from the UI.</summary>
    private string? PickImage() => Dispatcher.Invoke(() =>
    {
        var dialog = new Microsoft.Win32.OpenFileDialog
        {
            Filter = "Picture (*.png;*.jpg;*.jpeg;*.webp)|*.png;*.jpg;*.jpeg;*.webp",
            CheckFileExists = true,
            Multiselect = false,
            DereferenceLinks = true,
        };
        return dialog.ShowDialog(this) == true ? dialog.FileName : null;
    });

    private static bool IsFrom(string origin, string uri) =>
        Uri.TryCreate(uri, UriKind.Absolute, out var parsed)
        && string.Equals(parsed.GetLeftPart(UriPartial.Authority), origin, StringComparison.OrdinalIgnoreCase);
}
