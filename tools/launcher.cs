using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("蛇域争锋")]
[assembly: AssemblyProduct("Serpent Arena")]
[assembly: AssemblyDescription("Serpent Arena desktop launcher")]
[assembly: AssemblyVersion("0.35.0.0")]

internal static class Program
{
    private const string GameResource = "GameHtml";
    private const string CoverResource = "CoverPng";
    private const string IconResource = "AppIcon";
    internal const string GameVersion = "0.35";

    [STAThread]
    private static void Main(string[] args)
    {
        try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "serpent_launcher.log"), "args=" + (args == null ? "" : String.Join("|", args)) + "\r\n"); } catch { }
        if (args != null && args.Length > 0 && args[0] == "--extract-only")
        {
            string extracted = ExtractGame();
            try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "serpent_extract_path.txt"), extracted); }
            catch { }
            return;
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SplashForm());
    }

    internal static string ExtractGame()
    {
        string dir = Path.Combine(Path.GetTempPath(), "SerpentArena");
        Directory.CreateDirectory(dir);
        string target = Path.Combine(dir, "snake-arena-" + GameVersion + ".html");
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(GameResource))
        {
            if (stream == null) throw new InvalidOperationException("内置游戏资源缺失");
            using (FileStream file = File.Create(target))
            {
                stream.CopyTo(file);
            }
        }
        return target;
    }

    internal static Image LoadCover()
    {
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(CoverResource))
        {
            if (stream == null) return null;
            using (Image source = Image.FromStream(stream))
            {
                return new Bitmap(source);
            }
        }
    }

    internal static Icon LoadIcon()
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
}

internal sealed class SplashForm : Form
{
    private readonly Timer _timer;
    private readonly string _htmlPath;
    private bool _launched;

    internal SplashForm()
    {
        _htmlPath = Program.ExtractGame();
        Text = "蛇域争锋 · Serpent Arena";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1120, 630);
        BackColor = Color.FromArgb(3, 12, 14);
        DoubleBuffered = true;
        KeyPreview = true;
        Cursor = Cursors.Hand;
        Image cover = Program.LoadCover();
        if (cover != null)
        {
            BackgroundImage = cover;
            BackgroundImageLayout = ImageLayout.Stretch;
        }
        Icon icon = Program.LoadIcon();
        if (icon != null) Icon = icon;
        _timer = new Timer();
        _timer.Interval = 2100;
        _timer.Tick += delegate { LaunchGame(); };
        Shown += delegate { _timer.Start(); };
        Click += delegate { LaunchGame(); };
        KeyDown += delegate { LaunchGame(); };
        FormClosed += delegate { _timer.Stop(); };
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (BackgroundImage == null)
        {
            using (Font font = new Font("Microsoft YaHei", 28f, FontStyle.Bold))
            using (SolidBrush brush = new SolidBrush(Color.FromArgb(240, 250, 245)))
            {
                e.Graphics.DrawString("蛇域争锋", font, brush, 80, 80);
            }
        }
    }

    private void LaunchGame()
    {
        if (_launched) return;
        _launched = true;
        _timer.Stop();
        Hide();
        try
        {
            string edge = FindEdge();
            if (!String.IsNullOrEmpty(edge))
            {
                string uri = new Uri(_htmlPath).AbsoluteUri;
                ProcessStartInfo info = new ProcessStartInfo(edge);
                info.Arguments = "--app=\"" + uri + "\" --window-size=1440,900 --window-position=160,80 --disable-features=Translate --autoplay-policy=no-user-gesture-required";
                info.UseShellExecute = false;
                Process.Start(info);
            }
            else
            {
                ProcessStartInfo info = new ProcessStartInfo(_htmlPath);
                info.UseShellExecute = true;
                Process.Start(info);
            }
        }
        catch
        {
            try { Process.Start(new ProcessStartInfo(_htmlPath) { UseShellExecute = true }); }
            catch { }
        }
        Close();
    }

    private static string FindEdge()
    {
        string[] candidates = new string[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe")
        };
        for (int i = 0; i < candidates.Length; i++)
            if (File.Exists(candidates[i])) return candidates[i];
        return null;
    }
}
