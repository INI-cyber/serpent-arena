using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("蛇域争锋")]
[assembly: AssemblyProduct("Serpent Arena")]
[assembly: AssemblyDescription("Serpent Arena WebView2 standalone")]
[assembly: AssemblyVersion("0.35.0.0")]

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new GameForm());
    }
}

internal sealed class GameForm : Form
{
    private const string GameResource = "GameHtml";
    private const string CoverResource = "CoverPng";
    private const string IconResource = "AppIcon";
    private readonly WebView2 webView;
    private readonly Label loading;
    private readonly string gameDir;
    private readonly string gameFile;
    private bool isFullscreen = true;
    private Rectangle windowedBounds;
    private FormWindowState windowedState = FormWindowState.Normal;
    private int rumbleGeneration;

    [StructLayout(LayoutKind.Sequential)]
    private struct XInputVibration
    {
        public ushort LeftMotorSpeed;
        public ushort RightMotorSpeed;
    }

    [DllImport("xinput1_4.dll", EntryPoint = "XInputSetState")]
    private static extern uint XInputSetState(uint index, ref XInputVibration vibration);

    internal GameForm()
    {
        Text = "蛇域争锋 · Serpent Arena";
        BackColor = Color.FromArgb(3, 12, 14);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        ClientSize = new Size(Math.Max(1100, Math.Min(1600, (int)(area.Width * 0.86))),
                              Math.Max(700, Math.Min(900, (int)(area.Height * 0.86))));
        MinimumSize = new Size(960, 600);
        Icon = LoadIcon();
        windowedBounds = Bounds;
        windowedState = WindowState;
        FormBorderStyle = FormBorderStyle.None;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Bounds = Screen.PrimaryScreen.Bounds;

        gameDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SerpentArena", "game");
        gameFile = Path.Combine(gameDir, "index.html");
        Directory.CreateDirectory(gameDir);

        webView = new WebView2();
        webView.Dock = DockStyle.Fill;
        webView.Visible = false;
        Controls.Add(webView);

        loading = new Label();
        loading.Dock = DockStyle.Fill;
        loading.TextAlign = ContentAlignment.MiddleCenter;
        loading.ForeColor = Color.FromArgb(200, 245, 225);
        loading.BackColor = Color.FromArgb(3, 12, 14);
        loading.Font = new Font("Microsoft YaHei", 18f, FontStyle.Regular);
        loading.Text = "正在启动蛇域争锋…";
        Controls.Add(loading);
        loading.BringToFront();

        Shown += async delegate
        {
            ApplyFullscreen(true);
            await InitializeWebViewAsync();
        };
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string html = LoadTextResource(GameResource);
            File.WriteAllText(gameFile, html, new UTF8Encoding(false));

            string userData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SerpentArena", "WebView2");
            Directory.CreateDirectory(userData);
            CoreWebView2EnvironmentOptions options = new CoreWebView2EnvironmentOptions();
            options.AdditionalBrowserArguments =
                "--ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy --autoplay-policy=no-user-gesture-required";
            string debugPort = Environment.GetEnvironmentVariable("SERPENT_WEBVIEW2_DEBUG_PORT");
            if (!String.IsNullOrWhiteSpace(debugPort))
            {
                options.AdditionalBrowserArguments += " --remote-debugging-port=" + debugPort.Trim();
            }

            CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, userData, options);
            await webView.EnsureCoreWebView2Async(environment);
            CoreWebView2 core = webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = !String.IsNullOrWhiteSpace(debugPort);
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = true;
            core.SetVirtualHostNameToFolderMapping("serpent.local", gameDir, CoreWebView2HostResourceAccessKind.Allow);
            core.WebMessageReceived += delegate (object sender, CoreWebView2WebMessageReceivedEventArgs args)
            {
                string message = args.TryGetWebMessageAsString();
                if (message == "toggle-fullscreen")
                {
                    ToggleFullscreen();
                    UpdateHostFullscreenButton();
                    return;
                }
                if (!String.IsNullOrEmpty(message) && message.StartsWith("rumble:", StringComparison.Ordinal))
                {
                    string[] parts = message.Split(':');
                    int strong;
                    int weak;
                    int duration;
                    if (parts.Length >= 4 &&
                        Int32.TryParse(parts[1], out strong) &&
                        Int32.TryParse(parts[2], out weak) &&
                        Int32.TryParse(parts[3], out duration))
                    {
                        ApplyHostRumble(strong, weak, duration);
                    }
                }
            };
            core.NavigationCompleted += delegate { UpdateHostFullscreenButton(); };
            await core.AddScriptToExecuteOnDocumentCreatedAsync(HostToggleScript);
            core.Navigate("https://serpent.local/index.html");

            webView.Visible = true;
            webView.BringToFront();
            loading.Visible = false;
            webView.Focus();
        }
        catch (Exception ex)
        {
            loading.Text = "启动失败\r\n\r\n" + ex.Message + "\r\n\r\n请确认已安装 Microsoft Edge WebView2 Runtime。";
            loading.ForeColor = Color.FromArgb(255, 180, 170);
        }
    }

    private async void ApplyHostRumble(int strongPercent, int weakPercent, int durationMs)
    {
        int generation = ++rumbleGeneration;
        int strong = Math.Max(0, Math.Min(100, strongPercent));
        int weak = Math.Max(0, Math.Min(100, weakPercent));
        int duration = Math.Max(30, Math.Min(1200, durationMs));
        XInputVibration vibration = new XInputVibration
        {
            LeftMotorSpeed = (ushort)(strong * 65535 / 100),
            RightMotorSpeed = (ushort)(weak * 65535 / 100)
        };
        try
        {
            for (uint i = 0; i < 4; i++) XInputSetState(i, ref vibration);
        }
        catch (DllNotFoundException) { return; }
        catch (EntryPointNotFoundException) { return; }
        catch (Exception) { return; }

        await Task.Delay(duration);
        if (generation != rumbleGeneration) return;
        XInputVibration stop = new XInputVibration();
        try
        {
            for (uint i = 0; i < 4; i++) XInputSetState(i, ref stop);
        }
        catch (Exception) { /* noop */ }
    }

    private const string HostToggleScript =
        "(function(){" +
        "function mark(on){var bs=document.querySelectorAll('.js-fullscreen-button');" +
        "for(var i=0;i<bs.length;i++){var b=bs[i];b.classList.toggle('is-active',on);" +
        "b.setAttribute('aria-label',on?'退出全屏':'全屏');b.title=on?'退出全屏':'全屏';}}" +
        "window.__serpentSetHostFullscreen=mark;" +
        "document.addEventListener('click',function(e){" +
        "var b=e.target&&e.target.closest?e.target.closest('.js-fullscreen-button'):null;" +
        "if(b){e.preventDefault();e.stopImmediatePropagation();window.chrome.webview.postMessage('toggle-fullscreen');}},true);" +
        "window.addEventListener('keydown',function(e){" +
        "if(e.key==='F11'||(e.altKey&&e.key==='Enter')){e.preventDefault();window.chrome.webview.postMessage('toggle-fullscreen');}},true);" +
        "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){mark(true);});else mark(true);" +
        "})();";

    private void UpdateHostFullscreenButton()
    {
        if (webView == null || webView.CoreWebView2 == null) return;
        string state = isFullscreen ? "true" : "false";
        webView.CoreWebView2.ExecuteScriptAsync("window.__serpentSetHostFullscreen&&window.__serpentSetHostFullscreen(" + state + ");");
    }

    private void ApplyFullscreen(bool on)
    {
        if (on)
        {
            if (!isFullscreen)
            {
                windowedBounds = Bounds;
                windowedState = WindowState;
            }
            isFullscreen = true;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;
            TopMost = true;
            Bounds = Screen.FromControl(this).Bounds;
        }
        else
        {
            isFullscreen = false;
            TopMost = false;
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = windowedBounds;
            WindowState = windowedState == FormWindowState.Maximized ? FormWindowState.Normal : windowedState;
            if (windowedState == FormWindowState.Maximized) WindowState = FormWindowState.Maximized;
        }
        Activate();
        if (webView != null) webView.Focus();
        UpdateHostFullscreenButton();
    }

    private void ToggleFullscreen()
    {
        ApplyFullscreen(!isFullscreen);
    }

    private static string LoadTextResource(string name)
    {
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        {
            if (stream == null) throw new InvalidOperationException("内置资源缺失: " + name);
            using (StreamReader reader = new StreamReader(stream, Encoding.UTF8))
            {
                return reader.ReadToEnd();
            }
        }
    }

    private static Icon LoadIcon()
    {
        try
        {
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(IconResource))
            {
                if (stream == null) return null;
                return new Icon(stream);
            }
        }
        catch { return null; }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            if (webView != null) webView.Dispose();
            if (loading != null) loading.Dispose();
        }
        base.Dispose(disposing);
    }
}
