# -*- coding: utf-8 -*-
"""构建 Android 离线 APK（WebView 内嵌完整手机版游戏）。"""
from pathlib import Path
import os, shutil, subprocess, zipfile, sys
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROJECT = Path(r"C:\SerpentArenaBuild\project")
VERSION = "0.46"
SLUG = "0.46标准版"
MOBILE_HTML = ROOT / f"蛇域争锋-手机版-{SLUG}.html"
COVER_ICON = ROOT / f"封面图标-{VERSION}.png"
APK = ROOT / f"蛇域争锋-手机版-{SLUG}.apk"
ALIAS = ROOT / f"SerpentArena-{VERSION}.apk"
APK_WORK = PROJECT / "serpent-alpha.apk"

JAVA_HOME = Path(r"C:\Program Files (x86)\Android\openjdk\jdk-17.0.12")
SDK = Path(os.environ.get("ANDROID_SDK_1_11", r"C:\SerpentArenaSDK"))
BT = SDK / "build-tools" / "android-14"
ANDROID_JAR = SDK / "platform" / "android-13" / "android.jar"
AAPT2 = BT / "aapt2.exe"
D8 = BT / "d8.bat"
ZIPALIGN = BT / "zipalign.exe"
APKSIGNER = BT / "apksigner.bat"
JAVAC = JAVA_HOME / "bin" / "javac.exe"
KEYTOOL = JAVA_HOME / "bin" / "keytool.exe"
KEYSTORE = ROOT / "mobile-apk" / "serpent-release.keystore"
KEY_ALIAS = "serpent"
KEY_PASS = os.environ.get("SERPENT_KEY_PASS", "")

def run(args, cwd=None):
    print("RUN", " ".join(str(x) for x in args))
    env = os.environ.copy()
    env["JAVA_HOME"] = str(JAVA_HOME)
    env["PATH"] = str(JAVA_HOME / "bin") + os.pathsep + env.get("PATH", "")
    subprocess.check_call([str(x) for x in args], cwd=str(cwd or PROJECT), env=env)

def build():
    for p in (MOBILE_HTML, COVER_ICON, AAPT2, ANDROID_JAR, D8, APKSIGNER, JAVAC):
        if not p.exists():
            raise SystemExit(f"missing: {p}")
    source_project = ROOT / "mobile-apk"
    if PROJECT.exists():
        shutil.rmtree(PROJECT)
    shutil.copytree(source_project, PROJECT)
    build_dir = PROJECT / "build"
    assets = PROJECT / "assets"
    for d in (build_dir, assets):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)
    shutil.copy2(MOBILE_HTML, assets / "serpent-game.html")
    # 生成 Android 图标
    icon = Image.open(COVER_ICON).convert("RGBA")
    for density, size in {"mdpi":48, "hdpi":72, "xhdpi":96, "xxhdpi":144, "xxxhdpi":192}.items():
        d = PROJECT / "res" / f"mipmap-{density}"
        d.mkdir(parents=True, exist_ok=True)
        icon.resize((size, size), Image.LANCZOS).save(d / "ic_launcher.png")
    # aapt2
    res_zip = build_dir / "res.zip"
    run([AAPT2, "compile", "--dir", PROJECT/"res", "-o", res_zip])
    base_apk = build_dir / "base.apk"
    run([AAPT2, "link", "-o", base_apk, "-I", ANDROID_JAR,
         "--manifest", PROJECT/"AndroidManifest.xml", "-R", res_zip,
         "-A", assets, "--auto-add-overlay", "--java", build_dir/"gen"])
    # javac
    classes = build_dir / "classes"
    classes.mkdir()
    java_file = PROJECT / "src" / "com" / "serpentarena" / "game" / "MainActivity.java"
    run([JAVAC, "-encoding", "UTF-8", "-source", "8", "-target", "8",
         "-classpath", ANDROID_JAR, "-d", classes, java_file])
    # d8
    dex_dir = build_dir / "dex"
    dex_dir.mkdir()
    class_files = list(classes.rglob("*.class"))
    run([D8, "--release", "--lib", ANDROID_JAR, "--output", dex_dir] + class_files)
    dex = dex_dir / "classes.dex"
    # add dex to apk
    unsigned = build_dir / "unsigned.apk"
    shutil.copy2(base_apk, unsigned)
    with zipfile.ZipFile(unsigned, "a", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex, "classes.dex")
    # zipalign
    aligned = build_dir / "aligned.apk"
    run([ZIPALIGN, "-f", "4", unsigned, aligned])
    # keystore
    if not KEYSTORE.exists():
        run([KEYTOOL, "-genkeypair", "-keystore", KEYSTORE, "-alias", KEY_ALIAS,
             "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000",
             "-storepass", KEY_PASS, "-keypass", KEY_PASS,
             "-dname", "CN=Serpent Arena, O=Serpent Arena, C=CN"])
    if APK_WORK.exists(): APK_WORK.unlink()
    run([APKSIGNER, "sign", "--ks", KEYSTORE, "--ks-key-alias", KEY_ALIAS,
         "--ks-pass", f"pass:{KEY_PASS}", "--key-pass", f"pass:{KEY_PASS}",
         "--out", APK_WORK, aligned])
    shutil.copy2(APK_WORK, APK)
    shutil.copy2(APK_WORK, ALIAS)
    print("APK", APK, APK.stat().st_size)
    run([APKSIGNER, "verify", "--print-certs", APK_WORK])

if __name__ == "__main__":
    build()
