"""粗查构图长时间不变、相邻画面突变。"""
import argparse
from media import distance, frames

def measure(path, hold):
    fps = 12
    anchor = previous = None
    start = count = 0
    for i, frame in enumerate(frames(path,32,18,fps)):
        if previous is None:
            anchor = frame
        else:
            diff = distance(frame,previous)
            if diff > 32:
                print(f"突变候选 {i/fps:.2f}s，灰度差 {diff:.1f}")
            if distance(anchor,frame)>6:
                if (i-start)/fps >= hold:
                    print(f"构图保持 {start/fps:.2f}–{i/fps:.2f}s")
                start, anchor = i, frame
        previous = frame
        count = i+1
    if (count-start)/fps >= hold:
        print(f"构图保持 {start/fps:.2f}–{count/fps:.2f}s")
    print(f"共采 {count} 帧。请回看长停留和突变位置。")

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("video")
    p.add_argument("--hold",type=float,default=2)
    args = p.parse_args()
    measure(args.video,args.hold)
