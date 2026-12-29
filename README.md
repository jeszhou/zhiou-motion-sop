![口播视频动效：五个流程，从字幕到成片。全网同名一页枝鸥](guide/头图.jpg)

**找到我**　全网同名 **一页枝鸥**，点图进主页，用对应的 App 扫码，或者搜号码，都能找到。

<table>
  <tr>
    <td align="center"><a href="https://www.douyin.com/user/MS4wLjABAAAAAaOtw4WhYK79PV6-I0d8oh4qNM5sk2omlrdRT4v4RApSqvhFpsR1-shsA_aHyDAR"><img src="guide/二维码-抖音.png" width="140" alt="抖音二维码"></a><br><sub><a href="https://www.douyin.com/user/MS4wLjABAAAAAaOtw4WhYK79PV6-I0d8oh4qNM5sk2omlrdRT4v4RApSqvhFpsR1-shsA_aHyDAR">抖音号 67790100407</a></sub></td>
    <td align="center"><a href="https://www.xiaohongshu.com/user/profile/69004939000000003702bf0b"><img src="guide/二维码-小红书.png" width="140" alt="小红书二维码"></a><br><sub><a href="https://www.xiaohongshu.com/user/profile/69004939000000003702bf0b">小红书号 27401290504</a></sub></td>
  </tr>
</table>

# 枝鸥动效 · zhiou-motion-sop

**我给口播视频做动效包装的整套流程。** 一份说明书，五个流程：定方向、定画面、做动效、审核、复盘和沉淀。每一步写了做什么、停在哪里等你点头、怎么算做完，还有我踩过的坑。

把 SRT 字幕和口播稿丢给 AI，它会带着你走完这五步，该你点头的地方会停下来。

它不是一键出片的工具。你要参与选风格、对画面和审片。换来的是片子越做越像你，流程越用越懂你。

![流程图动画：五个流程连成一个圈，转出一叠叠作品](guide/动效预览.gif)

这是包里那段[流程图动画](case/流程图动画/流程图动画.mp4)的后半截，源码也在，可以拿去改。

## 五个流程

| | 做什么 | 你在哪里拍板 |
|---|---|---|
| [1 定方向](references/01-定方向.md) | 开工十四问，按段定做法，用底线、风格库、审美库和往期风格包定样子 | 分段和路线，选哪张样图 |
| [2 定画面](references/02-定画面.md) | 出开拍单：每段的记忆点、动作卡哪个字、怎么接下一段。再出静帧 | 开拍单，静帧 |
| [3 做动效](references/03-做动效.md) | 片头一句一句磨，正片先磨 30 秒样板，再分头做、拼起来 | 片头每一句，样板段 |
| [4 审核](references/04-审核.md) | 能量化的机器查，好不好看你来看 | 1080 审片，定稿 |
| [5 复盘和沉淀](references/05-复盘和沉淀.md) | 列返工、找原因、放回去，把满意的存成风格包 | 留什么，删什么 |

[看流程图](guide/流程图.html)（[下载后看](#这几个网页要下载后看)） · [本期视频的逐字稿](guide/逐字稿.md) · [总说明书](SKILL.md)

**最该读的一份：[怎么动才不像 PPT](references/怎么动才不像PPT.md)。** 怎么从一句话想出动作，怎么换场，怎么动得像真的。

遇到具体问题再翻：[创意开头](references/创意开头.md) · [镜头剧本](references/镜头剧本.md) · [配乐卡点](references/配乐卡点.md) · [多段合成](references/多段合成.md) · [对标片](references/对标片.md) · [有无规则对照](references/有无规则对照.md) · [工程经验](references/工程经验.md)

## 有两样要你自己攒

**审美库和风格库是空的，我没有放自己的。** 审美标准是个人的，放了我的，你做出来就会像我。[怎么从零攒起来](library/README.md)写得很细：开工前先存 15 张图，之后每期边做边存。

我的[底线和规则](optional/README.md)可以拿去当建议，不合适就删。

## 随包的小工具

- [看 30 秒示例](examples/三十秒示例/成片.mp4)　六幕，四种摆法。人物和素材都是灰色占位，无声。
- [看它的排片表](examples/三十秒示例/排片表.json)　整条片子就是照这一个文件出的。
- 排片表只负责快速看构图和打底，四种摆法都很朴素。真正的动效照流程 3 做。

## 做你自己的第一条

1. **装好它**　最省事的办法，是把下面这段发给 Claude Code 或 Codex，让 AI 帮你装：

   ```text
   帮我安装这个技能：https://github.com/jeszhou/zhiou-motion-sop
   把整个仓库下载到一个新文件夹，不要改里面的文件，然后在那个文件夹里运行 node setup/install.mjs。
   再帮我看看 Node.js 18、FFmpeg、Chrome、Python 3.9 有没有装好，缺哪个先告诉我，我同意了再装。
   ```

   装完重启 Claude Code 或 Codex。想自己动手装，看[下一节](#自己动手装)。
2. **放好素材**　新建一个文件夹，放哪都行，开工时 AI 会替你归位。**最少放 SRT 字幕和口播稿。** 有口播视频、录屏截图、背景音乐，也一起放进去。
3. **发给 AI**

> 用 zhiou-motion 帮我做这期视频的动效包装。素材在【文件夹路径】，里面有 SRT 和口播稿。先读说明书，从定方向开始，一次问我一件事。没有我点头，不要进入下一步。缺的素材标占位，不要自己编。

想说得更细，填一份[起手式](templates/起手式.md)一起发过去。

只想快速出一条朴素的，照[排片表怎么写](guide/排片表.md)填一张表，在本文件夹的终端运行：

```sh
node engine/film.mjs 你的排片表.json --stills 静帧
node engine/film.mjs 你的排片表.json --out 成片.mp4
```

想先确认电脑能跑，拿示例试一次：

```sh
node engine/film.mjs examples/三十秒示例/排片表.json --out 试跑.mp4
python3 -B scripts/preflight.py 试跑.mp4 --srt examples/三十秒示例/字幕.srt --expect 1920x1080 --silent
```

## 自己动手装

1. **下载**　在这个页面往上翻，点文件列表右上角绿色的 **Code** 按钮，再点 **Download ZIP**，或者[点这里直接下载](https://github.com/jeszhou/zhiou-motion-sop/archive/refs/heads/main.zip)。下载完双击解压，会得到 `zhiou-motion-sop-main` 文件夹，把它放到你找得到的地方。
2. **装好它**　在 Mac 上打开解压出来的文件夹，双击「一键安装.command」，再重启 Claude Code 或 Codex。如果系统拦住不让打开，就在这个文件夹里打开终端，运行 `node setup/install.mjs`，效果一样。需要 Node.js 18 以上、FFmpeg、Chrome，检查脚本还要 Python 3.9 以上。安装器不会替你下载这些。其他情况看[安装说明](setup/安装说明.md)。

## 做出来的东西放在哪

第一次开工，AI 会问你能不能建一个总文件夹。以后每条片子都收在里面，不会散。

| 文件夹 | 放什么 |
|---|---|
| `01-素材库` | 你攒的审美、风格和返工记录，每期都会用到 |
| `02-视频项目` | 正在做的片子，一条一个文件夹 |
| `03-导出成品` | 定稿的视频 |
| `04-历史归档` | 发布以后，整个项目挪到这里 |

默认建在你的用户文件夹，叫「我的动效」。已经有自己的分法，告诉 AI 用你的。**别把片子放进技能的安装文件夹**，更新技能时那里会被换掉。

## 这几个网页要下载后看

在 GitHub 上点开它们，只会看到代码。先[下载、解压](#自己动手装)，再到文件夹里双击，用浏览器打开。

| 网页 | 在文件夹的哪里 | 看什么 |
|---|---|---|
| 流程图 | `guide/流程图.html` | 五个流程一张图 |
| 案例 | `case/案例.html` | 一段动画从想法到成片，带视频 |
| 流程图动画 | `case/流程图动画/流程图动画.html` | 会动的源码，空格暂停，能拖动 |
| 角窗示例 | `examples/试跑.html` | 拖动看口播缩到角上 |
| 换题练习 | `exercise/换题.html` | 换成自己的题目和图片，导出 6 秒视频 |

其他说明文字在 GitHub 上直接就能看。

## 里面还有什么

| 想做什么 | 打开 |
|---|---|
| 拿空白表格 | [起手式](templates/起手式.md) · [开拍单](templates/开拍单.md) · [镜头剧本](templates/镜头剧本.md) · [复盘](templates/复盘.md) · [期档案卡](templates/期档案卡.md) |
| 看一段真实的制作过程 | [案例，附视频和动画源码](case/案例.html) · [本期视频的逐字稿](guide/逐字稿.md) |
| 拆开看一个动作怎么写 | [拖动看口播缩到角上](examples/试跑.html) · [换题练习](exercise/换题.html) · [工具说明](guide/工具说明.md) |
| 攒自己的审美和风格 | [怎么攒](library/README.md) · [审美库](library/gallery/README.md) · [风格库](library/styles/README.md) · [风格卡](templates/风格卡.md) |
| 参考我的偏好 | [可选规则](optional/README.md)，不合适就删 |

我能给的是逻辑、流程和踩过的坑。风格库、审美库和你自己的规则，要靠你一期一期攒。

## 测过和没测过

- **测过**　一台 Mac 上从终端安装、出 30 秒示例。用合成的口播、录屏和图片换进去，声音和画面对得上，颜色正常。流程图动画能单独渲出来。让 AI 只拿一段编的字幕和口播稿，从头做出过一条 28 秒的无声片。没看过说明书的新对话，会先问再建文件夹，被催「直接做」也会停在开拍单。
- **没测过**　真人口播加真录屏照整套流程做一条，Finder 双击安装、Windows、真人新手从头做一条。

## 可以怎么用

**免费用，可以改，可以商用，必须署名。** 文字按 CC BY 4.0，代码按 MIT。[怎么署名](LICENSE.md)

版本 20261228-r4 · [参考与改动](CREDITS.md)
