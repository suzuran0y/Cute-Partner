# 可爱的助手 · Cute-Partner

这个插件让 Harness 检查、安装和启动 Windows x64 桌宠。已经下载 ZIP 并且只需要让角色对话时，可直接按 [3.2.4. 配置 Harness](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec324) 操作，跳过插件安装。

## 从 Harness 启动

1. 本版插件要求 Harness `0.2.1-rc.2`。在“插件 → 实验性插件 → 更多”启用“自定义插件市场”，再到“发现 → 添加索引源”填入下面的索引地址。详见 [3.2.2. 通过 Harness 插件市场安装](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec322)。
2. 核对索引来源、项目和版本，安装并启用 `dsh-cute-partner`。已有解压版时，将 Windows 用户环境变量 `CUTE_PARTNER_HOME` 设为含 `product.json` 的桌宠根目录并重启 Harness。升级前需备份，参见 [3.2.3. 版本更新](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#upgrade)。
3. 在已配置模型的 Harness 会话中发送以下请求。

> 请检查 Cute-Partner 的安装状态。若已安装，请启动桌宠。若尚未安装，请先显示下载大小和目录，待我确认后安装并启动。

基础包安装到 `%LOCALAPPDATA%\CutePartner` 下的版本目录。桌宠使用独立会话。右键“睡觉去吧”退出。卸载插件保留程序与资料。可选组件参见 [3.4. 语音组件安装](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec34) 和 [3.5. 歌唱组件](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README_CN.md#sec35)。

## 索引地址 / Index URL

```text
https://raw.githubusercontent.com/suzuran0y/Cute-Partner/v1.1.0/integrations/harness/market-index.json
```

| 工具 / Tool | 功能 | Function |
| --- | --- | --- |
| `cute_partner_status` | 检查已有安装或显示安装计划 | Check the installation or display a plan |
| `cute_partner_install` | 经确认后下载、校验并安装基础包 | Download, verify, and install the base application after approval |
| `cute_partner_start` | 请求启动独立桌宠 | Request a separate desktop session |

## Launch from Harness

The plugin manages installation and startup on Windows x64. To chat from an extracted ZIP, skip the plugin and follow [3.2.4. Configure Harness](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec324).

1. This plugin requires Harness `0.2.1-rc.2`. Enable Custom plugin markets under Plugins → Experimental plugins → More. In Discover, add the index URL above. See [3.2.2. Install from the Harness Plugin Market](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec322).
2. Verify the source and install and enable `dsh-cute-partner`. For an existing ZIP installation, set the Windows user environment variable `CUTE_PARTNER_HOME` to the application root containing `product.json` and restart Harness. Back up older installations first using [3.2.3. Version Updates](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#upgrade).
3. Ask Harness to check for Cute-Partner and launch it. If missing, request a download size and destination before approving installation.

The base application uses a versioned directory under `%LOCALAPPDATA%\CutePartner` and an independent session. Right-click the character and select 睡觉去吧 to quit. Removing the plugin preserves the desktop application and data. See [3.4. Optional Voice Components](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec34) and [3.5. Singing components](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/README.md#sec35).
