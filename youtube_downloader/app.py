"""Descargador de videos de YouTube (interfaz simple con yt-dlp).

Úsalo solo con contenido propio, de dominio público o con permiso del autor.
"""
import shutil
import threading
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

import yt_dlp

try:  # ffmpeg incluido en el .exe
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:  # noqa: BLE001
    FFMPEG = shutil.which("ffmpeg")
HAS_FFMPEG = FFMPEG is not None


def build_options(mode, folder, hook):
    opts = {
        "outtmpl": str(Path(folder) / "%(title)s.%(ext)s"),
        "progress_hooks": [hook],
        "noplaylist": True,
        "quiet": True,
    }
    if FFMPEG:
        opts["ffmpeg_location"] = FFMPEG
    if mode == "Audio MP3":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [
            {"key": "FFmpegExtractAudio", "preferredcodec": "mp3"}
        ]
    elif HAS_FFMPEG:
        opts["format"] = "bv*+ba/b"
        opts["merge_output_format"] = "mp4"
    else:  # sin ffmpeg: un solo archivo ya combinado (máx. 720p)
        opts["format"] = "best[ext=mp4]/best"
    return opts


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
        if self.mode.get() == "Audio MP3" and not HAS_FFMPEG:
            messagebox.showerror("Falta ffmpeg", "Para MP3 instala ffmpeg.")
            return
        self.btn.state(["disabled"])
        self.bar["value"] = 0
        threading.Thread(target=self.download, args=(url,), daemon=True).start()

    def hook(self, d):
        if d["status"] == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            pct = d["downloaded_bytes"] * 100 / total if total else 0
            self.after(0, self.update_progress, pct)
        elif d["status"] == "finished":
            self.after(0, self.status.set, "Procesando archivo…")

    def update_progress(self, pct):
        self.bar["value"] = pct
        self.status.set(f"Descargando… {pct:.0f}%")

    def download(self, url):
        try:
            opts = build_options(self.mode.get(), self.folder.get(), self.hook)
            with yt_dlp.YoutubeDL(opts) as ydl:
                ydl.download([url])
            self.after(0, self.finish, "Listo ✔ guardado en la carpeta elegida.")
        except Exception as e:  # noqa: BLE001
            self.after(0, self.finish, f"Error: {e}")

    def finish(self, msg):
        self.status.set(msg)
        self.bar["value"] = 100 if msg.startswith("Listo") else 0
        self.btn.state(["!disabled"])


if __name__ == "__main__":
    App().mainloop()
