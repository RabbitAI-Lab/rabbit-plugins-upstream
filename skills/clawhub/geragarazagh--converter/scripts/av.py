#!/usr/bin/env python3
"""av.py: the fragile video and audio decisions of the converter skill, as one script.

Needs Python 3.8+ and ffmpeg + ffprobe on PATH. Standard library only.
Reads only the files you name, writes only the output you name, uses no network.

usage:
  av.py info FILE...                 streams, and whether each plays everywhere
  av.py play IN OUT.mp4 [--keep-hevc] [--crf N]
                                     mp4 for phones, computers, TVs and browsers:
                                     copies what already fits, re-encodes the rest
  av.py size TARGET IN OUT.mp4 [--lang CODE]
                                     fit a size, e.g. 25M, 8.5MB, 2G (decimal, as mail counts);
                                     one audio track goes in: that language, else the default one
  av.py check SRC OUT                duration and track counts of OUT against SRC

exit codes: 0 done, 1 failed, 2 wrong arguments, 3 nothing to do, 4 ffmpeg missing
"""
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile

UNIVERSAL_AUDIO = {"aac", "mp3"}
TEXT_SUBS = {"subrip", "srt", "ass", "ssa", "webvtt", "mov_text", "text"}
HDR_TRANSFERS = {"smpte2084", "arib-std-b67"}


def fail(msg, code=1):
    print("Error: " + msg, file=sys.stderr)
    sys.exit(code)


def need(tool):
    if not shutil.which(tool):
        fail(tool + " not found. Install ffmpeg (it brings ffprobe): "
             "macOS: brew install ffmpeg | Debian/Ubuntu: sudo apt install ffmpeg | "
             "Windows: winget install Gyan.FFmpeg", 4)


def run(cmd):
    # ffmpeg and ffprobe write UTF-8 everywhere; Windows would read it in its old code page and stop on some letters
    p = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8", errors="replace")
    if p.returncode != 0:
        print("Failed: " + " ".join(cmd), file=sys.stderr)
        print(p.stderr.strip()[-3000:], file=sys.stderr)
        sys.exit(1)
    return p.stdout


def plain(path):
    """The full path: ffmpeg reads a bare «12:30.mp4» as a protocol and «-a.mp4» as an option."""
    return os.path.join(os.getcwd(), path)  # joined, not «normalized»: «link/../a.mp4» must stay what it is


def probe(path):
    need("ffprobe")
    if not os.path.isfile(path):
        fail("not a file: " + path, 2)
    return json.loads(run(["ffprobe", "-v", "error", "-show_format", "-show_streams",
                           "-show_chapters", "-of", "json", plain(path)]))


def is_cover(s):
    return s.get("disposition", {}).get("attached_pic") == 1


def streams(info, kind):
    return [s for s in info.get("streams", []) if s.get("codec_type") == kind and not is_cover(s)]


def seconds(value):
    value = str(value)
    if ":" in value:
        h, m, s = value.split(":")
        return int(h) * 3600 + int(m) * 60 + float(s)
    return float(value)


def duration(info):
    """Longest audio or video stream. The container's duration can lie
    (chapters past the end once made a 60 s file report 570 s)."""
    best = 0.0
    for s in streams(info, "video") + streams(info, "audio"):
        d = s.get("duration") or s.get("tags", {}).get("DURATION")
        if d:
            try:
                best = max(best, seconds(d))
            except ValueError:
                pass
    return best or float(info.get("format", {}).get("duration", 0) or 0)


def video_fits(s, keep_hevc):
    """True when the video stream can be copied into an mp4 that plays everywhere."""
    pix = s.get("pix_fmt", "")
    if s.get("codec_name") == "h264":
        return pix in ("yuv420p", "yuvj420p") and s.get("profile") in (
            "Baseline", "Constrained Baseline", "Main", "High")
    if s.get("codec_name") == "hevc" and keep_hevc:
        return pix in ("yuv420p", "yuv420p10le")
    return False


def interlaced(s):
    return s.get("field_order") not in (None, "", "progressive", "unknown")


def shown_size(s):
    """Width and height as the picture is seen: phones store it sideways with a turn of 90 degrees."""
    w, h = int(s.get("width") or 1280), int(s.get("height") or 720)
    turn = s.get("tags", {}).get("rotate") or 0
    for d in s.get("side_data_list", []):
        turn = d.get("rotation", turn)
    try:
        return (h, w) if round(float(turn)) % 180 else (w, h)
    except ValueError:
        return w, h


def audio_encoder():
    """Apple's AAC encoder on macOS, ffmpeg's own elsewhere."""
    enc = run(["ffmpeg", "-hide_banner", "-encoders"])
    return "aac_at" if " aac_at " in enc else "aac"


def aac_rate(s):
    ch = int(s.get("channels") or 2)
    return "96k" if ch == 1 else "160k" if ch == 2 else "384k"


def three_letter(lang):
    """mp4 keeps only ISO 639-2 codes: a two-letter 'ru' is dropped silently."""
    two = {"en": "eng", "ru": "rus", "uk": "ukr", "de": "deu", "fr": "fra", "es": "spa", "it": "ita",
           "pt": "por", "pl": "pol", "ja": "jpn", "zh": "zho", "ko": "kor", "tr": "tur", "ar": "ara",
           "cs": "ces", "nl": "nld", "el": "ell", "ro": "ron", "sk": "slk", "sv": "swe", "no": "nor", "da": "dan",
           "fi": "fin", "hu": "hun", "he": "heb", "hi": "hin", "bg": "bul", "sr": "srp", "hr": "hrv", "kk": "kaz",
           "lt": "lit", "lv": "lav", "et": "est", "sl": "slv", "vi": "vie", "th": "tha", "id": "ind", "fa": "fas", "be": "bel",
           "ka": "kat", "hy": "hye", "az": "aze", "is": "isl", "ca": "cat", "eu": "eus", "sq": "sqi", "mk": "mkd", "ms": "msa"}
    return two.get(lang, lang)


OLDER = {"ger": "deu", "fre": "fra", "chi": "zho", "cze": "ces", "dut": "nld", "gre": "ell", "rum": "ron", "slo": "slk",
         "per": "fas", "geo": "kat", "arm": "hye", "ice": "isl", "baq": "eus", "alb": "sqi", "mac": "mkd", "may": "msa"}


def language(s):
    """The mark of a stream on one line: whoever made the file wrote it."""
    return re.sub(r"[\x00-\x1f\x7f-\x9f\u2028\u2029]+", " ", s.get("tags", {}).get("language", ""))


def is_language(s, lang):
    """Marked with LANG in any of its codes: de, deu, ger."""
    one = lambda x: OLDER.get(three_letter(x.lower()), three_letter(x.lower()))
    return one(language(s)) == one(lang)


def cmd_info(paths):
    for path in paths:
        info = probe(path)
        fm = info["format"]
        print(f"{path}: {fm.get('format_name')}, {duration(info):.1f} s, "
              f"{int(fm.get('size', 0)) / 1e6:.1f} MB, {len(info.get('chapters', []))} chapters")
        for s in info["streams"]:
            kind, codec = s.get("codec_type"), s.get("codec_name", "?")
            lang = language(s)
            if kind == "video" and is_cover(s):
                print(f"  #{s['index']} cover picture ({codec})")
            elif kind == "video":
                ok = video_fits(s, False)
                note = "plays everywhere" if ok else "needs re-encoding for everywhere"
                if s.get("color_transfer") in HDR_TRANSFERS:
                    note += ", HDR"
                if interlaced(s):
                    note += ", interlaced"
                print(f"  #{s['index']} video {codec} {s.get('profile', '')} {s.get('width')}x{s.get('height')} "
                      f"{s.get('pix_fmt')} {s.get('avg_frame_rate')} fps: {note}")
            elif kind == "audio":
                note = "plays everywhere" if codec in UNIVERSAL_AUDIO else "becomes AAC"
                print(f"  #{s['index']} audio {codec} {s.get('channels')} ch {lang}: {note}")
            elif kind == "subtitle":
                note = "kept as mp4 text" if codec in TEXT_SUBS else "picture subtitles: cannot go into mp4"
                print(f"  #{s['index']} subtitle {codec} {lang}: {note}")
            else:
                print(f"  #{s['index']} {kind} {codec}: dropped")


def free_out(out):
    if os.path.splitext(out)[1].lower() not in (".mp4", ".m4v", ".mov", ".m4a"):
        fail("the result is an mp4: give OUT a name ending in .mp4 (.m4a for sound alone)", 2)
    if os.path.lexists(out):
        fail("output exists, choose another name: " + out, 2)
    try:  # a name or folder that cannot be written is found now, not after hours of encoding
        with open(plain(out), "x"):
            pass
        os.remove(plain(out))
    except OSError as e:
        fail(f"cannot write {out}: {e.strerror}", 2)
    return plain(out)


def work_folder(out):
    """Beside OUT: a half-written or failed file must not look like the finished one."""
    try:
        return tempfile.mkdtemp(prefix="av-work-", dir=os.path.dirname(out))
    except OSError as e:
        fail(f"cannot write beside {out}: {e.strerror}", 2)


def container(out):
    return [] if out.lower().endswith(".mov") else ["-f", "mp4"]  # .m4v by name would refuse mp3 and HEVC


def finish(source, part, out):
    """Checks the result and gives it its name. One that fails the check is kept beside it, marked, to be looked at."""
    report = problem(source, part)
    if not isinstance(report, str) and not os.path.lexists(out):
        try:
            os.link(part, out)  # unlike a rename, never replaces a file that came meanwhile
        except FileExistsError:
            pass
        except OSError:  # a disk without hard links
            os.rename(part, out)
        if os.path.lexists(out):
            return report[0]
    base, ext = os.path.splitext(out)
    aside, n = base + " (not checked)" + ext, 2
    while os.path.lexists(aside):
        aside, n = f"{base} (not checked {n}){ext}", n + 1
    os.rename(part, aside)
    fail((report if isinstance(report, str) else "that name is taken by now") + "; the result is kept as " + aside)


def cmd_play(src, out, keep_hevc, crf):
    need("ffmpeg")
    info = probe(src)
    out = free_out(out)
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", plain(src)]
    maps, codecs, notes = [], [], []
    vids = streams(info, "video")
    if len(vids) > 1:
        notes.append(f"{len(vids) - 1} extra video track(s) dropped")
    if vids:
        v = vids[0]
        maps += ["-map", f"0:{v['index']}"]
        if video_fits(v, keep_hevc):
            codecs += ["-c:v", "copy"]
            if v["codec_name"] == "hevc":
                codecs += ["-tag:v", "hvc1"]  # hev1 plays on a Mac but not on an iPhone
            notes.append("video copied")
        else:
            filters = ["bwdif=mode=send_frame"] if interlaced(v) else []
            filters.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")  # H.264 4:2:0 needs even sides
            codecs += ["-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
                       "-pix_fmt", "yuv420p", "-vf", ",".join(filters)]
            notes.append(f"video {v.get('codec_name')} re-encoded to H.264 (crf {crf})")
            if v.get("color_transfer") in HDR_TRANSFERS:
                notes.append("HDR source: colours may look flat in H.264" + (
                    "; --keep-hevc keeps HDR for Apple devices" if video_fits(v, True) else ""))
    aenc = None
    for i, a in enumerate(streams(info, "audio")):
        maps += ["-map", f"0:{a['index']}"]
        if a.get("codec_name") in UNIVERSAL_AUDIO:
            codecs += [f"-c:a:{i}", "copy"]
        else:
            aenc = aenc or audio_encoder()
            codecs += [f"-c:a:{i}", aenc, f"-b:a:{i}", aac_rate(a)]
            if int(a.get("channels") or 2) > 6:
                codecs += [f"-ac:a:{i}", "6"]
            notes.append(f"audio #{a['index']} {a.get('codec_name')} to AAC")
        lang = a.get("tags", {}).get("language")
        if lang:
            codecs += [f"-metadata:s:a:{i}", "language=" + three_letter(lang)]
    n = 0
    for s in streams(info, "subtitle"):
        if s.get("codec_name") in TEXT_SUBS:
            maps += ["-map", f"0:{s['index']}"]
            codecs += [f"-c:s:{n}", "mov_text"]
            lang = s.get("tags", {}).get("language")
            if lang:
                codecs += [f"-metadata:s:s:{n}", "language=" + three_letter(lang)]
            n += 1
        else:
            notes.append(f"subtitle #{s['index']} is a picture format and was dropped "
                         "(burn it in with -filter_complex overlay if needed)")
    if any(s.get("codec_name") in ("ass", "ssa") for s in streams(info, "subtitle")):
        notes.append("styled subtitles became plain text (mp4 holds no styles)")
    lost = [s for s in info.get("streams", []) if is_cover(s) or s.get("codec_type") == "attachment"]
    if lost:
        notes.append(f"{len(lost)} cover picture(s) or attached file(s) dropped")
    if not maps:
        fail("no audio or video in " + src)
    cmd += maps + codecs + ["-map_metadata", "0", "-map_chapters", "0", "-movflags", "+faststart"]
    work = work_folder(out)
    try:
        part = os.path.join(work, "out" + os.path.splitext(out)[1])
        run(cmd + container(out) + [part])
        report = finish(dict(info, streams=vids[:1] + streams(info, "audio")), part, out)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print("Done: " + out + " (" + report + ")")
    for line in notes:
        print("  " + line)


def parse_size(text):
    m = re.fullmatch(r"([\d.]+)\s*([KMG])B?", text.strip().upper())
    try:
        return float(m.group(1)) * {"K": 1e3, "M": 1e6, "G": 1e9}[m.group(2)]
    except (AttributeError, ValueError):
        fail("size must look like 25M, 8.5MB or 2G: " + text, 2)


def cmd_size(target_text, src, out, want=None):
    need("ffmpeg")
    target = parse_size(target_text)
    info = probe(src)
    if not streams(info, "video"):
        fail("no video in " + src + "; for sound only, lower the audio bitrate instead", 2)
    out = free_out(out)
    if os.path.getsize(src) <= target:
        print(f"Nothing to do: {src} is already {os.path.getsize(src) / 1e6:.1f} MB "
              "(play makes it an mp4, whatever the size)")
        sys.exit(3)
    dur = duration(info)
    if not dur:
        fail("cannot read the duration of " + src)
    vids, auds = streams(info, "video"), streams(info, "audio")
    auds.sort(key=lambda s: (bool(want) and not is_language(s, want), not s.get("disposition", {}).get("default")))
    # said before the encoding, which can take an hour
    if want and auds and not is_language(auds[0], want):
        fail(f"no audio track in «{want}», there are: " + ", ".join(language(s) or "(no mark)" for s in auds), 2)
    if len(auds) > 1:
        print(f"One of {len(auds)} audio tracks goes in: #{auds[0]['index']} {language(auds[0]) or '(no language)'} "
              "(another: --lang CODE)", flush=True)
    if streams(info, "subtitle"):
        print("The subtitles are left out", flush=True)
    v = vids[0]
    w, h = shown_size(v)
    short = min(w, h)
    fps = 30.0
    try:
        num, den = (v.get("avg_frame_rate") or "30/1").split("/")
        fps = float(num) / float(den) or 30.0
    except (ValueError, ZeroDivisionError):
        pass
    total_kbps = target * 8 / dur / 1000
    audio_kbps = 0 if not auds else (128 if total_kbps > 600 else 64)
    aenc = audio_encoder() if auds else None
    factor = 0.96
    tmp = work_folder(out)
    try:
        for attempt in range(3):
            video_kbps = int(total_kbps * factor - audio_kbps)
            if video_kbps < 50:
                fail(f"{target_text} is too small for {dur:.0f} s of video", 2)
            # below about 0.04 bits per pixel the picture falls apart: step down to a common height
            # (the short side, so that an upright video keeps as many pixels as a lying one)
            side = short
            for step in [x for x in (1080, 720, 540, 480, 360) if x < short]:
                if video_kbps * 1000 / (w * h * (side / short) ** 2 * fps) >= 0.04:
                    break
                side = step
            filters = ["bwdif=mode=send_frame"] if interlaced(v) else []
            if side == short:
                filters.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")  # H.264 4:2:0 needs even sides
            else:
                filters.append(f"scale=-2:{side}" if w >= h else f"scale={side}:-2")
            base = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", plain(src), "-map", f"0:{v['index']}",
                    "-vf", ",".join(filters),
                    "-c:v", "libx264", "-preset", "slow", "-b:v", f"{video_kbps}k", "-pix_fmt", "yuv420p",
                    "-passlogfile", os.path.join(tmp, "pass")]
            run(base + ["-pass", "1", "-an", "-f", "mp4", os.devnull])
            audio = ["-map", f"0:{auds[0]['index']}", "-c:a", aenc, "-b:a", f"{audio_kbps}k"] if auds else []
            if auds and int(auds[0].get("channels") or 2) > 2:
                audio += ["-ac", "2"]  # six channels in this many bits fall apart
            part = os.path.join(tmp, "out" + os.path.splitext(out)[1])
            run(base + ["-pass", "2"] + audio + ["-map_chapters", "0", "-movflags", "+faststart"] + container(out) + [part])
            size = os.path.getsize(part)
            if size <= target:
                report = finish(dict(info, streams=vids[:1] + auds[:1]), part, out)
                print(f"Done: {out} ({report}, target {target / 1e6:.1f} MB, short side {side})")
                if v.get("color_transfer") in HDR_TRANSFERS:
                    print("  HDR source: colours may look flat in H.264")
                if len(auds) > 1:
                    print(f"  kept one of {len(auds)} audio tracks: {language(auds[0]) or 'no language'}")
                lost = len(streams(info, "subtitle"))
                if lost or len(vids) > 1:
                    print(f"  dropped: {lost} subtitle track(s), {len(vids) - 1} extra video track(s)")
                if auds and int(auds[0].get("channels") or 2) > 2:
                    print(f"  sound: {auds[0]['channels']} channels made stereo")
                return
            factor *= target / size * 0.97
        fail(f"could not get under {target_text} in 3 tries")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def problem(source, out):
    """What is wrong with OUT against the streams it was to have, as text; else a tuple with a short status."""
    info = probe(out)
    a, b = duration(source), duration(info)
    if a and abs(a - b) > min(max(0.5, a * 0.005), 2.0):  # never more than 2 s: 0.5 % of a film is half a minute
        return f"{b:.2f} s long, the source is {a:.2f} s"
    for kind in ("video", "audio"):
        want, got = len(streams(source, kind)), len(streams(info, kind))
        if got < (min(want, 1) if kind == "video" else want):
            return f"{got} {kind} track(s), the source has {want}"
    return (f"{b:.1f} s, {os.path.getsize(out) / 1e6:.1f} MB",)


def main(argv):
    for stream in (sys.stdout, sys.stderr):  # a name the console cannot print must not stop the work
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace") if stream.isatty() else stream.reconfigure(encoding="utf-8", errors="replace")
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(__doc__.strip())
        return
    cmd, rest = argv[0], argv[1:]
    if cmd == "info" and rest:
        cmd_info(rest)
    elif cmd == "play":
        keep, crf, files = False, 23, []
        while rest:
            r = rest.pop(0)
            if r == "--keep-hevc":
                keep = True
            elif r == "--crf":
                try:
                    crf = int(rest.pop(0))
                except (IndexError, ValueError):
                    fail("--crf needs a number, 18 (bigger, better) to 28 (smaller)", 2)
            elif r.startswith("--"):
                fail("unknown option " + r + "; run av.py --help", 2)
            else:
                files.append(r)
        if len(files) != 2:
            fail("play needs two names, IN and OUT.mp4; run av.py --help", 2)
        cmd_play(files[0], files[1], keep, crf)
    elif cmd == "size" and "--lang" in rest[:-1]:
        at = rest.index("--lang")
        want = rest[at + 1]
        del rest[at:at + 2]
        if len(rest) != 3:
            fail("size needs TARGET, IN and OUT.mp4; run av.py --help", 2)
        cmd_size(*rest, want)
    elif cmd == "size" and len(rest) == 3:
        cmd_size(*rest)
    elif cmd == "check" and len(rest) == 2:
        report = problem(probe(rest[0]), rest[1])
        if isinstance(report, str):
            fail(rest[1] + ": " + report)
        print("OK: " + report[0])
    else:
        fail("unknown or incomplete command; run av.py --help", 2)


if __name__ == "__main__":
    for name in ("SIGTERM", "SIGHUP"):  # stopped by a time limit or a closed session: the work folder still goes
        # Windows has no SIGHUP; under nohup it is ignored, and the run is to outlive its terminal
        if hasattr(signal, name) and signal.getsignal(getattr(signal, name)) != signal.SIG_IGN:
            signal.signal(getattr(signal, name), lambda *_: sys.exit(143))
    main(sys.argv[1:])
