"""仅接受本地 MP4 / MOV 文件。"""
import json
import subprocess
from pathlib import Path

def source(path):
    f = Path(path).resolve()
    if not f.is_file() or f.suffix.lower() not in {".mp4", ".mov"}:
        raise SystemExit("请用本地 MP4 或 MOV")
    return ["-protocol_whitelist","file,pipe","-f","mov","-i",str(f)]

def probe(path):
    result = subprocess.run(["ffprobe","-v","error","-show_streams","-show_format",
                             "-of","json",*source(path)], capture_output=True, text=True)
    if result.returncode:
        raise SystemExit("无法读取文件，请检查 ffprobe 和视频格式")
    data = json.loads(result.stdout)
    video = next((s for s in data["streams"] if s["codec_type"]=="video"
                  and not s.get("disposition",{}).get("attached_pic")),None)
    if not video:
        raise SystemExit("没有视频轨")
    duration = float(video.get("duration") or data["format"].get("duration",0))
    if duration <= 0:
        raise SystemExit("无法测得时长")
    audio = any(s["codec_type"]=="audio" for s in data["streams"])
    return video,duration,audio

def frames(path, w, h, fps):
    cmd = ["ffmpeg","-v","error","-nostdin","-xerror",*source(path),"-an",
           "-vf",f"fps={fps},scale={w}:{h}:flags=area,format=gray","-f","rawvideo","pipe:1"]
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as process:
        count=0
        while True:
            data = process.stdout.read(w*h)
            if not data:
                break
            if len(data)!=w*h:
                raise SystemExit("遇到不完整的视频帧")
            count+=1
            yield data
        if process.wait() or not count:
            raise SystemExit("没有可用的解码帧")

def distance(one,two):
    return sum(abs(a-b) for a,b in zip(one,two))/len(one)
