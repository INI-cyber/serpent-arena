# -*- coding: utf-8 -*-
"""Build the Windows WebView2 standalone host (does not use Edge browser windows)."""
from pathlib import Path
import shutil, subprocess, sys, zipfile

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
SDK = TOOLS / "webview2-sdk" / "extracted"
VERSION = "0.46"
SLUG = "0.46\u6807\u51c6\u7248"
HTML = ROOT / ("\u86c7\u57df\u4e89\u950b-\u7535\u8111\u7248-" + SLUG + ".html")
COVER = ROOT / ("\u5c01\u9762-" + SLUG + ".png")
ICON = ROOT / "\u86c7\u57df\u4e89\u950b-0.46.ico"
CS = TOOLS / "webview2_launcher.cs"
MANIFEST = TOOLS / "webview2_launcher.manifest"
BUILD = ROOT / "build" / "webview2"
DIST = Path.home() / "Desktop" / "SerpentArena-PC"
ZIP = Path.home() / "Desktop" / "SerpentArena-PC-WebView2.zip"
CSC = Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe")
DLLS = [
    SDK / "lib" / "net462" / "Microsoft.Web.WebView2.Core.dll",
    SDK / "lib" / "net462" / "Microsoft.Web.WebView2.WinForms.dll",
]
LOADER = SDK / "build" / "native" / "x64" / "WebView2Loader.dll"

MANIFEST.write_text('''<?xml version="1.0" encoding="utf-8"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">
  <assemblyIdentity version="1.0.0.0" name="SerpentArena.WebView2"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">
    <security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security>
  </trustInfo>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
    </windowsSettings>
  </application>
</assembly>
''', encoding="utf-8")

def run_build():
    subprocess.check_call([sys.executable, str(TOOLS / "build.py")], cwd=str(ROOT))
    for p in (HTML, COVER, ICON, CS, MANIFEST, *DLLS, LOADER):
        if not p.exists():
            raise SystemExit(f"missing: {p}")

def compile_host():
    if BUILD.exists():
        shutil.rmtree(BUILD)
    BUILD.mkdir(parents=True)
    out = BUILD / "SerpentArena.exe"
    args = [
        str(CSC), "/nologo", "/target:winexe", "/platform:x64", f"/out:{out}",
        f"/win32icon:{ICON}", f"/win32manifest:{MANIFEST}",
        "/r:System.dll", "/r:System.Core.dll", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll",
        f"/r:{DLLS[0]}", f"/r:{DLLS[1]}",
        f"/resource:{HTML},GameHtml", f"/resource:{COVER},CoverPng", f"/resource:{ICON},AppIcon",
        "/optimize+", str(CS),
    ]
    subprocess.check_call(args)
    for dll in DLLS:
        shutil.copy2(dll, BUILD / dll.name)
    shutil.copy2(LOADER, BUILD / LOADER.name)
    (BUILD / "README.txt").write_text(
        "铔囧煙浜夐攱 路 PC WebView2 鐙珛鐗圽n\n"
        "1. 鏁翠釜 SerpentArena-PC 鏂囦欢澶逛竴璧风Щ鍔紝涓嶈鍙鍒禘XE銆俓n"
        "2. 鍙屽嚮 SerpentArena.exe 鍗冲彲鍚姩锛屼笉缁忚繃Edge娴忚鍣ㄧ獥鍙ｃ€俓n"
        "3. 榛樿鏃犺竟妗嗗叏灞忥紱鐢ㄦ父鎴忓彸涓婅鐨勫叏灞忓浘鏍囧垏鎹㈠叏灞?绐楀彛銆俓n"
        "4. 涔熷彲鎸?F11 鎴?Alt+Enter 鍒囨崲锛汚lt+F4 閫€鍑恒€俓n"
        "5. 闇€瑕佺郴缁熷凡瀹夎 Microsoft Edge WebView2 Runtime锛圵indows 11閫氬父鑷甫锛夈€俓n"
        "6. 棣栨鍚姩浼氬湪 %LocalAppData%\\SerpentArena\\WebView2 寤虹珛鐙珛閰嶇疆銆俓n",
        encoding="utf-8-sig"
    )
    return out

def package():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(BUILD, DIST)
    if ZIP.exists():
        ZIP.unlink()
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for p in DIST.rglob("*"):
            if p.is_file():
                z.write(p, p.relative_to(DIST.parent))
    print("DIST", DIST)
    print("ZIP", ZIP, ZIP.stat().st_size)

if __name__ == "__main__":
    run_build()
    exe = compile_host()
    package()
    print("EXE", exe, exe.stat().st_size)

