"""按相邻帧灰度差找运动空档，选填 --curve 输出可画图的 CSV。"""
import argparse
from media import distance, frames

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("video")
p.add_argument("--min",type=float,default=.5,help="最短停留秒数")
p.add_argument("--curve",help="新的 CSV 文件")
a = p.parse_args()
if a.min <= 0:
    p.error("停留时间应大于零")
fps = 24
values = []
last = None
for i, frame in enumerate(frames(a.video,96,54,fps)):
    values.append(distance(last,frame) if i else 0)
    last = frame
start = None
for i, value in enumerate(values+[float("inf")]):
    if value < .5:
        if start is None:
            start = i
    elif start is not None:
        if (i-start)/fps >= a.min:
            print(f"低运动 {start/fps:.3f}–{i/fps:.3f}s")
        start = None
if a.curve:
    with open(a.curve,"x",encoding="utf8") as out:
        out.write("seconds,mean_delta\n")
        for i, value in enumerate(values):
            out.write(f"{i/fps:.4f},{value:.4f}\n")
print(f"{len(values)} 个采样点。请区分读字停顿与意外空档。")
