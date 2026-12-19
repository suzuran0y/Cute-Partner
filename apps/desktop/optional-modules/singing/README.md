# 唱歌模块 · 1.1.0

[配置与排障](../../../../README_CN.md#sec35) · [练唱流程](../../../../README_CN.md#perform) · [English setup](../../../../README.md#sec35)

Windows 基础包提供播放、练唱和换声所需的代码。准备好有权使用的本地文件，先试点播原曲，再用几秒选段检查角色音色，最后生成并保存整首。原曲不会驱动演唱口型。人声分离仅在需要保留伴奏时使用。请单独保存本地歌曲与训练稿。

模块默认关闭，在「小本本 → 唱歌」打开标题右侧的开关即可启用。当前共享已有的兼容 CosyVoice3 环境和角色音色，另需 FFmpeg 可执行程序在 PATH 中，也可通过 `CUTE_PARTNER_FFMPEG` 指定。此版本没有发布独立模型安装包。

Windows 可运行本目录的 `install-separation.ps1` 准备本机人声分离。脚本使用现有 CosyVoice3 的 Python，单独安装固定版本的 Demucs 依赖，并校验官方下载权重的 SHA-256。`components/singing-separation/` 位于本机运行目录。训练页会显示分离是否可用。

## 文件分类

| 位置 | 职责 |
| --- | --- |
| `module.json` | 模块身份、能力和依赖声明 |
| `conversion/worker.py` | 本机音频换声、分段衔接、转调、角色闭口哼唱 |
| `conversion/separate.py` | 人声分离、立体声伴奏和时间标记 |
| `../../lib/singing/coach.cjs` | 通过 DeepSeek Harness 选择试唱参数，校验模型结果 |
| `../../lib/singing/library.cjs` | 歌曲、原版、已保存演唱版本 |
| `../../lib/singing/download.cjs` | 网易云搜索、公开音频下载、地址检查 |
| `../../lib/singing/idle-events.cjs` | 可扩展的空闲事件抽样与条件 |
| `../../lib/singing/service.cjs` | 练习任务、试听稿、播放与宿主仲裁 |
| `../../lib/singing/process.cjs` | 子进程、取消、超时和进度 |
| `../../ui/singing/` | 设置、逐曲训练页面及表演邀请 |
| `../../../../tools/singing/` | 第一版模块与原生测试 |

旧 `worker.py`、`twinkle.json`、宿主原 `lib/singing-service.cjs` 与旧 UI 文件保留，避免覆盖历史实验和旧测试；新页面不再走旧曲谱生成路径。

## 本机资料

资料位于宿主运行目录的 `singing/`，隔离测试使用自己的运行目录。

```text
singing/
  module-settings.json       # 模块与空闲事件设置
  role-presets.json          # 按角色音色保存的可复用参数
  library-v1.json            # 曲库、原曲来源、已保存版本元数据
  songs/<song-id>/
    original-source.audio   # 原始导入或下载字节，格式由内容识别
    original.wav            # 24kHz 未换声的播放/转换输入
    separation.json         # 当前音轨缓存与歌曲／人声区间
    stems-<id>/              # 原版、人声、伴奏及分析文件
    drafts/                 # 转换配置、分段临时输入与试听稿
    versions/<version>.wav  # 保存后的演唱或哼唱；不覆盖原版
  staging/                  # 下载/导入中间产物与失败证据
  singing-worker.log        # 最近一次处理错误
```

「训练」指逐曲音频转换与调参，不是更新模型权重。预览片段不能作为整首正式版本保存；新版本按时间加入记录，旧版本和原曲保留。未保存试听稿目前只在当前会话列出，文件留在本机。个人音频和模型不进入源码发行。

参见 [功能说明](../../../../README_CN.md#perform)。
