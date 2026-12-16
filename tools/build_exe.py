# -*- coding: utf-8 -*-
"""把完整 HTML、封面和图标嵌入一个 Windows 启动器 EXE。"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent.parent
VERSION = "0.43"
SLUG = "0.43标准版"
HTML = ROOT / f"蛇域争锋-电脑版-{SLUG}.html"
COVER = ROOT / f"封面-{SLUG}.png"
ICON = ROOT / f"蛇域争锋-{VERSION}.ico"
CS = ROOT / "tools" / "launcher.cs"
OUT = ROOT / f"蛇域争锋-{SLUG}.exe"

CSC_CANDIDATES = [
    Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"),
    Path(r"C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"),
]


def main():
    for path in (HTML, COVER, ICON, CS):
        if not path.exists():
            raise SystemExit(f"missing: {path}")
    csc = next((p for p in CSC_CANDIDATES if p.exists()), None)
    if csc is None:
        raise SystemExit("csc.exe not found")
    args = [
        str(csc), "/nologo", "/target:winexe", f"/out:{OUT}",
        f"/win32icon:{ICON}",
        "/r:System.dll", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll",
        f"/resource:{HTML},GameHtml",
        f"/resource:{COVER},CoverPng",
        f"/resource:{ICON},AppIcon",
        "/optimize+",
        str(CS),
    ]
    print("compiling", OUT)
    subprocess.check_call(args)
    print("built", OUT, OUT.stat().st_size)


if __name__ == "__main__":
    main()
