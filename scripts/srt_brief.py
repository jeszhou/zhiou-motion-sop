"""计算字幕时间跨度、间隙和镜头数估计。"""
import argparse
import math
import re
from pathlib import Path

STAMP = r"(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})"

def seconds(parts):
    h, m, s, ms = map(int, parts)
    return 3600*h + 60*m + s + ms/1000

def captions(path):
    text = Path(path).read_text(encoding="utf-8-sig").strip()
    cues = []
    for n, block in enumerate(re.split(r"\n[ \t]*\n", text), 1):
        lines = block.splitlines()
        if lines and lines[0].strip().isdigit():
            lines.pop(0)
        match = re.fullmatch(STAMP + r"\s*-->\s*" + STAMP, lines[0].strip()) if lines else None
        if not match or not "".join(lines[1:]).strip():
            raise SystemExit(f"第 {n} 条缺少时间或正文")
        a, b = seconds(match.groups()[:4]), seconds(match.groups()[4:])
        if a >= b or (cues and a < cues[-1][0]):
            raise SystemExit(f"第 {n} 条起止或顺序不对")
        cues.append((a, b, " ".join(lines[1:])))
    return cues

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("srt")
    p.add_argument("--seconds", type=float, default=4, help="每镜预估秒数")
    a = p.parse_args()
    if not a.seconds > 0:
        p.error("每镜时长应大于零")
    rows = captions(a.srt)
    end = 0
    for start, stop, line in rows:
        if start < end:
            print("注意有重叠")
        elif start > end:
            print(f"空隙 {end:.3f}–{start:.3f}s")
        print(f"{start:.3f}–{stop:.3f}s  {line}")
        end = max(end, stop)
    print(f"{len(rows)} 条，末条结束 {end:.3f}s，约 {math.ceil(end/a.seconds)} 镜。仍需按语义分段。")
