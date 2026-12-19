# Changelog

## 1.1.0

### Windows x64 · 安装与启动

- **新装**　在 [v1.1.0 发布页](https://github.com/suzuran0y/Cute-Partner/releases/tag/v1.1.0) 的 **Assets** 下载 `Cute-Partner-1.1.0-win-x64.zip` 和 `release.json`。使用 [3.2.1. 下载 Windows 版](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec321) 中的命令核对 SHA-256。完整解压到可写的新文件夹，双击 **Start-Cute-Partner.cmd**。请勿将 GitHub 自动生成的 Source code 当作桌宠程序。
- **首次使用**　启动时只显示角色。右键选择“记小本本”打开设置，选择“睡觉去吧”退出。显示与点击互动无需另装 Node.js、pnpm 或 Harness。
- **开启对话**　安装 [DeepSeek Harness Windows 桌面版](https://www.deepseek.com/download/)，在“设置 → 模型”保存 DeepSeek 官方 API 密钥并测试。完全退出桌宠再启动，右键选择“打字交流”，通过“读读刚才”发送文字。详见 [3.2.4. 配置 Harness](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec324)。
- **可选插件**　只有通过 Harness 管理安装和启动时才需要。插件要求 `0.2.1-rc.2`，需添加项目市场索引，详见 [3.2.2. 通过 Harness 插件市场安装](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec322)。
- **从 1.0.1 迁移**　安装前导出 `.cpbackup` 并保留旧目录。歌曲和可选组件需单独迁移。详见 [3.2.3. 版本更新](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#upgrade)。

### 主要变化

- 采用 B-r01，支持视线跟随、表情与头发联动、耳鳍和尾巴互动。笑眼保留部分虹膜可见区域，语音口型随音量变化。保留原有缩放和位置设置。
- 新增曲库、分段练唱、整首演唱、哼唱与音乐律动。右键选择“唱歌”并启用。音频处理工具和模型按需安装，详见 [3.5. 歌唱组件](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec35) 和 [4.3.6. 歌单与练唱](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#perform)。

### Windows x64 · Installation and startup

- **New installation**　Download `Cute-Partner-1.1.0-win-x64.zip` and `release.json` from **Assets** on the [v1.1.0 release page](https://github.com/suzuran0y/Cute-Partner/releases/tag/v1.1.0). The automatic Source code archives require a development environment. Verify the SHA-256 using [3.2.1. Download for Windows](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec321). Extract the complete ZIP into a new writable folder and double-click **Start-Cute-Partner.cmd**.
- **First launch**　Only the character appears. Right-click and select 记小本本 for settings or 睡觉去吧 to quit. Local interaction requires no separate Node.js, pnpm, or Harness installation.
- **Chat**　Install [DeepSeek Harness for Windows](https://www.deepseek.com/en/download/). Save and test an official DeepSeek API key in Settings → Models. Fully restart the character and use 打字交流 and 读读刚才 to send a text message. See [3.2.4. Configure Harness](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec324).
- **Optional plugin**　To manage the installation from Harness `0.2.1-rc.2`, add the project index using [3.2.2. Install from the Harness Plugin Market](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec322).
- **Updating from 1.0.1**　Export a `.cpbackup` before installation and retain the previous folder. Migrate music and optional components separately. See [3.2.3. Version Updates](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#upgrade).

### Highlights

- B-r01 adds pointer tracking, coordinated expressions and hair movement, and independent fin and tail reactions. Smiles keep part of the iris visible, and lip sync follows vocal amplitude. Scale and position settings carry over.
- The singing library supports excerpt practice, full-length performances, humming, and synchronized movement. Right-click and enable 唱歌. Audio tools and models are optional. See [3.5. Singing components](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec35) and [4.3.6. Library and practice](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#perform).

## 1.0.1

- Added 哦鲸鲸 as a custom Codex desktop pet, with a preview and installation files.
- Added Chinese and English setup guides with a language switcher and a prompt for agent-assisted installation.
- Made English the default repository README. The Chinese README is available as [README_CN.md](README_CN.md).
