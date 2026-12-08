#!/usr/bin/env python3
"""Local audiobook publishing helper. No network requests or shell execution."""
import argparse
import json
import math
import re
import shutil
import subprocess
import tempfile
import wave
import zipfile
from pathlib import Path

def extract(src, dst):
    from pypdf import PdfReader
    if src.stat().st_size > 200 * 1024**2:
        raise ValueError("PDF exceeds 200 MiB")
    r = PdfReader(src)
    if r.is_encrypted:
        raise ValueError("Encrypted PDF is unsupported")
    pages = [p.extract_text() or "" for p in r.pages]
    if not any(p.strip() for p in pages):
        raise ValueError("No text found: scanned PDF needs OCR")
    dst.write_text("\n\n".join(pages), encoding="utf-8")

def esc(value):
    return str(value).replace("\\", "\\\\").replace("\r", " ").replace("\n", " ").replace("=", "\\=").replace(";", "\\;").replace("#", "\\#")

def ffmeta(meta, durations):
    lines = [";FFMETADATA1", "title=" + esc(meta.get("title", "")), "artist=" + esc(meta.get("author", "")), "comment=" + esc(meta.get("description", ""))]
    t = 0
    for c, duration in zip(meta["chapters"], durations):
        end = t + round(duration * 1000)
        lines += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={t}", f"END={end}", "title=" + esc(c["name"])]
        t = end
    return "\n".join(lines) + "\n"

def convert(src, dst, fmt, loudnorm):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("Install FFmpeg and add it to PATH")
    dst.mkdir(parents=True, exist_ok=True)
    filt = ["-af", "loudnorm=I=-18:TP=-1.5:LRA=11"] if loudnorm else []
    with tempfile.TemporaryDirectory(prefix="aitruyen-") as work, zipfile.ZipFile(src) as z:
        root = Path(work)
        infos = z.infolist()
        if len(infos) > 6000 or sum(i.file_size for i in infos) > 550 * 1024**2 or len({i.filename for i in infos}) != len(infos):
            raise ValueError("Invalid or oversized audiobook package")
        if z.getinfo("audiobook.json").file_size > 16 * 1024**2:
            raise ValueError("Metadata too large")
        meta = json.loads(z.read("audiobook.json"))
        chapters = meta["chapters"]
        if not isinstance(chapters, list) or not 1 <= len(chapters) <= 1000:
            raise ValueError("Invalid chapter list")
        paths, durations = [], []
        for i, c in enumerate(chapters, 1):
            name = c["file"]
            if not re.fullmatch(r"\d{3,4}\.wav", name):
                raise ValueError("Invalid chapter filename")
            p = root / f"chapter-{i:04d}.wav"
            with z.open(name) as input_, p.open("wb") as output:
                shutil.copyfileobj(input_, output)
            with wave.open(str(p), "rb") as w:
                if (w.getnchannels(), w.getsampwidth(), w.getframerate()) != (1, 2, 24000):
                    raise ValueError("Expected mono PCM16 24 kHz WAV")
                d = w.getnframes() / w.getframerate()
                if not 0 < d <= 1801:
                    raise ValueError("Invalid duration")
                durations.append(d)
            paths.append(p)
            if fmt in ("mp3", "both"):
                subprocess.run([ffmpeg, "-nostdin", "-n", "-v", "error", "-i", str(p), *filt, "-c:a", "libmp3lame", "-b:a", "96k", "-metadata", "title=" + str(c["name"]), "-metadata", "artist=" + str(meta.get("author", "")), str(dst / f"{i:03d}.mp3")], check=True)
        if fmt in ("m4b", "both"):
            concat = root / "concat.txt"
            concat.write_text("".join(f"file '{p.name}'\n" for p in paths), encoding="utf-8")
            tags = root / "metadata.txt"
            tags.write_text(ffmeta(meta, durations), encoding="utf-8")
            subprocess.run([ffmpeg, "-nostdin", "-n", "-v", "error", "-f", "concat", "-safe", "1", "-i", str(concat), "-f", "ffmetadata", "-i", str(tags), "-map", "0:a", "-map_metadata", "1", "-map_chapters", "1", *filt, "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "-f", "mp4", str(dst / "audiobook.m4b")], check=True)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("extract")
    e.add_argument("source", type=Path)
    e.add_argument("output", type=Path)
    c = sub.add_parser("convert")
    c.add_argument("source", type=Path)
    c.add_argument("output", type=Path)
    c.add_argument("--format", choices=["mp3", "m4b", "both"], default="both")
    c.add_argument("--loudnorm", action="store_true")
    args = p.parse_args()
    if args.cmd == "extract":
        extract(args.source, args.output)
    else:
        convert(args.source, args.output, args.format, args.loudnorm)

if __name__ == "__main__":
    main()
