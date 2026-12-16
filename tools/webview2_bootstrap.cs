using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("蛇域争锋 · 独立版")]
[assembly: AssemblyProduct("Serpent Arena")]
[assembly: AssemblyVersion("0.46.0.0")]

internal static class Program
{
    private const string Folder = "app-0.46";

    [STAThread]
    private static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        try
        {
            string baseDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SerpentArena", "Standalone", Folder);
            Directory.CreateDirectory(baseDir);
            Extract("HostExe", Path.Combine(baseDir, "SerpentArena.exe"));
            Extract("CoreDll", Path.Combine(baseDir, "Microsoft.Web.WebView2.Core.dll"));
            Extract("WinFormsDll", Path.Combine(baseDir, "Microsoft.Web.WebView2.WinForms.dll"));
            Extract("LoaderDll", Path.Combine(baseDir, "WebView2Loader.dll"));
            string host = Path.Combine(baseDir, "SerpentArena.exe");
            var psi = new ProcessStartInfo(host)
            {
                WorkingDirectory = baseDir,
                Arguments = string.Join(" ", args),
                UseShellExecute = true
            };
            Process.Start(psi);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "独立版启动失败：\n" + ex.Message +
                "\n\n请确认系统已安装 Microsoft Edge WebView2 Runtime。",
                "蛇域争锋", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private static void Extract(string resourceName, string target)
    {
        using (Stream source = Assembly.GetExecutingAssembly().GetManifestResourceStream(resourceName))
        {
            if (source == null) throw new InvalidOperationException("缺少内嵌资源：" + resourceName);
            if (File.Exists(target) && new FileInfo(target).Length == source.Length) return;
            string temp = target + ".tmp";
            using (FileStream output = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                source.CopyTo(output);
            }
            try
            {
                if (File.Exists(target)) File.Delete(target);
                File.Move(temp, target);
            }
            catch (IOException)
            {
                try { if (File.Exists(temp)) File.Delete(temp); } catch { }
                if (!File.Exists(target)) throw;
            }
        }
    }
}

