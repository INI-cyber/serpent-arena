#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
局域网手机版启动器：构建手机版，启动静态 HTTP 服务，并显示带二维码的连接页。

手机与电脑需连接同一个 Wi-Fi（或热点）。如果手机打不开：
1. Windows 防火墙首次询问时，请允许 Python 访问“专用网络”；
2. 确认电脑/手机不在“访客网络”隔离模式；
3. 也可以直接把 snake-arena-mobile.html 发送到手机，作为离线文件打开。

二维码部分使用 Project Nayuki 的 qrcodegen（MIT License，见 tools/qrcodegen.py）。
"""
from __future__ import annotations

import argparse
import html
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001
        pass

ROOT = Path(__file__).resolve().parent.parent
MOBILE_FILE = ROOT / "snake-arena-mobile.html"
DESKTOP_FILE = ROOT / "snake-arena.html"
DEFAULT_PORT = 8787

try:
    from qrcodegen import QrCode
except Exception:  # noqa: BLE001
    QrCode = None


def build_game() -> bool:
    build_script = ROOT / "tools" / "build.py"
    if not build_script.exists():
        return False
    print("[build] rebuilding standalone game files ...", flush=True)
    try:
        result = subprocess.run(
            [sys.executable, str(build_script)],
            cwd=str(ROOT),
            check=False,
        )
        return result.returncode == 0
    except Exception as exc:  # noqa: BLE001
        print(f"[build] failed: {exc}", flush=True)
        return False


def usable_lan_ip(ip: str) -> bool:
    if not ip or ip.startswith("127.") or ip.startswith("169.254.") or ip.startswith("0."):
        return False
    # 198.18.0.0/15 是网络基准测试保留段，常见于 VPN / 虚拟网卡，不属于家庭局域网。
    if ip.startswith("198.18.") or ip.startswith("198.19."):
        return False
    return True


def private_ip_score(ip: str) -> int:
    if ip.startswith("192.168."):
        return 0
    if ip.startswith("10."):
        return 1
    if ip.startswith("172."):
        try:
            second = int(ip.split(".")[1])
            if 16 <= second <= 31:
                return 2
        except Exception:  # noqa: BLE001
            pass
    if ip.startswith("169.254."):
        return 9
    return 5


def get_lan_ips() -> list[str]:
    ordered: list[str] = []
    # 连接一个外部地址（不实际发送数据）通常能拿到当前默认路由的局域网 IP。
    # 优先保留该地址，避免 Hyper-V / VPN 的虚拟网卡排到二维码前面。
    for probe in ("8.8.8.8", "1.1.1.1", "192.168.1.1"):
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            sock.settimeout(0.35)
            sock.connect((probe, 80))
            ip = sock.getsockname()[0]
            if usable_lan_ip(ip) and ip not in ordered:
                ordered.append(ip)
        except Exception:  # noqa: BLE001
            pass
        finally:
            sock.close()
    try:
        hostname = socket.gethostname()
        for ip in socket.gethostbyname_ex(hostname)[2]:
            if usable_lan_ip(ip) and ip not in ordered:
                ordered.append(ip)
    except Exception:  # noqa: BLE001
        pass
    primary = ordered[:1]
    rest = sorted(ordered[1:], key=private_ip_score)
    return primary + rest


def qr_svg(text: str, box_size: int = 9) -> str:
    if QrCode is None:
        return ""
    try:
        qr = QrCode.encode_text(text, QrCode.Ecc.MEDIUM)
        size = qr.get_size()
        border = 4
        total = size + border * 2
        parts = []
        for y in range(size):
            for x in range(size):
                if qr.get_module(x, y):
                    parts.append(
                        f"M{(x + border) * box_size},{(y + border) * box_size}"
                        f"h{box_size}v{box_size}h-{box_size}z"
                    )
        width = total * box_size
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {width}" '
            f'width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="手机版二维码">'
            f'<rect width="{width}" height="{width}" fill="#f3ffe9"/>'
            f'<path fill="#06251b" d="{"".join(parts)}"/>'
            "</svg>"
        )
    except Exception:  # noqa: BLE001
        return ""


def make_connect_page(lan_ip: str, port: int) -> str:
    host = lan_ip or "127.0.0.1"
    url = f"http://{host}:{port}/play"
    qr = qr_svg(url)
    escaped_url = html.escape(url)
    qr_markup = qr if qr else '<div class="qr-missing">二维码生成失败<br>请手动输入下方地址</div>'
    warning = ""
    if not lan_ip or lan_ip.startswith("127."):
        warning = '<p class="warn">没有检测到可用的局域网 IP。请检查网络连接后重启服务。</p>'
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#04110e">
<title>手机接入 · 蛇域争锋</title>
<style>
  :root {{ color-scheme: dark; --jade:#61f0ba; --amber:#f2cb70; --ink:#e9f8ef; --muted:#8aa79b; }}
  * {{ box-sizing:border-box; }}
  html,body {{ margin:0; min-height:100%; background:#020a08; color:var(--ink);
    font-family:"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif; }}
  body {{ min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:28px 18px;
    background:
      radial-gradient(circle at 18% 18%, rgba(22,91,71,.42), transparent 40%),
      radial-gradient(circle at 88% 78%, rgba(96,69,25,.24), transparent 43%),
      linear-gradient(145deg,#04130f 0%,#02100c 54%,#010806 100%); }}
  body::before {{ content:""; position:fixed; inset:0; pointer-events:none; opacity:.55;
    background-image:linear-gradient(rgba(122,235,196,.035) 1px,transparent 1px),
      linear-gradient(90deg,rgba(122,235,196,.035) 1px,transparent 1px); background-size:46px 46px;
    mask-image:radial-gradient(circle at center,#000 0%,transparent 76%);
    -webkit-mask-image:radial-gradient(circle at center,#000 0%,transparent 76%); }}
  main {{ position:relative; width:min(1030px,100%); }}
  .topline {{ display:flex; justify-content:space-between; gap:20px; align-items:center;
    margin-bottom:22px; color:var(--muted); font:500 9px/1.4 Consolas,monospace; letter-spacing:.18em; }}
  .topline b {{ color:var(--jade); font-weight:600; }}
  .shell {{ display:grid; grid-template-columns:minmax(0,1.15fr) minmax(300px,.69fr); gap:0;
    overflow:hidden; border:1px solid rgba(148,244,208,.17); border-radius:24px;
    background:linear-gradient(148deg,rgba(17,45,36,.72),rgba(3,16,12,.94) 55%);
    box-shadow:0 32px 110px rgba(0,0,0,.52); }}
  .copy {{ padding:clamp(26px,4.5vw,54px); }}
  .eyebrow {{ color:var(--amber); font:500 9px/1.5 Consolas,monospace; letter-spacing:.22em; }}
  h1 {{ margin:17px 0 0; font-family:"Songti SC","STSong","SimSun",serif;
    font-size:clamp(40px,6vw,68px); line-height:1.08; letter-spacing:.03em; font-weight:700; }}
  h1 span {{ color:var(--amber); }}
  .sub {{ margin:15px 0 0; max-width:500px; color:var(--muted); font-size:12px; line-height:2; }}
  .steps {{ display:grid; gap:9px; margin:24px 0 0; }}
  .step {{ display:flex; align-items:center; gap:12px; color:#bfd8ca; font-size:11px; line-height:1.7; }}
  .step b {{ color:var(--jade); font:500 9px Consolas,monospace; letter-spacing:.08em;
    width:26px; height:26px; display:flex; align-items:center; justify-content:center;
    border:1px solid rgba(97,240,186,.24); border-radius:50%; background:rgba(97,240,186,.045); }}
  .urlbox {{ display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:23px;
    padding:11px 12px; border:1px solid rgba(149,243,208,.17); border-radius:10px;
    background:rgba(2,13,10,.64); }}
  code {{ color:var(--jade); font-size:12px; word-break:break-all; font-family:Consolas,"Courier New",monospace; }}
  .copy-btn {{ flex:0 0 auto; border:1px solid rgba(97,240,186,.25); border-radius:6px; padding:6px 10px;
    background:rgba(97,240,186,.06); color:var(--jade); font-size:9px; cursor:pointer; }}
  .copy-btn:hover {{ background:rgba(97,240,186,.13); }}
  .note {{ margin:13px 0 0; color:#718e80; font-size:9px; line-height:1.9; }}
  .warn {{ color:#ffb48f; font-size:10px; }}
  .actions {{ display:flex; flex-wrap:wrap; gap:9px; margin-top:22px; }}
  a.btn {{ display:inline-flex; text-decoration:none; align-items:center; justify-content:center;
    min-height:39px; padding:0 16px; border-radius:8px; font-size:11px; font-weight:600; letter-spacing:.04em; }}
  a.primary {{ background:linear-gradient(115deg,#d8ffcf,#62edb4); color:#04140f; box-shadow:0 10px 28px rgba(56,220,166,.16); }}
  a.ghost {{ border:1px solid rgba(170,235,210,.16); color:#c3dbd0; background:rgba(180,255,225,.03); }}
  .qr-panel {{ display:flex; flex-direction:column; justify-content:center; align-items:center; gap:17px;
    padding:clamp(22px,4vw,40px); border-left:1px solid rgba(148,244,208,.12);
    background:radial-gradient(circle at 50% 34%,rgba(97,240,186,.06),transparent 60%); }}
  .qr-kicker {{ color:var(--muted); font:500 8px Consolas,monospace; letter-spacing:.22em; }}
  .qr-card {{ width:min(258px,100%); padding:13px; border-radius:13px; background:#f3ffe9;
    box-shadow:0 18px 48px rgba(0,0,0,.35),0 0 0 1px rgba(255,255,255,.28); }}
  .qr-card svg, .qr-missing {{ display:block; width:100%; height:auto; aspect-ratio:1/1; }}
  .qr-missing {{ display:flex; align-items:center; justify-content:center; text-align:center;
    color:#174433; background:#e8f6dd; padding:20px; font-size:11px; line-height:1.8; border-radius:6px; }}
  .qr-url {{ color:var(--muted); font:500 9px Consolas,monospace; text-align:center; word-break:break-all; }}
  .qr-note {{ color:#617d70; font-size:9px; line-height:1.8; text-align:center; max-width:230px; }}
  footer {{ display:flex; justify-content:space-between; gap:20px; margin-top:16px;
    color:#4f6a60; font:400 8px Consolas,monospace; letter-spacing:.08em; }}
  @media (max-width:740px) {{
    body {{ align-items:flex-start; padding:16px 12px 26px; }}
    .shell {{ grid-template-columns:1fr; border-radius:18px; }}
    .copy {{ padding:24px 20px; }}
    .qr-panel {{ border-left:0; border-top:1px solid rgba(148,244,208,.12); padding:24px 20px 28px; }}
    .qr-card {{ width:210px; }}
    .topline {{ margin-bottom:14px; }}
    footer {{ flex-wrap:wrap; }}
  }}
</style>
</head>
<body>
<main>
  <div class="topline"><span> SERPENT ARENA / <b>MOBILE LINK</b></span><span>LOCAL HUNT NETWORK · 07</span></div>
  <div class="shell">
    <section class="copy">
      <div class="eyebrow">手机与电脑，同一片蛇域</div>
      <h1>把猎场<br><span>带到掌心。</span></h1>
      <p class="sub">手机版已经准备好。让手机和电脑连接同一个 Wi-Fi，扫描右侧二维码即可进入同一份游戏。无需安装 App，也无需联网下载素材。</p>
      <div class="steps">
        <div class="step"><b>01</b><span>确保手机和电脑连接同一个 Wi-Fi 或热点。</span></div>
        <div class="step"><b>02</b><span>用手机相机扫描二维码，在浏览器中打开。</span></div>
        <div class="step"><b>03</b><span>点按“进入蛇域”，左摇杆转向，右下按钮疾冲。</span></div>
      </div>
      <div class="urlbox"><code id="phone-url">{escaped_url}</code><button class="copy-btn" id="copy-url" type="button">复制</button></div>
      <p class="note">如果手机打不开：请确认电脑防火墙允许 Python 访问“专用网络”，并关闭路由器的访客网络隔离。</p>
      {warning}
      <div class="actions">
        <a class="btn primary" href="{escaped_url}" target="_blank" rel="noreferrer">在电脑打开手机版 ↗</a>
        <a class="btn ghost" href="/desktop" target="_blank" rel="noreferrer">打开电脑版</a>
      </div>
      <p class="note">也可以直接把 <b>snake-arena-mobile.html</b> 发送到手机，离线打开游玩。</p>
    </section>
    <aside class="qr-panel">
      <div class="qr-kicker">SCAN TO ENTER THE HUNT</div>
      <div class="qr-card">{qr_markup}</div>
      <div class="qr-url">{host}:{port}/play</div>
      <p class="qr-note">由本机临时提供服务。<br>关闭启动窗口后，手机链接即失效。</p>
    </aside>
  </div>
  <footer><span>蛇域争锋 · 手机接入</span><span>SERPENT ARENA v1.0</span></footer>
</main>
<script>
  const btn = document.getElementById('copy-url');
  if (btn) {{
    btn.addEventListener('click', async () => {{
      try {{
        await navigator.clipboard.writeText(document.getElementById('phone-url').textContent);
        btn.textContent = '已复制';
        setTimeout(() => btn.textContent = '复制', 1500);
      }} catch (err) {{
        const range = document.createRange();
        range.selectNodeContents(document.getElementById('phone-url'));
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        btn.textContent = '请按 Ctrl+C';
      }}
    }});
  }}
</script>
</body>
</html>"""


class GameRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path in ("/", "/connect", "/connect/"):
            self._serve_bytes(self.server.connect_page.encode("utf-8"), "text/html; charset=utf-8")
            return
        if path in ("/play", "/play/", "/m", "/m/"):
            self._serve_file(MOBILE_FILE)
            return
        if path in ("/desktop", "/desktop/"):
            self._serve_file(DESKTOP_FILE)
            return
        super().do_GET()

    def _serve_file(self, path: Path) -> None:
        if not path.exists():
            self.send_error(404, "Game build not found. Run tools/build.py first.")
            return
        self._serve_bytes(path.read_bytes(), "text/html; charset=utf-8")

    def _serve_bytes(self, data: bytes, content_type: str) -> None:
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, max-age=0")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args) -> None:
        # 保持控制台干净，只记录真正进入游戏的请求。
        path = self.path or ""
        if any(key in path for key in ("/play", "/desktop", "/")):
            sys.stdout.write(f"[http] {self.address_string()}  {fmt % args}\n")
            sys.stdout.flush()


def bind_server(preferred_port: int) -> ThreadingHTTPServer:
    last_error: Exception | None = None
    for port in range(preferred_port, preferred_port + 30):
        try:
            server = ThreadingHTTPServer(("0.0.0.0", port), GameRequestHandler)
            server.daemon_threads = True
            return server
        except OSError as exc:
            last_error = exc
            continue
    raise RuntimeError(f"无法绑定端口：{last_error}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve Serpent Arena to your phone over LAN.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="preferred port (default 8787)")
    parser.add_argument("--no-build", action="store_true", help="do not rebuild before serving")
    parser.add_argument("--no-open", action="store_true", help="do not open the browser")
    args = parser.parse_args()

    if not args.no_build:
        if not build_game():
            print("[warn] build failed; using existing standalone HTML if present.", flush=True)

    if not MOBILE_FILE.exists():
        print(f"[error] missing {MOBILE_FILE.name}. Run tools/build.py first.", flush=True)
        return 1

    server = bind_server(max(1024, min(65535, args.port)))
    port = server.server_address[1]
    ips = get_lan_ips()
    lan_ip = ips[0] if ips else "127.0.0.1"
    server.connect_page = make_connect_page(lan_ip, port)  # type: ignore[attr-defined]
    phone_url = f"http://{lan_ip}:{port}/play"
    local_url = f"http://127.0.0.1:{port}/"

    line = "=" * 66
    print("", flush=True)
    print(line, flush=True)
    print("  蛇域争锋 · 手机版局域网服务 / SERPENT ARENA MOBILE SERVER", flush=True)
    print(line, flush=True)
    print("  1. 手机和电脑必须连接同一个 Wi-Fi 或热点。", flush=True)
    print("  2. 手机扫描浏览器中打开的二维码，或直接输入：", flush=True)
    print(f"     {phone_url}", flush=True)
    print("  3. 如手机打不开，请在 Windows 防火墙中允许 Python 访问专用网络。", flush=True)
    print("", flush=True)
    print(f"  连接页（电脑）: {local_url}", flush=True)
    print("  按 Ctrl+C 结束服务。", flush=True)
    if not ips:
        print("  [warn] 未检测到局域网 IP，手机可能无法访问。", flush=True)
    elif len(ips) > 1:
        print("  检测到多张网卡：", ", ".join(ips), flush=True)
        print("  如果无法连接，可尝试把上面的 IP 换成另一个网卡地址。", flush=True)
    print(line, flush=True)
    print("", flush=True)

    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(local_url)).start()

    try:
        server.serve_forever(poll_interval=0.4)
    except KeyboardInterrupt:
        print("\n[server] 正在关闭……", flush=True)
    finally:
        server.server_close()
        time.sleep(0.1)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001
        print(f"[server] 启动失败：{exc}", file=sys.stderr, flush=True)
        raise
