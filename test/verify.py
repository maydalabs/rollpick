"""Rollpick media checks. Run python3 -B test/verify.py with ffmpeg and ffprobe on PATH."""
import csv
import hashlib
import itertools
import json
import math
import re
import subprocess
from pathlib import Path

docs = Path(__file__).resolve().parent.parent / "docs"
media = docs / "media"
ads = "ABC"
clips, music, captions = {}, {}, {}
for ad in ads:
    src = media / f"{ad}.mp4"
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-of", "json", "-show_streams", "-show_format", src]))
    streams = info["streams"]
    assert len(streams) == 2 and float(info["format"]["duration"]) == 10
    video, audio = streams
    assert all(float(s["duration"]) == 10 for s in streams)
    assert [video[k] for k in ("codec_name", "width", "height", "avg_frame_rate",
                               "pix_fmt", "nb_frames")] == ["h264",1080,1920,"30/1","yuv420p","300"]
    assert (audio["codec_name"], audio["sample_rate"], audio["channels"]) == ("aac","48000",2)
    ff = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-threads", "2", "-i", src]
    pcm = subprocess.check_output(ff + ["-vn", "-f", "f32le", "-"])
    assert len(pcm) >= 48000 * 2 * 4 * 10 and any(pcm)
    music[ad] = hashlib.sha256(pcm).hexdigest()
    rgb = subprocess.check_output(ff + ["-an", "-vf", r"select=not(mod(n\,10)),scale=72:128:flags=area",
                                        "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"])
    size = 72*128*3
    assert len(rgb) == 30*size
    clips[ad] = [rgb[i:i+size] for i in range(0, len(rgb), size)]
    header, *cues = (media / f"{ad}.vtt").read_text().strip().split("\n\n")
    assert header == "WEBVTT" and len(cues) == 6
    end = 0
    for cue in cues:
        timing, body = cue.split("\n",1)
        match = re.fullmatch(r"00:00:(\d\d\.\d{3}) --> 00:00:(\d\d\.\d{3})", timing)
        start, stop = map(float, match.groups())
        assert body.strip() and end <= start <= end + .05 and start < stop <= 10
        end = stop
    assert end == 10 and cues[0].startswith("00:00:00.000") and cues[1].startswith("00:00:03.000")
    captions[ad] = cues
assert len(set(music.values())) == 1
print("3 x 10s, H.264 1080x1920 30fps, AAC stereo 48 kHz. Identical decoded PCM", music["A"][:12])
for a,b in itertools.combinations(ads,2):
    assert captions[a][0] != captions[b][0] and captions[a][1:] == captions[b][1:]
    errors = [sum(abs(p-q) for p,q in zip(x,y))/size for x,y in zip(clips[a], clips[b])]
    print(f"{a}/{b} mean absolute RGB difference out of 255 at 3 samples/s",
          f"opening min {min(errors[:9]):.3f}, shared ending max {max(errors[9:]):.3f}")
    assert min(errors[:9]) > 10 and max(errors[9:]) < 2
print("6 WebVTT cues per edit. Distinct opening and common captions from 3.000s.")

with (docs / "rollpick-simulated.csv").open(newline="") as f:
    rows = list(csv.DictReader(f))
assert [r["creative_id"] for r in rows] == list(ads)
for row in rows:
    assert row["data_type"] == "simulated"
    spend,imp,views,clicks,installs,saves,d7 = (int(row[k]) for k in (
        "spend_usd","impressions","views_3s","clicks","installs","keepers_24h","returns_d7"))
    assert spend == 1200 and 100000 == imp >= views >= clicks >= installs >= saves >= d7 > 0
    expected = dict(hook_rate=views/imp, ctr=clicks/imp, cvr=installs/clicks,
                    cpi_usd=spend/installs, activation_rate=saves/installs,
                    cpa_usd=spend/saves, d7_per_install=d7/installs, cpr_usd=spend/d7)
    assert all(math.isclose(float(row[k]), v) for k,v in expected.items())
print("3 simulated cohorts. All 24 derived rates and costs reconciled.")
