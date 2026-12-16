#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 src/ 中的模块化源码内联成一个可双击运行的独立 HTML。
不依赖任何第三方库，也不会压缩代码，方便直接查看 / 修改产物。

用法：
    python tools/build.py
    py -3 tools/build.py
"""
from __future__ import annotations

import datetime as _dt
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
STYLES = [
    "01-base.css",
    "02-hud.css",
    "03-menu.css",
    "04-mobile.css",
    "05-perks.css",
    "07-settings.css",
]

# 加载顺序很重要：后加载的脚本可以使用先前定义的 SA.*。
SCRIPTS = [
    "config.js",
    "utils.js",
    "map-texture.js",
    "wechat.js",
    "player-skins.js",
    "ultimates.js",
    "audio.js",
    "music.js",
    "buffs.js",
    "perks.js",
    "input.js",
    "particles.js",
    "camera.js",
    "world.js",
    "snake.js",
    "ai.js",
    "snake-artist.js",
    "renderer.js",
    "game.js",
    "ui.js",
    "main.js",
]

DESKTOP_NAME = "snake-arena.html"
MOBILE_NAME = "snake-arena-mobile.html"

# 版本命名约定：每次改版递增；最终交付文件名自动带版本后缀。
VERSION = "0.46 标准版"
VERSION_SLUG = "0.46标准版"
DESKTOP_SHARE_NAME = f"蛇域争锋-电脑版-{VERSION_SLUG}.html"
MOBILE_SHARE_NAME = f"蛇域争锋-手机版-{VERSION_SLUG}.html"

DEVICE_SETTINGS = {
    "desktop": {
        f"title": f"蛇域争锋 · Serpent Arena {VERSION}",
        "viewport": "width=device-width, initial-scale=1",
    },
    "mobile": {
        f"title": f"蛇域争锋 · 手机版 Serpent Arena {VERSION}",
        "viewport": "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
    },
}


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def build_css() -> str:
    chunks = []
    for name in STYLES:
        path = SRC / "styles" / name
        if not path.exists():
            raise FileNotFoundError(f"Missing stylesheet: {path}")
        chunks.append(f"/* ===== src/styles/{name} ===== */\n{read_text(path).strip()}\n")
    return "\n".join(chunks)


def build_js() -> str:
    chunks = []
    for name in SCRIPTS:
        path = SRC / "js" / name
        if not path.exists():
            raise FileNotFoundError(f"Missing script: {path}")
        code = read_text(path).strip()
        if "</script" in code.lower():
            raise ValueError(f"{name} contains a literal </script>; wrap it before inlining.")
        chunks.append(f"/* ===== src/js/{name} ===== */\n{code}\n")
    return "\n".join(chunks)


def build_one(template: str, css: str, js: str, device: str) -> str:
    settings = DEVICE_SETTINGS[device]
    stamp = _dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    out = template
    out = out.replace("__DEVICE__", device)
    out = out.replace("__VIEWPORT__", settings["viewport"])
    out = out.replace("__TITLE__", settings["title"])
    out = out.replace("__VERSION__", VERSION)
    out = out.replace("/*__STYLES__*/", f"/* Generated {stamp}. Edit src/styles/*.css then rebuild. */\n{css}")
    out = out.replace(
        "/*__SCRIPTS__*/",
        f"/* Generated {stamp}. Edit src/js/*.js then rebuild. */\n{js}",
    )
    if "__DEVICE__" in out or "__STYLES__" in out or "__SCRIPTS__" in out:
        raise ValueError("Template placeholders remain after build.")
    return out


def main() -> int:
    template_path = SRC / "template.html"
    if not template_path.exists():
        raise FileNotFoundError(template_path)
    template = read_text(template_path)
    css = build_css()
    js = build_js()

    for device, filename in (("desktop", DESKTOP_NAME), ("mobile", MOBILE_NAME)):
        html = build_one(template, css, js, device)
        target = ROOT / filename
        target.write_text(html, encoding="utf-8", newline="\n")
        size = target.stat().st_size
        print(f"[build] {filename:28s} {size / 1024:8.1f} KB")
        share_name = DESKTOP_SHARE_NAME if device == "desktop" else MOBILE_SHARE_NAME
        shutil.copy2(target, ROOT / share_name)
        print(f"[build] {share_name:28s} {size / 1024:8.1f} KB")

    total = len(css) + len(js)
    print(f"[build] sources {len(SCRIPTS)} js + {len(STYLES)} css, {total / 1024:.1f} KB inlined")
    print("[build] done. Open snake-arena.html to play.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001
        print(f"[build] FAILED: {exc}", file=sys.stderr)
        raise
