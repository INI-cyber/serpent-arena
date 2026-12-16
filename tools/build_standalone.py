# -*- coding: utf-8 -*-
"""Build one-file SerpentArena launcher embedding the WebView2 host and DLLs."""
from pathlib import Path
import subprocess, sys

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
DIST = Path.home() / "Desktop" / "SerpentArena-PC"
OUT = Path.home() / "Desktop" / "SerpentArena-\u72ec\u7acb\u7248.exe"
CS = TOOLS / "webview2_bootstrap.cs"
ICON = ROOT / "\u86c7\u57df\u4e89\u950b-0.46.ico"
CSC = Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe")
FILES = [
    ("HostExe", DIST / "SerpentArena.exe"),
    ("CoreDll", DIST / "Microsoft.Web.WebView2.Core.dll"),
    ("WinFormsDll", DIST / "Microsoft.Web.WebView2.WinForms.dll"),
    ("LoaderDll", DIST / "WebView2Loader.dll"),
]

for _, path in FILES:
    if not path.exists():
        raise SystemExit(f"missing: {path}")

args = [
    str(CSC), "/nologo", "/target:winexe", "/platform:x64", f"/out:{OUT}",
    "/r:System.dll", "/r:System.Core.dll", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll",
    "/optimize+"
]
if ICON.exists():
    args.append(f"/win32icon:{ICON}")
for name, path in FILES:
    args.append(f"/resource:{path},{name}")
args.append(str(CS))
subprocess.check_call(args)
print("OUT", OUT, OUT.stat().st_size)

