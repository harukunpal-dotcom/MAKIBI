#!/usr/bin/env python3
"""薪火 MAKIBI をこの PC、LAN または VPN で起動する。"""

import argparse
import errno
from ipaddress import IPv4Address, IPv4Network
import json
import socket
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread
from urllib.parse import urlsplit
import webbrowser


ROOT = Path(__file__).resolve().parent / "dist"
HOST = "127.0.0.1"
LAN = tuple(IPv4Network(net) for net in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))
TAILNET = IPv4Network("100.64.0.0/10")
FILES = frozenset("""
    index.html style.css main.js worker.js flow.js stove.js hardware.js mesh.js
    render.js wood.js fire.js bricks.webp stove.webp crackle.mp3
""".split())
TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".webp": "image/webp",
    ".mp3": "audio/mpeg",
}


def command(*args):
    return subprocess.check_output(args, timeout=4, stderr=subprocess.DEVNULL, text=True).strip()


def local_networks():
    """Read Ubuntu's own interface list without contacting a remote service."""
    try:
        links = json.loads(command("ip", "-j", "-4", "address", "show", "up"))
        candidates = [(link["ifname"], info["local"]) for link in links
                      for info in link.get("addr_info", [])
                      if info.get("family") == "inet" and info.get("scope") == "global"]
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        try:
            addrs = socket.getaddrinfo(socket.gethostname(), None,
                                       socket.AF_INET, socket.SOCK_STREAM)
            candidates = [("", record[4][0]) for record in addrs]
        except OSError:
            return []
    return list(dict.fromkeys((name, addr) for name, addr in candidates
                              if any(IPv4Address(addr) in net for net in LAN)))


def lan_address():
    candidates = local_networks()
    if not candidates:
        raise ValueError("LAN の IPv4 を検出できません。接続を確認するか --bind で指定してください。")
    if len(candidates) == 1:
        return candidates[0][1]
    try:
        routes = json.loads(command("ip", "-j", "-4", "route", "show", "default"))
    except (OSError, ValueError, subprocess.SubprocessError):
        routes = []
    for route in sorted(routes, key=lambda item: item.get("metric", 0)):
        ips = [ip for name, ip in candidates if name == route.get("dev")]
        if route.get("prefsrc") in ips:
            return route["prefsrc"]
        if len(ips) == 1:
            return ips[0]
    choices = " / ".join("--bind " + ip for _, ip in candidates)
    raise ValueError("LAN の候補が複数あります。--lan の代わりに一つ指定してください。 " + choices)


def select_address(args):
    if args.lan:
        return lan_address()
    if args.tailscale:
        try:
            ip = IPv4Address(command("tailscale", "ip", "--4").splitlines()[0])
        except (OSError, ValueError, IndexError, subprocess.SubprocessError):
            raise ValueError("Tailscale の IPv4 を取得できません。Ubuntu 側のインストールと接続状態を確認してください。") from None
        if ip not in TAILNET:
            raise ValueError("通常の Tailscale アドレスではありません。確認後 --bind で指定してください。")
        return str(ip)
    if args.bind:
        ip = IPv4Address(args.bind)
        if ip.is_unspecified or ip.is_multicast or ip.is_reserved:
            raise ValueError("--bind にはこの PC に割り当てられた個別の IPv4 を指定してください。")
        return str(ip)
    return HOST


class Server(ThreadingHTTPServer):
    """Optional client filter, with the server's own address always allowed."""
    request_queue_size = 32
    allowed = ()

    def verify_request(self, request, client_address):
        addr = IPv4Address(client_address[0])
        return (not self.allowed or addr == IPv4Address(self.server_address[0])
                or any(addr in net for net in self.allowed))


def byte_range(header, size):
    """Return a single inclusive range, or None to return the full resource."""
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", header.strip())
    if not match or not any(match.groups()):
        return None
    left, right = match.groups()
    if left:
        start = int(left)
        end = min(int(right), size - 1) if right else size - 1
    else:
        start, end = max(0, size - int(right)), size - 1
    if start > end:
        raise ValueError("unsatisfiable range")
    return start, end


class Handler(BaseHTTPRequestHandler):
    timeout = 12

    def do_GET(self):
        self.serve(True)

    def do_HEAD(self):
        self.serve(False)

    def serve(self, send_body):
        # The app is deliberately flat. Do not serve parent folders or symlinks.
        try:
            key = urlsplit(self.path).path
        except ValueError:
            return self.send_error(400)
        if key == "/":
            key = "/index.html"
        if not key.startswith("/") or key[1:] not in FILES:
            return self.send_error(404)
        file = ROOT / key[1:]
        if file.suffix not in TYPES or file.is_symlink() or not file.is_file():
            return self.send_error(404)
        try:
            payload = file.read_bytes()
        except OSError:
            return self.send_error(404)
        size = len(payload)
        try:
            part = byte_range(self.headers.get("Range", ""), size)
        except ValueError:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        start, end = part or (0, size - 1)
        self.send_response(206 if part else 200)
        self.send_header("Content-Type", TYPES[file.suffix])
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' data:; worker-src 'self'; "
                         "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        if part:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if send_body:
            try:
                self.wfile.write(memoryview(payload)[start:end + 1])
            except (BrokenPipeError, ConnectionResetError):
                pass  # A browser may cancel one audio read and start another.

    def log_request(self, code="-", size="-"):
        if str(code) not in {"200", "206"}:
            super().log_request(code, size)


def open_browser(url):
    try:
        if webbrowser.open(url, new=2):
            return
    except (webbrowser.Error, OSError):
        pass
    print("ブラウザで上記の URL を開いてください。", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true", help="ブラウザを自動で開かない")
    parser.add_argument("--port", type=int, default=None, help="ポート番号を指定（0 で自動選択）")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--lan", action="store_true", help="LAN の IPv4 を自動選択して共有")
    group.add_argument("--tailscale", action="store_true", help="接続済みの Tailscale の IPv4 で共有")
    group.add_argument("--bind", metavar="IPv4", help="この PC の待ち受け IPv4 を手動指定")
    parser.add_argument("--allow-from", metavar="IPv4[/CIDR]", action="append", default=[],
                        help="許可する接続元の IPv4 またはサブネット（複数回指定可）")
    args = parser.parse_args()
    try:
        host = select_address(args)
        allowed = tuple(IPv4Network(net, strict=False) for net in args.allow_from)
    except ValueError as error:
        parser.error(str(error))
    if args.port is not None and not 0 <= args.port <= 65535:
        parser.error("--port は 0 から 65535 の整数で指定してください。")
    if not (ROOT / "index.html").is_file():
        parser.error("dist/index.html がありません。ZIP 全体を展開してください。")
    port = 8765 if args.port is None else args.port
    try:
        server = Server((host, port), Handler)
    except OSError as error:
        if args.port is None and error.errno == errno.EADDRINUSE:
            server = Server((host, 0), Handler)
        elif error.errno == errno.EADDRNOTAVAIL:
            parser.error(f"{host} はこの PC で利用できません。アドレスを確認してください。")
        else:
            parser.error(f"起動できませんでした。{error}  別のポートは --port 0 で選べます。")
    with server:
        server.allowed = allowed
        url = f"http://{host}:{server.server_port}/"
        print(f"薪火 MAKIBI   {url}", flush=True)
        if not IPv4Address(host).is_loopback:
            print("別の端末のブラウザで上記の URL を開いてください。", flush=True)
            if allowed:
                print("この PC 以外に許可する接続元 " + ", ".join(map(str, allowed)), flush=True)
            else:
                print("このアドレスに接続できる端末は認証なしで閲覧できます。", flush=True)
        print("起動中はこの端末を開いたままにしてください。終了は Ctrl+C です。", flush=True)
        if not args.no_browser:
            Thread(target=open_browser, args=(url,), daemon=True).start()
        try:
            server.serve_forever(poll_interval=0.25)
        except KeyboardInterrupt:
            print("\n薪火を終了しました。")


if __name__ == "__main__":
    main()
