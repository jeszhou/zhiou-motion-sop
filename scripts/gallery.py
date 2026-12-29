"""在指定目录新增审美截图和评语，保留历史记录。"""
import argparse
import html
import subprocess
from pathlib import Path
from media import source, probe

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("video")
p.add_argument("second",type=float)
p.add_argument("--library",required=True)
p.add_argument("--tag",choices=["keep","change"],required=True)
p.add_argument("--note",required=True)
a = p.parse_args()
if not 0<=a.second<probe(a.video)[1]:
    raise SystemExit("时间超出范围")
folder=Path(a.library)
folder.mkdir(exist_ok=True,parents=True)
index=folder/"index.html"
start = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>审美记录</title><main>'
end = '</main></html>\n'
page=start+end
if index.is_symlink():
    raise SystemExit("索引不能是链接")
if index.exists():
    page=index.read_text(encoding="utf8")
    if not page.startswith(start) or not page.endswith(end):
        raise SystemExit("请另选独立图库目录")
n=1
while (folder/f"frame-{n:04d}.png").exists():
    n+=1
shot=folder/f"frame-{n:04d}.png"
label="值得保留" if a.tag=="keep" else "需要修改"
result=subprocess.run(["ffmpeg","-v","error","-nostdin","-n",*source(a.video),"-ss",str(a.second),
                      "-frames:v","1","-vf","scale=640:-2","-map_metadata","-1",
                      "-f","image2pipe","-vcodec","png","pipe:1"],capture_output=True)
if result.returncode or not result.stdout.startswith(b"\x89PNG"):
    raise SystemExit("无法提取这一帧，请检查时间和格式")
with shot.open("xb") as f:
    f.write(result.stdout)
caption=f"{label} · {a.second:.3f}s · {html.escape(a.note)}"
entry=f'<figure><img style="max-width:100%" src="{shot.name}" alt="抽帧"><figcaption>{caption}</figcaption></figure>'
index.write_text(page[:-len(end)]+entry+end,encoding="utf8")
print(index)
