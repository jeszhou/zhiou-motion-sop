"""成片体检。失败返回 1，提示需要人工确认。"""
import argparse
import re
import subprocess
from media import probe, source
from srt_brief import captions

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("video")
p.add_argument("--srt")
p.add_argument("--expect", help="预期分辨率，如 960x540")
p.add_argument("--silent", action="store_true", help="有意无声的演示片")
a = p.parse_args()
v, duration, audio = probe(a.video)
size = f"{v['width']}x{v['height']}"
errors = []
print(size, f"{duration:.3f}s", v.get("codec_name"), v.get("pix_fmt"), v.get("avg_frame_rate"))
if a.expect and a.expect!=size:
    errors.append("尺寸不符")
if a.srt:
    end = max(e for _,e,_ in captions(a.srt))
    print(f"字幕末尾与视频相差 {end-duration:+.3f}s")
    if end>duration+.05:
        errors.append("字幕超出视频")
if not audio and not a.silent:
    errors.append("没有音轨")
if audio and a.silent:
    errors.append("意外带入音轨")
tags = [v.get(k,"未知") for k in ("color_space","color_primaries","color_transfer","color_range")]
print("矩阵、原色、传递、范围",*tags)
if tags!=["bt709","bt709","bt709","tv"]:
    print("提示：请按原素材复核色彩标记")
cmd = ["ffmpeg","-v","info","-nostdin","-xerror",*source(a.video),
       "-map","0:V:0","-vf","blackdetect=d=0.15:pix_th=0.06"]
if audio:
    cmd += ["-map","0:a:0","-af","volumedetect"]
run = subprocess.run(cmd+["-f","null","-"],capture_output=True,text=True)
if run.returncode:
    raise SystemExit("解码或体检失败，请检查文件和 FFmpeg 滤镜")
for t in re.findall(r"black_start:[^\r\n]*",run.stderr):
    errors.append("黑场 "+t)
if audio:
    levels = dict(re.findall(r"(mean_volume|max_volume): (-?[\d.]+|-inf) dB",run.stderr))
    if "max_volume" not in levels:
        errors.append("未测得音量")
    else:
        print("平均 / 峰值 dBFS",levels.get("mean_volume"),levels["max_volume"])
        peak = float(levels["max_volume"])
        if peak < -80:
            errors.append("音轨近乎无声")
        elif peak >= 0:
            print("提示：峰值触顶，需听有无爆音")
else:
    print("无音轨")
for e in errors:
    print("未通过",e)
if errors:
    raise SystemExit(1)
print("通过基础检查。仍需核对隐私、偏色、声音与语义。")
