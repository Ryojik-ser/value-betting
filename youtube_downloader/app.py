"""Descargador de videos de YouTube (interfaz simple).

Usa yt-dlp.exe (se baja solo la primera vez). Si una descarga falla porque
YouTube cambió algo, se actualiza yt-dlp automáticamente y se reintenta.
Úsalo solo con contenido propio, de dominio público o con permiso del autor.
"""
import os
import re
import shutil
import subprocess
import sys
import threading
import tkinter as tk
import urllib.request
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

try:  # ffmpeg incluido en el .exe
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:  # noqa: BLE001
    FFMPEG = shutil.which("ffmpeg")

APP_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "DescargarYouTube"
YTDLP = APP_DIR / "yt-dlp.exe"
YTDLP_URL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe"
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def ensure_ytdlp():
    if YTDLP.exists():
        return
    APP_DIR.mkdir(parents=True, exist_ok=True)
    tmp = YTDLP.with_suffix(".tmp")
    urllib.request.urlretrieve(YTDLP_URL, tmp)
    tmp.replace(YTDLP)


def update_ytdlp():
    subprocess.run([str(YTDLP), "-U"], capture_output=True,
                   creationflags=NO_WINDOW, timeout=300)


def run_download(url, mode, folder, on_progress):
    """Devuelve (ok, mensaje_de_error)."""
    cmd = [str(YTDLP), "--no-playlist", "--newline",
           "--progress-template", "PCT %(progress._percent_str)s",
           "-o", str(Path(folder) / "%(title)s.%(ext)s")]
    cmd += ["--write-thumbnail"]  # guarda la portada junto al archivo
    if FFMPEG:
        cmd += ["--ffmpeg-location", FFMPEG, "--convert-thumbnails", "jpg"]
        if "music.youtube.com" in url:  # YouTube Music: portada cuadrada
            cmd += ["--ppa", "ThumbnailsConvertor+ffmpeg_o:-vf crop=ih:ih"]
    if mode == "Audio MP3":
        cmd += ["-x", "--audio-format", "mp3", "--embed-thumbnail"]
    elif FFMPEG:
        cmd += ["-f", "bv*+ba/b", "--merge-output-format", "mp4"]
    else:
        cmd += ["-f", "best[ext=mp4]/best"]
    cmd.append(url)

    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, encoding="utf-8", errors="replace",
                            creationflags=NO_WINDOW)
    last = ""
    for line in proc.stdout:
        m = re.match(r"PCT\s+([\d.]+)%", line.strip())
        if m:
            on_progress(float(m.group(1)))
        elif line.strip():
            last = line.strip()
    proc.wait()
    return proc.returncode == 0, last


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Descargar de YouTube")
        self.geometry("520x230")
        self.folder = tk.StringVar(value=str(Path.home() / "Downloads"))
        self.url = tk.StringVar()
        self.mode = tk.StringVar(value="Video MP4")
        self.status = tk.StringVar(value="Pega un enlace y pulsa Descargar.")

        pad = {"padx": 10, "pady": 5}
        ttk.Label(self, text="Enlace:").grid(row=0, column=0, sticky="w", **pad)
        ttk.Entry(self, textvariable=self.url, width=50).grid(
            row=0, column=1, columnspan=2, sticky="ew", **pad)
        ttk.Label(self, text="Formato:").grid(row=1, column=0, sticky="w", **pad)
        ttk.Combobox(self, textvariable=self.mode, state="readonly",
                     values=["Video MP4", "Audio MP3"]).grid(
            row=1, column=1, sticky="w", **pad)
        ttk.Label(self, text="Carpeta:").grid(row=2, column=0, sticky="w", **pad)
        ttk.Entry(self, textvariable=self.folder).grid(
            row=2, column=1, sticky="ew", **pad)
        ttk.Button(self, text="…", width=3, command=self.pick_folder).grid(
            row=2, column=2, **pad)
        self.btn = ttk.Button(self, text="Descargar", command=self.start)
        self.btn.grid(row=3, column=1, sticky="w", **pad)
        self.bar = ttk.Progressbar(self, maximum=100)
        self.bar.grid(row=4, column=0, columnspan=3, sticky="ew", **pad)
        ttk.Label(self, textvariable=self.status, wraplength=490).grid(
            row=5, column=0, columnspan=3, sticky="w", **pad)
        self.columnconfigure(1, weight=1)

    def pick_folder(self):
        chosen = filedialog.askdirectory(initialdir=self.folder.get())
        if chosen:
            self.folder.set(chosen)

    def start(self):
        url = self.url.get().strip()
        if not url:
            messagebox.showwarning("Falta el enlace", "Pega un enlace de YouTube.")
            return
        if self.mode.get() == "Audio MP3" and not FFMPEG:
            messagebox.showerror("Falta ffmpeg", "Para MP3 instala ffmpeg.")
            return
        self.btn.state(["disabled"])
        self.bar["value"] = 0
        threading.Thread(target=self.download, args=(url,), daemon=True).start()

    def progress(self, pct):
        self.after(0, self.show_progress, pct)

    def show_progress(self, pct):
        self.bar["value"] = pct
        self.status.set(f"Descargando… {pct:.0f}%")

    def say(self, msg):
        self.after(0, self.status.set, msg)

    def download(self, url):
        try:
            if not YTDLP.exists():
                self.say("Preparando por primera vez (necesita internet)…")
                ensure_ytdlp()
            args = (url, self.mode.get(), self.folder.get(), self.progress)
            ok, err = run_download(*args)
            if not ok:  # posible cambio de YouTube: actualizar y reintentar
                self.say("Falló. Actualizando el descargador y reintentando…")
                update_ytdlp()
                ok, err = run_download(*args)
            msg = "Listo ✔ guardado en la carpeta elegida." if ok else f"Error: {err}"
        except Exception as e:  # noqa: BLE001
            ok, msg = False, f"Error: {e}"
        self.after(0, self.finish, ok, msg)

    def finish(self, ok, msg):
        self.status.set(msg)
        self.bar["value"] = 100 if ok else 0
        self.btn.state(["!disabled"])


if __name__ == "__main__":
    if sys.platform != "win32":
        print("Esta versión usa yt-dlp.exe: solo para Windows.")
    App().mainloop()
