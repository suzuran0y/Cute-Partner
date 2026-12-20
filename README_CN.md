<a id="top"></a>

<div align="center">
  <img src="apps/desktop/assets/character-icon.png" width="256" alt="哦鲸鲸">
  <h1>Cute-Partner</h1>
  <p><strong>忙时搭把手，闲时唱首歌。</strong></p>

[![Version](https://img.shields.io/badge/version-1.1.0-black)](CHANGELOG.md)
[![Live2D](https://img.shields.io/badge/Live2D-Cubism-FF6699)](#sec54)
[![SQLite](https://img.shields.io/badge/memory-SQLite-003B57)](#sec22)
[![Harness](https://img.shields.io/badge/DeepSeek-%20Harness-536DFE)](#sec12)
[![Codex](https://img.shields.io/badge/OpenAI-Codex-27272A)](docs/codex-pet.md)

[🇨🇳 中文](README_CN.md) | [🇺🇸 English](README.md)<br>
🚀 最新更新（活着）：[v1.1.0 — 2026-12-19](https://github.com/suzuran0y/Cute-Partner/issues/1)

</div>

---

**一位住在 Windows 桌面的 Live2D 伙伴。** 和哦鲸鲸聊聊天，记下重要的小事，或把手头的资料交给她整理。休息时，挑一首歌让她唱给你听。

<table align="center">
  <tr>
    <td align="center" width="50%"><img src="docs/media/b-r01-pointer.gif" alt="鼠标环绕哦鲸鲸，她跟着转动视线和头部，间或眨眼、摆尾" width="252"></td>
    <td align="center" width="50%"><img src="docs/media/character-codex-pet.gif" alt="Codex 桌宠跳跃动画" width="252"></td>
  </tr>
  <tr>
    <td align="center"><em>图 1 – Live2D 形态</em></td>
    <td align="center"><em>图 2 – Codex 桌宠形态</em></td>
  </tr>
</table>

---

## 目录

- [1. 项目概览](#sec1)
  - [1.1. 项目定位](#sec11)
  - [1.2. 系统组成](#sec12)
  - [1.3. 使用场景](#sec13)
- [2. 功能实现](#sec2)
  - [2.1. 形象设计](#sec21)
  - [2.2. 设定与记忆](#sec22)
  - [2.3. 处理事务](#sec23)
  - [2.4. 结构化对接](#sec24)
  - [2.5. 资料管理](#sec25)
  - [2.6. 伙食费](#sec26)
  - [2.7. 语音](#sec27)
  - [2.8. 歌唱](#sec28)
- [3. 项目部署](#sec3)
  - [3.1. 项目结构](#sec31)
  - [3.2. 前置工作](#sec32)
  - [3.3. 基础安装](#sec33)
  - [3.4. 语音组件安装](#sec34)
  - [3.5. 歌唱组件](#sec35)
- [4. 运行与使用](#sec4)
  - [4.1. 首次交流](#sec41)
  - [4.2. 角色界面](#sec42)
  - [4.3. 小本本指南](#sec43)
  - [4.4. 阅读与回答](#sec44)
  - [4.5. 导出、载入与重置](#sec45)
- [5. 开发与扩展](#sec5)
  - [5.1. 宿主与界面接口](#sec51)
  - [5.2. 模型、工具与问题接口](#sec52)
  - [5.3. 设定、记忆与资料接口](#sec53)
  - [5.4. 角色显示与动作接口](#sec54)
  - [5.5. 语音识别与合成接口](#sec55)
  - [5.6. 配置与 Harness 集成接口](#sec56)
- [6. 项目信息](#sec6)
  - [6.1. 系统版本](#sec61)
  - [6.2. 测试环境](#sec62)
  - [6.3. 后续规划](#sec63)
  - [6.4. 使用与授权说明](#sec64)

---

<a id="sec1"></a>

## 1. 项目概览 [⌃](#top)

Cute-Partner 将 Live2D 角色、语音和持续记忆集成到 Windows 桌面，支持日常对话与任务协作。

角色窗口显示简短回复、进度与待确认事项。阅读窗口保留完整对话和执行结果。用户可在“小本本”中管理角色设定、个人资料和操作权限。

---

<a id="sec11"></a>

### 1.1. 项目定位 [⌃](#top)

桌面端负责显示角色、接收输入并呈现结果。模型服务负责理解请求、生成回复，并根据用户授予的权限调用工具。

```text
Cute-Partner · 可爱的助手
      │
      ├── 角色端：与你交流，呈现进展与结果
      │     ├── 桌面陪伴：Live2D 形象、自然动态、视线与动作反馈
      │     ├── 信息交流：文字输入、白云消息、完整阅读与可选声音
      │     ├── 共同决定：展示问题、选项、修改差异和权限审批
      │     └── 资料查看：设定、记忆、事务、修订与用量入口
      │
      └── 模型端：理解需求，组织回复与任务
            ├── 日常交流：结合设定与本轮相关记忆生成回复
            ├── 信息整理：提出设定修改、整理偏好与事务记录
            ├── 工作协作：规划步骤、提出问题，并调用已接入工具
            └── 结果反馈：将回复、问题与工具进展交回角色界面
```

两端由桌面应用连接：资料保存、权限校验、工具执行协调和停止控制由程序负责。模型提出的修改与任务结果，会按相应规则经过确认、保存或核验，再反馈到界面。

---

<a id="sec12"></a>

### 1.2. 系统组成 [⌃](#top)

项目由**角色交互层、桌面应用层、后台运行层**组成。它们分别负责交流入口、本机服务协调，以及模型会话与工具运行。

```text
┌──────────────────────────────────────────────────────────┐
│                       角色交互层                          
│                                                                           
│      文字或语音输入 → 阅读回复 → 回答问题 / 审批 / 停止         
└──────────────────────────┬───────────────────────────────┘
                           │ 受控 preload IPC
                           ▼
┌──────────────────────────────────────────────────────────┐
│                      桌面应用层
│                Cute-Partner（Electron）
│                                                          
│  会话管理 ── 问题与工具状态 ── 操作权限                   
│      ├── 设定 / SQLite 记忆 / 事务                  
│      ├── 本地识别 / 自然语音（可选项）                 
│      └── 角色事件 → Live2D 参数驱动         
└──────────────────────────┬───────────────────────────────┘
                           │ 独立后台会话
                           ▼
┌──────────────────────────────────────────────────────────┐
│                      后台运行层
│              DeepSeek Harness 与模型服务                   
│
│      模型回复  ·  工具调用  ·  结构化问题  ·  用量报告          
└──────────────────────────────────────────────────────────┘
```

系统的功能采用模块化设计，角色显示、记忆、事务与资料管理等基础功能由基础程序提供，而本地语音识别和自然语音模块资源则由用户需求决定是否进行装载。

当前版本通过 DeepSeek Harness 管理模型会话与工具调用。角色显示和本地互动无需登录。对话及任务功能需要完成 [3.2.4. 配置 Harness](#sec324)。

开发者可以沿现有源码中的模块边界扩展角色、语音、工具或模型适配，调用接口与源码入口见[5. 开发与扩展](#sec5)。

---

<a id="sec13"></a>

### 1.3. 使用场景 [⌃](#top)

桌面角色提供日常交流和任务协作两类交互。

<table>
<tr>
<th width="50%">日常陪伴</th>
<th width="50%">工作助手</th>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/media/scenario-companionship.png" alt="场景插画：哦鲸鲸喝茶读书" width="300"><br><em>图 3 – 日常陪伴场景</em></td>
<td align="center" valign="top"><img src="docs/media/scenario-work-assistant.png" alt="场景插画：哦鲸鲸在电脑前协助工作" width="300"><br><em>图 4 – 工作协作场景</em></td>
</tr>
<tr>
<td valign="top">
<p><strong>对话与个性化</strong></p>
<p>角色根据已保存的设定和相关记忆生成回复。白云显示摘要，“和她聊聊”窗口提供完整内容。</p>
<p>默认支持文字输入，启用语音组件后可通过麦克风输入并播放语音回复。</p>
</td>
<td valign="top">
<p><strong>任务执行与审批</strong></p>
<p>在授权范围内，角色可整理文件、撰写内容或执行工作区任务。需要补充信息或审批时，界面会显示请求。执行期间可停止任务并查看工具结果。</p>
<p>同一事务下的计划、决定与待办可供后续会话检索。</p>
</td>
</tr>
</table>

实际界面与操作见[2. 功能实现](#sec2)和[4. 运行与使用](#sec4)。

---

<a id="sec2"></a>

## 2. 功能实现 [⌃](#top)

Cute-Partner 通过角色窗口呈现对话、记忆和任务进度。角色显示、资料管理和本地互动可独立使用，语音识别、自然语音及歌唱组件按需安装。

---

<a id="sec21"></a><a id="sec211"></a>

### 2.1. 形象设计 [⌃](#top)

哦鲸鲸的设计灵感来自鲸鱼拟人角色「DeepSeek 娘」。蓝紫色长卷发两侧露出一对耳鳍，白围裙上的蓝鲸图案与身后的鲸尾相呼应。

| 交互场景 | Windows 桌宠的动作（Live2D · B-r01） |
| --- | --- |
| 待机 | 身体随呼吸轻微起伏，间或眨眼、摆尾。耳鳍和呆毛也会轻轻摆动。 |
| 移动鼠标 | 视线先移向光标，头部随后转动。转头时眉眼和脸颊随之变化，刘海在头部停下后轻轻回摆。 |
| 点击角色 | 点击脸部时，嘴角上扬，双眼微眯。点击左耳鳍、右耳鳍或尾巴时，只有被点击的部位会回应。 |
| 说话与歌唱 | 说话时嘴角放松，嘴部开合幅度随音量变化。歌唱时，口型跟随人声，身体随节奏轻摆。 |

[Codex 桌宠](docs/codex-pet.md)可单独加载，通过动画呈现等待回应、专注工作和检查结果等状态。

<a id="sec212"></a>

<table align="center">
  <tr><th width="50%">1.0.1 · 原版</th><th width="50%">1.1.0 · B-r01</th></tr>
  <tr>
    <td align="center"><img src="docs/media/character-pointer.gif" alt="跟随鼠标转头" width="240"></td>
    <td align="center"><img src="docs/media/character-motion.gif" alt="依次回应点脸、两侧耳鳍和尾巴" width="252"></td>
  </tr>
  <tr>
    <td align="center"><em>图 5 – 视线跟随与转头</em></td>
    <td align="center"><em>图 6 – 脸部、耳鳍与尾巴互动</em></td>
  </tr>
</table>

<a id="sec22"></a>

### 2.2. 设定与记忆 [⌃](#top)

**设定**定义角色的性格、行为习惯与表达方式，支持手动编辑和文档导入。

**记忆**保存可在后续会话中复用的信息。新建资料时记忆为空，可通过对话积累或导入已有记录。

程序在本机保存设定与记忆，仅向模型提供当前范围内的相关内容。模型提出的变更按来源、确认和修订规则处理。

```text
交流中的信息
    ├── 相处方式、表达习惯  → 融合进设定
    ├── 明确要求记住的资料  → 先保存原话 → 按规则整理归属
    └── 模型整理出的资料  → 普通归类直接保存，冲突或重要修改先确认 → 后续交流按范围检索使用
```

#### 2.2.1. 相处方式与设定修订

<table>
<tr>
<td width="55%" align="center" valign="middle"><img src="docs/media/character-feedback-rounded.svg" alt="角色反馈：相处方式与设定更新" width="260"><br><em>图 7 – 角色设定修订反馈</em></td>
<td width="45%" valign="top">
<p><strong>设定修订</strong></p>
<p>用户可在小本本中直接编辑设定，或在对话中提出表达偏好，例如“长内容先给结论，再展开说明”。</p>
<p>程序展示修改前后的差异，经确认后保存。在“习惯 → 慢慢认识她”中可查看当前内容、来源和修订记录，或撤销修改。</p>
</td>
</tr>
</table>

#### 2.2.2. 关于你的资料与偏好

**记忆的分类与维护**

用户明确要求记录信息时，程序先保存原始表述，再按内容分类。例如，“请记住我喜欢清淡口味”属于个人偏好，归入“关于你”。与具体事项相关的内容归入对应的事务抽屉。

每条记录保留来源与修订历史，支持更正、移动和删除。

记忆会随交流不断整理：普通归类自动完成，遇到信息冲突或重要修改时再请你确认；每条记录都保留来源与修订，方便日后调整。后续交流会围绕当前话题和事务检索相关记忆，让已经聊过的偏好、计划和决定自然接续下去。

<a id="sec23"></a>

### 2.3. 处理事务 [⌃](#top)

**事务**用于组织同一目标下的资料、决定与待办。**任务**是一次具体的执行请求。一个事务可包含多个任务，并跨会话保留相关记录。

#### 2.3.1. 事务：保存持续目标

**事务抽屉**按目标归集计划、决定与待办。

以制作相册为例，可在同一抽屉中记录照片筛选标准、入选的十张照片和排版进度。后续会话可继续引用这些记录。

事务是资料的组织方式，创建抽屉不会额外授予文件权限。

#### 2.3.2. 任务：从交付到汇报

用户指定工作范围、目录和任务目标。角色在必要时请求补充信息或审批，随后调用工具执行操作，核对产出并报告结果。

```text
选择办事范围与工作目录 → 交付具体任务 → 补充信息 / 权限审批 → 工具执行 → 核对结果 → 角色汇报
```

例如，生成目录清单时，用户指定文件范围和输出格式，角色返回清单及处理摘要。相关决定可保存到对应事务中。

<a id="sec24"></a>

### 2.4. 结构化对接 [⌃](#top)

同一轮交互可包含口头回应、详细结果和待确认事项。程序按内容类型分别显示摘要、正文与操作控件。

```text
后台输出
    ├── 回复内容
    │      ├── 简短口语稿 → 云朵 → 可选声音播放 → 音频驱动口型
    │      └── 详细正文   → “和她聊聊”中的完整内容与历史
    ├── 结构化问题       → 单选 / 多选 / 其他 / 多题 → 提交答案
    ├── 权限审批         → 展示操作请求 → 用户决定 → 继续执行
    └── 工具事件         → 进展 / 结果 / 停止 → 界面与角色状态
```

#### 2.4.1. 口语稿与正文

回复中的口语稿与正文分别组织。例如，一句适合直接说出的回应放在 `<voice>` 中，详细清单、步骤或代码放在 `<body>` 中：

```xml
<voice>我先整理一份清单，需要你决定时会再问你。</voice>
<body>这里保留详细说明、清单、代码或结果，供完整阅读。</body>
```

界面把简短口语送入云朵；开启声音后，再交给所选语音引擎朗读。详细正文同步进入“和她聊聊”，适合仔细阅读、复制和回顾。文字展示与声音播放各有自己的节奏，角色口型则跟随实际音频变化。

#### 2.4.2. 问题、审批与工具结果

问题请求转换为可操作的选择控件，支持单选、多选、“其他”和多题。云朵与阅读窗口共享同一份草稿，文字和语音答案都能接入当前问题。

操作审批、工具进展和执行结果也通过各自的事件送回界面。这样，一项工作可以在“提出问题—作出决定—继续执行—收到汇报”之间自然衔接，你可以随时查看进度或请求停止。

<a id="sec25"></a>

### 2.5. 资料管理 [⌃](#top)

本机个人资料包括角色设定、应用偏好、记忆与事务、对话与问题记录、用量统计和已完成的自制音色。程序支持将受管资料导出为 `.cpbackup` 文件，并在载入前预览内容。备份范围与迁移步骤见 [4.5. 导出、载入与重置](#sec45)。

```text
                   ┌── 导出 → .cpbackup 备份 → 留存 / 迁移
本机资料 ────────────── 载入 → 预览备份内容 → 确认后替换
                   └── 重置 → 保留恢复路径 → 重新开始
```

导出统一保存这套个人资料，载入则以备份完整替换当前资料。账户凭据、安装环境、下载资源包和工作项目文件分别管理，不放入个人资料包。

<a id="sec26"></a>

### 2.6. 伙食费 [⌃](#top)

“伙食费”页面显示模型账户余额和近 24 小时的应用用量，支持按金额或 token 查看每小时统计。界面中的“米粒”指 token。

| 信息 | 含义 |
| --- | --- |
| 伙食费剩余 | 调用 DeepSeek 官方 `GET https://api.deepseek.com/user/balance` 查询当前账户余额 |
| 近 24h 饭量 | 汇总应用在最近 24 小时内记录的 token 数量或估算费用 |
| 每小时费用 | 按小时显示消耗金额，可切换为每小时 token 数量 |
| 节食保护 | 发送前及任务执行期间检查余额。达到设定下限时，程序暂停模型调用并显示提示 |

用量来自 Harness 会话报告，费用按应用内价格配置估算。余额可手动刷新，小时柱可查看时段明细；实际结算金额以服务商账单为准。

<a id="sec27"></a>

### 2.7. 语音 [⌃](#top)

<table>
<tr>
<td width="52%" align="center" valign="middle"><img src="docs/media/notebook-voice-rounded.svg" alt="小本本语音页：声音选择、音量、语速、风格与试听" width="430"><br><em>图 8 – 语音设置页面</em></td>
<td width="48%" valign="top">
<p><strong>语音输入与输出</strong></p>
<p>语音模块支持麦克风输入、语音合成和角色口型同步。识别结果可用于发送消息或回答问题。</p>
<p>“语音”页提供 Windows 系统声音、预置音色和自制音色的选择及试听功能，可调整音量、语速和表达风格。“早点开口”支持在合成过程中分段播放。</p>
<p>文字交流无需安装语音组件。</p>
</td>
</tr>
</table>

#### 2.7.1. 语音组件

| 组件 | 用途 |
| --- | --- |
| Windows 系统语音 | 直接使用本机已安装声音，快速朗读口语稿 |
| 本地语音识别 | 将麦克风输入转成聊天文字或问题答案 |
| CosyVoice3 自然语音 | 使用预置或自制音色，生成带有不同表达风格的声音 |

Windows 系统声音可直接选择。本地识别与自然语音的安装步骤见 [3.4. 语音组件安装](#sec34)。配置完成后，可在“语音”页选择音色、制作音色并试听。

#### 2.7.2. 文字转语音

同一份口语稿可以交给两条本机语音路线，最终汇入播放与角色表现：

```text
             ┌── Windows 系统语音 → 本机声音 / 语速 ─────────┐
口语稿 ───────                                              ────── 播放 / 停止 → 口型与角色表现
             └── CosyVoice3 → 预置或自制音色 / 表达风格 ─────┘
```

| 方案 | 效果 |
| --- | --- |
| Windows 系统语音 | 启动轻便、响应快、资源占用低，但音色和语调较固定，机械感更明显 |
| CosyVoice3 自然语音 | 可使用自制音色，语气更流畅，但需要额外模型、显存和生成时间 |

CosyVoice3 的“**早点开口**”在默认语速下采用分块生成与播放，让声音更早开始；调整语速后采用整句生成。分块衔接有时会带来停顿，可根据听感选择开启或关闭。

#### 2.7.3. 自制音色

CosyVoice3 可以从参考声音和对应文字中提取音色条件。制作完成后，项目保存参考音频与特征数据，后续选择该音色时直接复用，并可叠加自然、柔和、开心等表达风格。

```text
参考音频（3–30秒）+ 音频对应文本
    → 检查格式、时长与有效声音
    → 整理为标准参考音频，提取音色特征
    → 保存并加入音色列表 → 选择音色与风格 → 生成新台词并试听
```

清晰的录音与准确的对应文字有助于保留声音特点。原理和上游用法可参阅 [CosyVoice库](https://github.com/QwenAudio/CosyVoice)。

<table>
<tr>
<td width="55%" valign="middle">
<p><strong>以下是同一句台词，两条路线的不同表现：</strong></p>
<p>试听文本：<code>La la la, la la la.</code></p>
<p><strong>Windows 系统语音</strong><br>Microsoft Huihui Desktop<br><a href="docs/media/voice-lalala-windows.wav">试听 WAV</a></p>
<p><strong>CosyVoice3 自然语音</strong><br>内置音色 · 自然风格<br><a href="docs/media/voice-lalala-natural.wav">试听 WAV</a></p>
<p>两份样例均在本机生成。右侧动图展示自然语音与口型的同步效果。</p>
</td>
<td width="45%" align="center" valign="middle"><img src="docs/media/character-speaking.gif" alt="角色随自然语音播放变化的口型" width="240"><br><em>图 9 – 自然语音与口型同步</em></td>
</tr>
</table>

---

<a id="sec28"></a>

### 2.8. 歌唱 [⌃](#top)

歌唱模块支持原曲播放、角色演唱与无伴奏哼唱。三种模式共用同一曲库，按所选版本播放。

| 播放模式 | 音频内容 | 角色表现 |
| --- | --- | --- |
| 点播原曲 | 曲库中的原始录音，保留原唱和伴奏 | 角色随节奏摆动，口型不跟随原唱 |
| 唱歌 | 使用角色音色演唱，可保留伴奏并调整混音比例 | 口型随演唱人声变化，身体动作配合音乐节奏 |
| 哼唱 | 使用当前角色音色的无伴奏版本 | 口型跟随独立人声，适用于短时播放和空闲哼唱 |

练唱支持选段试听、转调和人声与伴奏的独立调节。参数确定后，可生成整首音频，分别保存演唱版与哼唱版。启用空闲邀唱后，角色会在满足空闲条件时发出邀请，经用户确认后播放。

以下示例选取曲库中《超兽武装》演唱版的前 110 秒，展示前奏、演唱口型与节奏动作的衔接。

<p align="center">
  <a href="docs/media/singing-chaoshou.mp4"><img src="docs/media/singing-preview.png" alt="播放《超兽武装》角色演唱示例" width="286"></a><br>
  <em>图 10 – 《超兽武装》角色演唱示例</em><br>
  <a href="docs/media/singing-chaoshou.mp4">▶ 播放视频</a>　00:00–01:50 · MP4
</p>

具体操作流程详见 [4.3.6. 歌单与练唱](#perform)。

<a id="sec3"></a>

## 3. 项目部署 [⌃](#top)

使用发行包时，从 [3.2.1. 下载 Windows 版](#sec321) 开始。已解压且需要对话时，直接阅读 [3.2.4. 配置 Harness](#sec324)。旧版用户请先按 [3.2.3. 版本更新](#upgrade) 备份。

<a id="sec31"></a>

### 3.1. 项目结构 [⌃](#top)

下图列出源码仓库的主要模块。Windows ZIP 另含桌面运行库，插件目录仅随附说明和许可证。

```text
Cute-Partner/
    │
    ├── apps/desktop/                  # 桌面应用
    │   ├── main.cjs                   # 窗口、服务组装与生命周期
    │   ├── preload.cjs                # 界面调用宿主的接口
    │   ├── server.cjs                 # 本机服务与角色资源读取
    │   ├── launch.ps1                 # 桌面快捷方式的后台启动入口
    │   ├── package.json               # 桌面依赖与脚本
    │   ├── pnpm-lock.yaml             # 固定依赖版本
    │   ├── pnpm-workspace.yaml        # 桌面依赖安装配置
    │   ├── model-service.config.json  # 模型与调用限额
    │   ├── lib/                       # 对话、记忆、工具、语音与资料
    │   ├── ui/                        # 角色、白云、聊聊与小本本
    │   ├── assets/                    # 图标与预置音色
    │   ├── optional-modules/          # 可选语音组件适配
    │   └── tools/                     # 启动与组件准备
    │
    ├── characters/default/            # 默认角色：哦鲸鲸
    │   ├── character.json             # 角色 ID 与显示名
    │   ├── parameter-contract.json    # 参数契约
    │   ├── actions.json               # 动作清单
    │   ├── model/                     # 模型、纹理、动作与表情
    │   ├── preview.png                # 静态预览图
    │   └── web/                       # 角色驱动、SDK 与 Core
    │
    ├── Start-Cute-Partner.cmd           # Windows 发行包启动入口
    ├── integrations/harness/          # Harness 集成入口
    ├── tools/                         # 环境检查、组件安装与发布工具
    │   ├── doctor.cjs                 # 基础环境检查
    │   ├── install-voice.ps1          # 可选自然语音安装
    │   ├── check-release.cjs          # 上传候选文件检查
    │   ├── release-resources.json     # 公开资源的大小与哈希
    │   ├── build-market-index.cjs     # Harness 集成索引生成
    │   └── build-windows-release.cjs # Windows 基础程序包构建
    ├── docs/media/                    # 文档图片、动图与试听
    ├── .gitignore                     # 排除依赖、运行资料与下载资源
    ├── package.json                   # 项目命令入口
    ├── pnpm-workspace.yaml            # 根目录脚本配置
    ├── product.json                   # 产品名称、版本与默认角色
    ├── README_CN.md                   # 中文项目文档
    ├── README.md                      # 英文项目文档
    └── LICENSE                        # MIT License
```

<a id="sec32"></a>

### 3.2. 前置工作 [⌃](#top)

Windows x64 用户可直接下载 ZIP。两种途径安装同一份桌宠基础包，内含 Electron 和 B-r01，任选其一即可。从旧版迁移时，请先阅读 [3.2.3. 版本更新](#upgrade)。

| 使用目标 | 操作步骤 |
| --- | --- |
| 显示角色、跟随光标、点击互动、拖动和缩放 | 按 [3.2.1. 下载 Windows 版](#sec321) 解压并启动 |
| 与角色对话、执行任务或使用 AI 试唱 | 在基础包上完成 [3.2.4. 配置 Harness](#sec324)。无需安装 Cute-Partner 插件 |
| 由 Harness 检查、安装或启动桌宠 | 完成 [3.2.4. 配置 Harness](#sec324) 后，按 [3.2.2. 通过 Harness 插件市场安装](#sec322) 添加项目索引。已有解压版可复用原目录 |

Windows 系统朗读可直接使用。麦克风识别依赖 Harness 桌面版及本地识别资源，详见 [3.4. 语音组件安装](#sec34)。原曲播放和手动练唱无需调用对话模型，所需音频工具和音色模型见 [3.5. 歌唱组件](#sec35)。

<a id="sec321"></a>

#### 3.2.1. 下载 Windows 版

1. 在 [GitHub Releases](https://github.com/suzuran0y/Cute-Partner/releases) 的 **Assets** 中下载同一版本的 `Cute-Partner-1.1.0-win-x64.zip` 和 `release.json`。自动生成的 **Source code** 压缩包仅含源码。
2. 在下载目录打开 PowerShell，运行以下命令。输出的 SHA-256 应与 `release.json` 中的 `sha256` 一致。

   ```powershell
   Get-FileHash -Algorithm SHA256 .\Cute-Partner-1.1.0-win-x64.zip
   ```

3. 将 ZIP 完整解压到可写的新目录，双击根目录的 **Start-Cute-Partner.cmd**。启动角色无需另装 Node.js、pnpm 或 Harness。
4. 首次加载成功后，程序会创建“哦鲸鲸”桌面快捷方式。默认仅显示角色。右键角色选择“记小本本”或双击托盘图标可打开设置。
5. 如需对话，继续阅读 [3.2.4. 配置 Harness](#sec324)。仅使用桌面互动时，安装至此完成。右键选择“睡觉去吧”可完全退出，关闭设置窗口会保留桌面角色。

<a id="sec322"></a>

#### 3.2.2. 通过 Harness 插件市场安装

**适用范围**　插件用于在 Harness 会话中检查、安装和启动桌宠。v1.1.0 插件要求 Harness `0.2.1-rc.2`。若版本不匹配或没有“发现”页，请改用 [3.2.1. 下载 Windows 版](#sec321)。桌宠的模型连接仍需按 [3.2.4. 配置 Harness](#sec324) 单独验证。

1. 在 Harness 的“插件”页打开“实验性插件 → 更多”，启用“自定义插件市场”。[该版本的市场](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.1-rc.2/packages/experimental/plugin-market-bundle/README.zh.md) 默认关闭，只显示用户添加的索引。
2. 进入“插件 → 发现 → 添加索引源”。已有索引时，从市场菜单打开“管理索引源”。将以下地址填入“索引 URL”并添加。该索引对应 v1.1.0。

   ```text
   https://raw.githubusercontent.com/suzuran0y/Cute-Partner/v1.1.0/integrations/harness/market-index.json
   ```

3. 选择 **Cute-Partner** 索引，搜索 **可爱的助手 · Cute-Partner**（`dsh-cute-partner`）。核对来源为 `suzuran0y/Cute-Partner`、版本为 `1.1.0`，再安装并启用插件。此步骤安装的是管理入口，桌宠基础包在下一步单独确认。
4. 在已配置模型的 Harness 会话中发送以下请求。

   > 请检查 Cute-Partner 的安装状态。若已安装，请直接启动。若尚未安装，请先显示下载大小和目标目录，待我确认后安装并启动。

5. 确认安装计划后，插件从 GitHub Release 下载 ZIP，校验文件大小和 SHA-256，安装到 `%LOCALAPPDATA%\CutePartner` 下的版本目录。角色出现后，在桌宠窗口中开始新的对话。桌宠与 Harness 不共享当前会话。卸载插件会保留桌宠程序和资料。

**复用已解压的桌宠**　只需让桌宠调用模型时可跳过本节。若还希望通过插件启动现有副本，请在 Windows 用户环境变量中将 `CUTE_PARTNER_HOME` 设为包含 `product.json` 和 `Start-Cute-Partner.cmd` 的绝对目录，完全退出并重新打开 Harness，再请求检查状态。此变量指向桌宠目录。插件接口见 [5.6. 配置与 Harness 集成接口](#sec56)。

<a id="upgrade"></a>

#### 3.2.3. 版本更新

从 1.0.1 更新到 1.1.0 时，使用独立安装目录迁移个人资料。

1. 在旧版“习惯 → 把小本本收好”导出 `.cpbackup` 到程序外。停止任务、录音和播放，再从托盘退出。先保留旧目录和旧备份。
   - 如果 1.0.1 导出时提示 SQLite 无法打开文件，先选短且可写的备份路径。仍失败时退出程序，将旧安装连同隐藏的运行数据完整复制到短路径，再用副本重试导出。确认备份可预览后再迁移。
2. 将新版本装在独立目录。首次启动检查 B-r01 是否显示。进入相同的资料区，选择“载入备份”，查看预览，输入“载入备份”确认并等待重启。载入会替换目标中的受管资料。
3. 核对记忆抽屉、聊天记录、工作权限、快捷键、预算、缩放和位置。升级后使用 B-r01，旧造型设置会被忽略。
4. 识别与合成组件、歌库、训练文件和第三方登录不随备份迁移。重新检查模块。保留旧安装目录，尤其是自行导入的本地歌曲。回退时先退出新版，再从旧目录启动，使用原先的旧版备份。不要将新版备份写进旧版。

<a id="sec324"></a>

#### 3.2.4. 配置 Harness

**解压版直接连接 Harness。** 桌宠会在本机启动独立的 Harness 会话。无需在 Harness 中导入 ZIP、创建插件或复制聊天记录。v1.1.0 使用 DeepSeek 官方服务，暂不支持在桌宠中直接填写其他供应商的 API 地址和密钥。

1. 从 [DeepSeek 官方下载页](https://www.deepseek.com/download/) 选择 **DeepSeek Harness 桌面端 → Windows**。安装后打开桌面端。程序依赖桌面版自带的运行组件，仅运行 Web 版或命令行无法满足此要求。
2. 在 [DeepSeek 开放平台](https://platform.deepseek.com/) 准备 API 密钥和可用额度。打开 Harness 的“设置 → 模型”，在 DeepSeek 官方提供商下保存密钥。密钥仅填入本机设置，不要粘贴到聊天、项目文件或问题报告中。
3. 在 Harness 内选择 DeepSeek 模型并发送测试消息，确认账户可用。若桌宠已在运行，右键角色选择“睡觉去吧”，再双击 `Start-Cute-Partner.cmd` 或桌面快捷方式。
4. 按 [4.1. 首次交流](#sec41) 在桌宠内发送一条文字消息。“和她聊聊”显示模型回复后，连接验证完成。模型请求会消耗账户额度。

| 现象 | 检查方法 |
| --- | --- |
| 角色正常显示，提示找不到 Harness | 确认同一 Windows 用户已安装桌面版。非默认路径见 [3.3.3. 自定义 Harness 安装](#sec333) |
| 提示未配置凭据或凭据校验失败 | 检查 DeepSeek 官方提供商的 API 密钥、额度和网络。先在 Harness 测试，再在桌宠重试 |
| Harness 能对话，桌宠仍无法建立会话 | 确认两个程序使用同一 Windows 用户及凭据目录。记录 Harness 版本与提示信息。本项目验证基线为 `0.2.1-rc.2`，其他版本的内置接口可能不同 |
| 插件市场没有条目或安装按钮不可用 | 核对索引 URL、GitHub 连接及插件版本要求。使用解压版时无需等待市场安装 |

<a id="sec325"></a>

#### 3.2.5. 源码运行工具

从源码运行桌宠或通过命令安装可选组件时，请先在 Windows x64 上安装 Node.js 24。通过 Git 克隆项目或安装自然语音组件时，还需安装 Git。

1. 打开 PowerShell。若尚未安装 pnpm，执行以下命令。

   ```powershell
   npm install -g pnpm@11.25.0
   ```

2. 检查 Node.js 和 pnpm 的版本。

   ```powershell
   node --version
   pnpm --version
   ```

3. 若从源码运行，请按 [3.3.1. 环境配置](#sec331) 安装桌面依赖。Electron 44.8.0 会随依赖一起安装。

<a id="sec326"></a>

#### 3.2.6. 自然语音（可选）

如果计划安装 CosyVoice3，再准备 **Git、Python 3.11、可用的 NVIDIA CUDA 运行环境**，并预留模型、Python环境与下载缓存空间。安装器采用 CUDA 12.1 对应的 PyTorch 依赖路线，语音模型的文件约5.43GB。

先使用文字或 Windows 系统声音时，可直接进入基础安装。本地语音识别与自然语音的准备统一放在[3.4. 语音组件安装](#sec34)。

<a id="sec33"></a>

### 3.3. 基础安装 [⌃](#top)

本节适用于源码部署。已通过 GitHub Release 或 Harness 插件安装桌宠的用户可直接阅读 [4. 运行与使用](#sec4)。以下命令在 PowerShell 中执行，仓库根目录应包含 `package.json`、`product.json`、`apps/` 和 `characters/`。

<details>
<summary>可选 · 请本机 Agent 协助部署源码</summary>

如果希望 Agent 协助部署，可把项目目录交给具备本机终端权限的 Agent，并复制下面的指示。将目录替换为自己的实际位置即可：

```text
请帮我部署 Cute-Partner，项目目录为：<填写本机项目根目录>。

先阅读 README 第3章「项目部署」，检查 Windows、Node.js、pnpm、Harness
和默认角色资源，按第3.2节「前置工作」及第3.3节「基础安装」完成基础部署。
我授权安装基础程序所需的依赖；请保留现有设置和个人资料。

语音模块不在本次默认安装范围内。请先完成角色显示与文字交流。
如果我另外要求安装本地语音识别或 CosyVoice3，请阅读第3.4节「语音组件安装」，
确认我需要的组件后，再按该节安装，准备相应模型和环境。

运行 pnpm run doctor 检查基础文件，再执行 pnpm start 启动角色。
首次成功加载角色后，程序会自动在桌面创建“哦鲸鲸”图标。
引导我发送一句问候确认能收到回复；这一步使用我的 DeepSeek API 额度。
账户和 API key 由我在 Harness 本机设置中配置，不需要我把密钥发给你。
遇到问题请定位并修复，完成后说明运行结果和仍需我操作的步骤。
```

</details>

<a id="sec331"></a>

#### 3.3.1. 环境配置

- 获取源码与资源

将源码包解压到固定位置，或通过 Git 克隆项目，然后在仓库根打开 PowerShell。默认角色的模型、纹理、动作、表情、图标、静态预览图和适配的 Cubism Core 已放入对应目录，一起随源码获取。

```text
characters/default/
    ├── model/                         # 模型、纹理、动作与表情
    ├── preview.png                    # 静态预览图
    └── web/sdk/live2dcubismcore.min.js # 配套 Core，约 223 KiB
```

- 安装桌面依赖

在仓库根运行：

```powershell
pnpm --dir apps/desktop install --frozen-lockfile
```

这一步按锁文件安装桌面依赖，并准备固定版本的 Electron。角色资源、图标、预置音色和小型运行脚本随库提供，Electron 运行库由安装命令获取。

若安装后 `pnpm run doctor` 仍显示缺少 Electron，可补执行下载脚本：

```powershell
node apps/desktop/node_modules/electron/install.js
```

<a id="sec332"></a>

#### 3.3.2. 启动测试

先检查基础文件是否准备齐全：

```powershell
pnpm run doctor
```

`doctor` 会逐项显示 `[present]` 或 `[missing]`，检查 Node、Electron、Harness、已保存的凭据文件，以及角色模型、Core、图标和预览图。若仅需显示角色，可跳过 Harness 和凭据检查。检测到凭据文件不代表密钥有效。

检查完成后，在项目根目录启动：

```powershell
pnpm start
```

<p>首次成功加载角色后，程序会自动在桌面创建使用卡通图标的 <strong>哦鲸鲸</strong> 快捷方式。以后双击桌面图标即可启动，无需打开命令行。</p>
<p>项目文件夹移动后，在新位置执行一次 <code>pnpm start</code>，程序会更新自己创建的桌面图标。若已有同名的其他入口，新图标会附加编号。</p>

启动后确认桌面仅显示角色。右键角色打开“记小本本”，检查显示设置是否可用。

验证对话功能时，先完成 [3.2.4. 配置 Harness](#sec324)，再按 [4.1. 首次交流](#sec41) 发送测试消息。模型请求会消耗账户额度。

<a id="sec333"></a>

#### 3.3.3. 自定义 Harness 安装

桌宠默认检查 `%LOCALAPPDATA%\Programs\DeepSeek Harness`。自定义安装时，`CUTE_PARTNER_HARNESS_DIR` 应指向同时包含 `DeepSeek Harness.exe` 和 `resources\app.asar` 的目录。

**Windows 发行包**　先右键角色选择“睡觉去吧”。在解压目录打开 PowerShell，将示例路径替换为实际安装目录，在同一窗口执行以下命令。

```powershell
$env:CUTE_PARTNER_HARNESS_DIR = 'D:\Apps\DeepSeek Harness'
Test-Path -LiteralPath "$env:CUTE_PARTNER_HARNESS_DIR\DeepSeek Harness.exe"
Test-Path -LiteralPath "$env:CUTE_PARTNER_HARNESS_DIR\resources\app.asar"
```

两项均返回 `True` 后，在同一窗口执行 `.\Start-Cute-Partner.cmd`。这项检查只确认文件存在。按 [4.1. 首次交流](#sec41) 验证实际对话。

**桌面快捷方式**　上述变量只对当前 PowerShell 会话及其子进程生效。若需长期使用，请将同名变量和值保存到 Windows 用户环境变量中，重新登录后再启动桌宠。

**源码运行**　完成 [3.3.1. 环境配置](#sec331) 后，可在设置了该变量的窗口中执行 `pnpm run doctor` 和 `pnpm start`。

<a id="sec34"></a>

### 3.4. 语音组件安装 [⌃](#top)

Windows 系统朗读可直接使用。SenseVoice 在本机识别麦克风输入，运行时依赖 Harness 桌面版中的识别组件。CosyVoice3 提供自然语音和自制音色，两者可分别安装。

以下 `pnpm` 命令同样适用于发行包。使用前需按 [3.2.5. 源码运行工具](#sec325) 安装 Node.js 24 和 pnpm，在包含 `package.json` 的应用根目录打开 PowerShell。仅启动已打包的桌宠无需这些工具。

#### 3.4.1. 准备资源与环境

**① 本地语音识别**

安装 [3.2.4. 配置 Harness](#sec324) 中的 Windows 桌面版后，在应用根目录运行以下命令。

```powershell
pnpm speech:prepare
```

准备工具会读取已安装 Harness 对应的识别资源清单，优先核验已有缓存，再补齐需要的模型、词表与VAD文件。终端显示“本地 SenseVoice 已就绪”后，即可进行麦克风输入设置。

**② CosyVoice3 自然语音**

自然语音的硬件与软件要求见 [3.2.6. 自然语音（可选）](#sec326)。以下命令仅显示安装位置、依赖和步骤。

```powershell
pnpm voice:plan
```

确认前置工具与空间就绪后，执行实际安装：

```powershell
pnpm voice:install
```

安装器依次完成固定版本源码准备、独立 Python venv 创建、CUDA版PyTorch与锁定依赖安装、模型下载和文件校验，再运行依赖检查、worker测试与本地合成/停止验证；通过后注册语音模块。

```text
检查环境 → 准备源码与独立venv → 安装依赖与模型 → 校验 / 测试 → 注册模块
```

下载完成时会显示模块准备与注册成功的信息。

#### 3.4.2. 启用、试听与助手代办

组件准备完成后，重新打开角色，在小本本中依次设置。若当前为文字模式，先右键选择“能说话了”，再进行语音输入或试听：

| 能力 | 设置步骤 | 完成 |
| --- | --- | --- |
| Windows 系统声音 | “语音”页开启输出，选择本机系统声音，点击试听 | 能听到试听内容 |
| 本地语音识别 | “习惯”页设置倾听键与自动发送，使用语音交流模式；按键说一句短话 | 识别文字进入草稿或提交到交流中 |
| CosyVoice3 自然语音 | “语音”页开启输出，选择内置音色，点击试听 | 模块就绪并播放自然语音，可继续调整风格或制作新音色 |

Windows系统声音使用本机已安装的语音资源，可直接从上表第一项开始；无需先运行自然语音安装器。

当然，让 agent 处理环境会更加简单。可以将仓库交给具备本机终端能力的 agent，并复制下面的指示。将目录和组件选择替换成自己的实际内容即可：

```text
请帮我准备 Cute-Partner 的可选语音组件。
项目目录：<填写本机仓库根目录>
需要的组件：<本地语音识别 / CosyVoice3自然语音 / 两者>

请先阅读项目README第3章「项目部署」及安装脚本，检查Node、pnpm、Harness和角色运行资源。
若选择自然语音，再检查Git、Python3.11和NVIDIA/CUDA环境，并运行pnpm voice:plan。
我授权下载所选组件所需的依赖与模型，请使用项目规定的独立目录和venv完成准备。

本地识别使用pnpm speech:prepare；自然语音使用pnpm voice:install。
遇到问题请定位具体步骤并修复，保留已有环境和个人资料；需要我操作的软件安装界面、
账户配置或条款确认，请明确告诉我。账户和密钥由我在本机设置中处理。

完成后按第3.4.2节「启用、试听与助手代办」核对启用与试听，汇报组件位置、运行结果和需要我完成的界面操作。
```

---

<a id="sec35"></a>

### 3.5. 歌唱组件 [⌃](#top)

基础包包含曲库、播放器、动作驱动、人声分离及换声脚本。个人歌曲、FFmpeg、Python 环境和模型权重需另行准备。歌唱模块默认关闭。启用与操作流程见 [4.3.6. 歌单与练唱](#perform)。

| 目标 | 准备 |
| --- | --- |
| 读入和处理音频 | `ffmpeg -version` 应能执行，或设置 `CUTE_PARTNER_FFMPEG` 指向可执行文件。 |
| 角色演唱 | 依照 [3.4. 语音组件安装](#sec34) 安装兼容的 CosyVoice3，确认角色音色可试听。系统朗读音色无法替代换声模型。 |
| 保留伴奏 | 在安装根目录执行下方命令，安装 Demucs 并校验权重。人声分离和选段步骤见 [4.3.6. 歌单与练唱](#perform)。 |
| 在线找歌 | 只在需要时启用在线来源。登录、曲目可用性和权限由相应服务决定。不要提交账号、下载缓存或私人录音。 |

```powershell
ffmpeg -version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\apps\desktop\optional-modules\singing\install-separation.ps1
```

重新启动程序后，选取短片段验证处理结果。分离与换声需要额外的显存和磁盘空间。若分离失败，可在训练页检查组件状态。对话、角色动作和原曲播放无需加载换声模型。

<a id="sec4"></a>

## 4. 运行与使用 [⌃](#top)

本章说明角色窗口、小本本、阅读窗口及资料管理的使用方法。桌面互动可独立使用，对话与任务需要模型服务。

<a id="sec41"></a>

### 4.1. 首次交流 [⌃](#top)

发行包通过 **Start-Cute-Partner.cmd** 启动，源码通过 `pnpm start` 启动。设置页默认隐藏。右键角色并选择“记小本本”即可打开设置。

首次使用对话功能前，请完成 [3.2.4. 配置 Harness](#sec324)。新建用户资料时，记忆与对话记录为空。

1. **设置交流模式**。右键角色选择“打字交流”。若菜单显示“能说话了”，说明已处于文字模式。打开“小本本 → 习惯”，将工作范围设为“只聊聊天”并保存。默认模型为 DeepSeek Flash，可在“动作 → 对话模型”中切换。
2. **验证对话**。右键选择“读读刚才”，在“和她聊聊”中发送测试消息。白云显示摘要，阅读窗口显示完整回复。
3. **核对记忆**。发送“请记住我习惯早睡早起”，在“小本本 → 记忆 → 关于你”中查看记录。
4. **配置工作权限**。如需执行任务，在“习惯”页选择工作范围和目录并保存。语音功能的配置见 [3.4. 语音组件安装](#sec34)。

完成以上检查后，应能正常查看角色、接收模型回复并检索新增记忆。

<a id="sec42"></a>

### 4.2. 角色界面 [⌃](#top)

启动后，角色在桌面上显示。可选的状态提示位于头顶，白云显示回复。右键打开角色菜单。

#### 4.2.1. 角色窗口

<table>
<tr>
<td width="60%" valign="top">
<p>点击脸颊或眼周触发微笑。左右耳鳍与尾巴分别响应点击。刘海、蝴蝶结和裙装区域不触发微笑。</p>
<p>拖动角色可以调整桌面位置，右键打开菜单。快捷键 <code>Ctrl+Alt+Shift+P</code> 用于显示或隐藏角色；隐藏后程序继续运行，再按一次即可叫她回来。</p>
<p>在“小本本 → 动作 → 角色显示”中，可以调整大小、显示头顶状态或找回窗口。关闭面板后角色继续驻留。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/b-r01.png" alt="B-r01" width="260"><br><em>图 11 – 默认造型 B-r01</em></p>
</td>
</tr>
</table>

#### 4.2.2. 白云

<table>
<tr>
<td width="60%" valign="top">
<p>白云是随身的交流入口：短回复、倾听提示和任务状态会出现在这里。需要你选择时，它会展开问题卡片；选择选项或填写“其他”后，点击“回答她”继续交流。多题可逐题填写，再一起提交。</p>
<p>点击“全文”可以打开完整阅读窗口；点击 <code>×</code> 收起白云。在文字模式下，把鼠标移到角色身上后按倾听快捷键，即可展开头顶输入框。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/character-cloud.png" alt="角色白云：简短回复、全文与收起按钮" width="320"><br><em>图 12 – 白云中的简短回复与全文入口</em></p>
</td>
</tr>
</table>

#### 4.2.3. 菜单栏

<table>
<tr>
<td width="60%" valign="top">
<p>右键角色可打开以下菜单。系统托盘菜单还提供“显示/隐藏角色”。</p>
<table>
<thead>
<tr>
<th>菜单选项</th>
<th>用处</th>
</tr>
</thead>
<tbody><tr>
<td>记小本本</td>
<td>打开小本本，包含习惯、记忆、语音、伙食费、动作和唱歌六页</td>
</tr>
<tr>
<td>打字交流 / 能说话了</td>
<td>切换文字与语音交流；菜单显示可切换到的方式</td>
</tr>
<tr>
<td>读读刚才</td>
<td>打开“和她聊聊”，查看完整回复、回顾历史或输入文字</td>
</tr>
<tr>
<td>伙食费</td>
<td>直接打开余额、用量与节食设置页</td>
</tr>
<tr>
<td>唱歌</td>
<td>打开小本本的唱歌页，可启用模块、管理曲库和练唱</td>
</tr>
<tr>
<td>过来待着</td>
<td>勾选后让角色保持置顶，再次点击取消置顶</td>
</tr>
<tr>
<td>睡觉去吧</td>
<td>退出程序，结束桌面驻留</td>
</tr>
</tbody></table>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/character-menu-diagram.svg" alt="角色右键菜单的七个选项，包含唱歌入口" width="240"><br><em>图 13 – 角色右键菜单示意</em></p>
</td>
</tr>
</table>

<a id="sec43"></a>

### 4.3. 小本本指南 [⌃](#top)

右键选择“记小本本”。六个页面分别管理以下内容。

```text
她的小本本
    ├── 习惯   → 相处方式、倾听按键、办事范围与资料备份
    ├── 记忆   → 关于你、各件事、还在聊的事与最近整理
    ├── 语音   → 声音选择、播放设置与自制音色
    ├── 伙食费 → 余额、用量与预算保护
    ├── 动作   → 显示、缩放、反馈预览、配方与对话模型
    └── 唱歌   → 曲库、练唱、版本、播放和邀唱
```

页面中的 `i` 收纳来源、修订和详细说明，需要时再展开。关闭小本本只会收起页面，角色仍会留在桌面。

#### 4.3.1. 习惯

<table>
<tr>
<td width="60%" valign="top">
<p>“习惯”页管理角色设定、输入方式、操作权限和资料备份。</p>
<p><strong>相处方式与设定：</strong> 在“她的小习惯”中写下性格、称呼和表达偏好，或用“从文件带来”导入 TXT、Markdown、JSON，再点击“保存设置”。也可以从“慢慢认识她”发起补充，或直接在聊天中告诉她；她提出设定修改时，会先展示差异供你确认。通过“查看最新设定”和“最近的设定修订”可以核对内容，并撤销最近一次修改。</p>
<p><strong>倾听与发送：</strong> 默认单击并松开 <code>Ctrl</code> 开始倾听，再按一次结束。“重新映射”可以换成习惯的按键；开启“说完就发给她”后，识别完成即发送，关闭时则先保留草稿供你核对。修改后点击“保存设置”。麦克风输入需要先完成<a href="#sec34">3.4. 语音组件安装</a>中的本地识别准备。</p>
<p><strong>一起做点事：</strong> 在“她能帮到哪里”中选择“只聊聊天”“一起处理文件和代码”或“帮我操作电脑与其他应用”。处理文件时，再选择“一起做事的地方”并保存；新范围从新对话开始生效。前者围绕工作目录处理资料，电脑操作模式则可以访问当前 Windows 用户可用的其他目录与应用。执行中的待决定步骤会展示出来，你可以确认，也可以点击“先停一下”。</p>
<p>页内“把小本本收好”提供完整备份、载入和重置，具体操作见<a href="#sec45">4.5. 导出、载入与重置</a>。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-habits-rounded.svg" alt="小本本习惯页：相处方式、倾听设置与办事范围" width="320"><br><em>图 14 – 小本本的习惯页</em></p>
</td>
</tr>
</table>

#### 4.3.2. 记忆

<table>
<tr>
<td width="60%" valign="top">
<p><strong>记忆分类</strong>按内容和用途组织会话记录。各分类提供相应的查看和维护功能。</p>
<table>
<thead>
<tr>
<th>入口</th>
<th>可以做什么</th>
</tr>
</thead>
<tbody><tr>
<td>关于你</td>
<td>查看偏好、资料与约定，按需更正、移动、标记核心或忘记</td>
</tr>
<tr>
<td>各件事</td>
<td>选择事务抽屉，查看同一目标下的计划、决定与待办</td>
</tr>
<tr>
<td>还在聊的事</td>
<td>查看尚在讨论、等待整理的话题线索</td>
</tr>
<tr>
<td>最近整理</td>
<td>回顾新近归类和修改，查看可撤销的整理记录</td>
</tr>
</tbody></table>
<p>点击条目旁的 <code>i</code> 可查看来源和旧版本。内容变化时可更正记录，分类有误时可将其移动到其他抽屉。选择“忘记”可移除该条目。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-memory-rounded.svg" alt="记忆页关于你的条目、来源和更正入口" width="320"><br><em>图 15 – 个人资料与偏好</em></p>
</td>
</tr>
</table>

<table>
<tr>
<td width="60%" valign="top">
<p><strong> 各件事</strong> 展示各类事务，能集中翻阅围绕它积累的内容。例如，“周末相册”可以持续保留选图计划、后续决定和检查待办；继续交流时，在“和她聊聊”中选中同一事务，便于接着推进。需要留一份方便阅读的文字时，可使用“保存文字副本”；完整资料迁移使用<a href="#sec45">4.5. 导出、载入与重置</a>中的备份功能。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-affair-rounded.svg" alt="记忆页事务抽屉中的相册计划与待办" width="320"><br><em>图 16 – 事务抽屉中的计划与待办</em></p>
</td>
</tr>
</table>

#### 4.3.3. 语音

<table>
<tr>
<td width="60%" valign="top">
<p><strong> 语音</strong> 这一页负责她怎样开口说话，包括选择声音、试听、风格调整和制作新音色。</p>
<h5>4.3.3.1. 选择与播放</h5>
<ol>
<li>开启语音，选择本机的 Windows 声音，或已准备好的自然语音音色。</li>
<li>调整音量与语速，点击“保存声音”，再用“试听一句”听效果。</li>
<li>选择自然语音时，还可以切换自然、轻柔、开心或平静风格。“早点开口”在默认语速下以分块方式生成和播放，调整语速后采用整句生成；分块播放偶尔会出现衔接停顿。</li>
</ol>
<p>日常朗读在语音交流模式下进行；如果当前为文字模式，右键选择“能说话了”即可切换。“停止说话”用于中止声音播放，模型任务则由“停止生成 / 任务”或“先停一下”控制。</p>
<h5>4.3.3.2. 预置与自制音色</h5>
<p>项目提供的预置音色可以直接从列表选择，安装自然语音组件后即可使用。想制作自己的声音时，展开“制作一个音色”：</p>
<ol>
<li>选择一段有权使用的 <strong>3–30 秒清晰单人录音</strong>，支持 WAV、FLAC、MP3。</li>
<li>填写音色名称，以及录音中实际说出的文字。</li>
<li>点击“生成并保存音色”，等待制作完成，再从声音列表选择并试听。</li>
</ol>
<p>完成的自制音色保存在本机，之后可以反复使用，也会随完整资料一起备份。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-voice-rounded.svg" alt="小本本语音页：声音选择、播放与音色制作" width="320"><br><em>图 17 – 声音选择与播放设置</em></p>
</td>
</tr>
</table>

#### 4.3.4. 伙食费

<table>
<tr>
<td width="60%" valign="top">
<p>“伙食费”页集中显示账户余额、模型用量和预算保护设置。</p>
<p>点击“刷新余额”查看当前账户人民币余额，下方显示本应用近 24 小时的估算费用与每小时柱图。右上角的旋转按钮可切换为“米粒”，查看累计和近 24 小时的 token 数量。柱图也会随之切换，悬停可查看明细。</p>
<p>想保留一定余额时，打开“节食”的“<strong>开启保护</strong>”，填写“保留伙食费”并保存。余额达到保留值或暂时无法查询时，程序会暂停模型调用。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-usage-rounded.svg" alt="小本本伙食费页：余额、每小时用量和节食设置" width="320"><br><em>图 18 – 伙食费与近 24 小时用量</em></p>
</td>
</tr>
</table>

<a id="poses"></a>

#### 4.3.5. 角色显示与动作

“动作 → 角色显示”支持调整角色大小（65%–130%）、控制头顶状态的可见性及找回窗口。“重新加载角色”可重新初始化 B-r01。

“角色反应预览”提供场景预览和动作配方的编辑、保存、启用与回退功能。“减少动态”会降低摆幅，并关闭点击脸部触发的微笑。音乐律动可单独配置，详见 [4.3.6. 歌单与练唱](#perform)。“对话模型”仅用于切换聊天模型。

<a id="perform"></a>

#### 4.3.6. 歌单与练唱

歌单、练唱与版本管理位于“小本本 → 唱歌”。各步骤所需的工具和模型见 [3.5. 歌唱组件](#sec35)。以下界面采用示例数据。

<a id="songs"></a>

##### 找歌与入库

右键角色，选择 **记小本本 → 唱歌**，勾选标题右侧的“启用”。程序自动保存开关状态。模块关闭时不会加载歌唱模型。

1. 在“找歌曲”中将音乐渠道设为“本地音乐”，点击“选择文件夹”。搜索框为空时显示目录中的曲目，输入关键词可筛选文件。默认目录为 `apps/desktop/.runtime/singing/local-music/`。标题旁的信息按钮可查看默认目录与当前目录。
2. 点击曲目右侧的下载图标，将曲目加入右侧的“已入库”列表。支持 MP3、WAV、FLAC、M4A、OGG 和 NCM。曲库上限为 500 首，单个文件不超过 80 MB，时长不超过 10 分钟。
3. 选中已入库的歌曲，点击“点播原曲”检查音频输出。“唱歌”和“哼唱”优先使用当前音色对应的已保存版本。尚未生成版本时，点击“训练”进入练唱页。

<p align="center">
  <img src="docs/media/singing-library.png" alt="本地曲目检索、入库与播放" width="790"><br>
  <em>图 19 – 本地曲目检索、入库与播放</em>
</p>

<details>
<summary>网易云音乐、Audius 和 NCM 文件</summary>

切换来源后输入歌名，等待自动搜索或按 Enter。结果旁的“i”可打开歌曲网页。网易云会检查客户端和常见下载目录，也可以手动选目录。遇到需账号权限的曲目时，请在弹出的官方窗口登录。能否取得歌曲取决于账号权限。页首“i”可查看登录和会员状态，查询失败时可手动标注。

原始 NCM 文件保留在下载目录。处理有使用权限的 NCM 文件需要 [ncmdump](https://github.com/taurusxin/ncmdump/releases/latest) 和 FFmpeg。可把 `ncmdump.exe` 放到 `apps/desktop/.runtime/components/singing-ncmdump/`，加入 PATH，或用 `CUTE_PARTNER_NCMDUMP` 指向程序。可在模块设置中关闭网上下载。

</details>

<a id="practice"></a>

##### 选段试听

1. 点击“训练”。如需保留伴奏，勾选“分离人声，保留伴奏”，点击“分离并定位”。Demucs 首次处理整首歌曲并缓存分轨。CosyVoice3 仅转换主唱音色，程序再将其与伴奏混合。
2. 拖动时间线两端，或输入起止秒数，选择 **3–20 秒** 的片段。图 20 的起点为第 35 秒，终点为第 45 秒。勾选“锁定长度”后可整体移动选段。
3. 选择“演唱”“哼唱”或“全部”，点击“生成片段”。“试听原曲”和“试听换声”可用于对比同一选段。试听稿须覆盖整个选段。版本列表旁的“播放”从该版本开头播放。
4. 播放和暂停期间均可进入训练页、选段或修改参数。点击“切换播放”可试听其他版本。开始分离或生成新稿前需停止播放。

<p align="center">
  <img src="docs/media/singing-practice.png" alt="练唱选段、混音参数与版本管理" width="790"><br>
  <em>图 20 – 练唱选段、混音参数与版本管理</em>
</p>

<a id="mix"></a>

##### 调整声音

| 现象 | 调整方法 |
| --- | --- |
| 前奏期间出现口型动作 | 输入首句人声的起始秒数，或将选段起点保存为人声起点，然后重新生成分离版。起点之前保留原曲前奏 |
| 伴奏音量过高 | 分轨后人声音量范围为 10%–250%，伴奏为 0%–100%。可使用图 20 中的 125% 人声和 45% 伴奏作为对照，保持选段一致 |
| 高音失真 | 小幅调整转调值后重新试听。分离模式下，转调仅改变换声阶段的音区，输出时还原至原曲调性 |
| 原唱残留 | 复杂混音可能产生分离残留。可降低伴奏音量，或使用主唱更清晰的录音进行对比 |

“AI 试唱”通过 Harness 调用模型，按实际用量计费。用户可对所选版本提交反馈并继续调整。模型接收文字、参数和选段时间，音频在本机处理。更换选段后，可使用“用此版本参数复测”。

<a id="versions"></a>

##### 保存版本

- **保存预设**　将调音参数保存为角色预设后，可在其他歌曲中复用。试听稿可在当前会话中切换对比，片段不能直接保存为整首。
- **保存整首**　点击“生成整首”，试听后点击“保存整首”。选择“全部”会生成演唱与哼唱两份稿件，可分别试听并一并入库。仅生成演唱版时，保存操作会同时制作无伴奏哼唱版，需要已缓存的分轨或 Demucs。失败或取消后可从整首稿重试。
- **迁移曲库**　源文件和歌库需单独保留。个人资料备份 `.cpbackup` 不含歌曲、分轨、练唱稿或第三方登录信息。

<a id="invite"></a>

##### 律动与邀唱

“随音乐摆动”初始遵循“减少动态”设置，支持单独启用。动作强度范围为 25%–150%。伴奏重音驱动点头与重心变化，人声音量驱动演唱口型。包含音高数据的版本还会在高音段带动耳鳍和尾巴。

空闲事件默认关闭。模块设置可分别配置小声哼唱和表演邀请的概率，以及空闲时长、检查间隔、冷却时间和安静时段。两项概率之和不得超过 100%。小声哼唱每次最长 20 秒，仅使用匹配当前音色的已保存版本。表演邀请须经用户同意，拒绝或超时均不会播放。新对话、开始倾听、切换文字模式、隐藏或暂停角色均会中断歌唱和练习。

完成 [3.2.4. 配置 Harness](#sec324) 后，可通过对话请求点播原曲或播放角色演唱版。工具 `character_singing` 支持查询曲库、搜索、下载和申请播放。空闲事件本身不调用外部模型。

<a id="sing-help"></a>

##### 常见问题

- **原曲可播放，但无法演唱**　确认 CosyVoice3 已安装并启用，角色音色已保存且能试听。检查训练页组件状态，重启后用短片段验证。
- **分离或整首保存失败**　检查 FFmpeg、Demucs 权重、可用显存和磁盘空间。停止播放，确认所选版本为整首稿。
- **未找到历史版本**　核对音色、曲目和曲库路径。更新程序时参见 [3.2.3. 版本更新](#upgrade)。仅处理和分享已获授权的歌曲与音色。

<a id="mic"></a>

**声音故障排查。** 先核对交流模式和快捷键。麦克风完全无信号时检查硬件静音键、Windows 默认输入和隐私权限；电平过低时靠近设备或调整增益；有信号但无文字时检查 SenseVoice 资源。测试前建议关闭自动发送，看到草稿再决定是否发送。播放语音正常但唱歌不可用时，另查 [3.5. 歌唱组件](#sec35)。

<a id="sec44"></a>

### 4.4. 阅读与回答 [⌃](#top)

<table>
<tr>
<td width="60%" valign="top">
<p><strong>“和她聊聊”</strong>提供完整对话记录和文字输入。可通过白云中的“全文”或右键菜单中的“读读刚才”打开，查看长回复、清单和代码。</p>
<p>窗口顶部可以选择当前事务、创建新抽屉，或关联本次需要参考的其他抽屉。要讨论另一件事时切换事务；要重新开始当前交流时点击“新对话”。输入文字后按 <code>Enter</code> 发送，<code>Shift+Enter</code> 换行；选中正文的一段文字，还可以点击“解释这一段”继续追问。</p>
<p>她提出问题时，可以直接在白云回答，也可以进入阅读窗口仔细填写。单选、多选、“其他”和多题共用同一份草稿，切换窗口后可以继续编辑。检查完选项与补充文字，再点击 <strong>“回答她”</strong>。执行中需要暂停时，使用“停止生成 / 任务”。</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/reader-conversation-rounded.svg" alt="和她聊聊窗口的完整内容、事务选择与文字输入" width="320"><br><em>图 21 – 完整阅读与文字交流窗口</em></p>
</td>
</tr>
</table>

<a id="sec45"></a>

### 4.5. 导出、载入与重置 [⌃](#top)

在“小本本 → 习惯 → 把小本本收好”中，可以保存你积累的资料，迁移到另一份程序中装载，或重新开始。

**迁移注意**　`.cpbackup` 管理个人资料与设置，不包含音乐文件、分离音轨、练唱草稿及第三方账号。单独保存有权保留的曲库文件。若旧版导出报 SQLite 无法打开暂存数据库，先退出旧版，保留原件，将完整旧目录复制到较短的可写路径再启动并导出。

- 导出资料

点击“导出全部资料”，选择保存位置，程序会生成一个 `.cpbackup` 文件。它包含已保存的设置、设定、记忆与旧修订、事务、聊天与问题记录、用量统计，以及制作完成的自制音色。模型账户、已安装组件和外部工作文件分别保留在各自位置，迁移电脑时单独准备。

备份包含个人资料和音色数据，请妥善保管。记忆页的“保存文字副本”用于阅读，`.cpbackup` 用于恢复受管资料。

- 载入备份

点击“载入备份”，选择 `.cpbackup`，先查看资料数量、工作范围、语音与节食设置的预览。确认使用这份资料后，输入“载入备份”并确认，程序会重新打开，恢复到备份时的状态。

载入会用备份替换当前资料。替换前，程序先为当前资料生成恢复备份。已保存的聊天可以继续查看，模型会话重新建立，之后再交付新的任务。

- 重新开始

想从空白重新认识彼此时，点击“清空一切”，按提示输入“清空一切”并确认。当前设定、记忆、聊天、统计和自制音色会收进恢复区。重新打开后，从只聊天、语音输出关闭的状态开始。账户、已安装组件、内置音色和外部工作文件继续保留。

- 找回资料

需要找回整理前的资料时，打开这一板块的 `i`，在“整理前的小本本”中选择“恢复这份”，按预览和确认步骤载入即可。列表展示最近 10 份恢复包，也可以“打开恢复备份位置”选择更早的一份。

---

<a id="sec5"></a>

## 5. 开发与扩展 [⌃](#top)

项目主体使用 JavaScript / CommonJS，角色渲染部分使用 ES Modules，自然语音通过独立 Python worker 接入。本章介绍现有代码中的调用接口与数据流，方便从具体功能定位到实现。

```text
界面操作（ui/）
    └── window.desktop（preload.cjs）
         └── 主进程分派与窗口校验（main.cjs）
              ├── ChatService → HarnessProvider → 模型会话
              ├── AgentService / QuestionService → 工具、审批与问题
              ├── MemoryService / GrowthService / DataService → 本机资料
              └── SpeechService / TtsService → 识别、合成与播放

状态与结果事件 → 对应窗口 → 白云 / 完整阅读 / 小本本 / 角色驱动
```

以下名称对应当前源码中的内部接口，由宿主统一组装；各节直接给出源码入口，可沿调用名查看实现。

<a id="sec51"></a>

### 5.1. 宿主与界面接口 [⌃](#top)

[preload.cjs](apps/desktop/preload.cjs)将可用方法暴露为 `window.desktop`，[main.cjs](apps/desktop/main.cjs)接收请求、校验调用窗口，再交给对应服务。界面通过查询方法取得初始状态，通过命令提交操作，通过订阅接收后续变化。

| 功能 | 查询与操作 | 状态订阅 |
| --- | --- | --- |
| 交流与草稿 | `getChat()`、`chatCommand(input)`、`getDraft()`、`saveDraft(text)` | `onChat(callback)`、`onDraft(callback)` |
| 设定与记忆 | `getSettings()`、`settingsCommand(input)`、`getMemory()`、`memoryCommand(input)`、`getGrowth()`、`growthCommand(input)` | `onMemory(callback)`、`onGrowth(callback)` |
| 问题与任务 | `getQuestions()`、`questionDraft(value)`、`answerQuestion(value)`、`getAgent()`、`agentCommand(input)` | `onQuestions(callback)`、`onAgent(callback)` |
| 声音与识别 | `getTts()`、`saveTts(value)`、`ttsCommand(action, messageId)`、`getSpeech()`、`speechCommand(action)` | `onTts(callback)`、`onSpeech(callback)` |
| 资料与用量 | `getDataState()`、`dataCommand(input)`、`getFood()`、`refreshBalance()`、`saveBudget(value)` | `onBudget(callback)` |
| 窗口与角色 | `openReader()`、`showPanel()`、`getPresence()`、`setScale(scale)`、`presenceCommand(command)` | `onPresence(callback)`、`onLifecycle(callback)` |

各方法只开放给相应窗口。例如，文字发送由阅读窗口等交流入口发起，设置和资料管理由小本本发起。订阅方法返回取消订阅函数，页面退出时用它释放监听。

下面是阅读窗口中发送文字并接收状态的调用形式：

```javascript
const unsubscribe = window.desktop.onChat(state => {
  console.log(state.phase, state.messages);
});

const result = await window.desktop.chatCommand({
  action: 'send',
  text: '一起整理这份资料吧。'
});

window.addEventListener('pagehide', unsubscribe, { once: true });
```

白云、阅读窗口、小本本和角色窗口分别位于 [ui 目录](apps/desktop/ui)，界面脚本与对应的 preload 方法共同构成具体交互入口。

<a id="sec52"></a>

### 5.2. 模型、工具与问题接口 [⌃](#top)

#### 5.2.1. 模型会话

[ChatService](apps/desktop/lib/chat-service.cjs)负责当前模型、事务、消息和会话状态；[HarnessProvider](apps/desktop/lib/harness-provider.cjs)负责与 Harness 后台会话连接。

| 调用接口 | 输入与结果 |
| --- | --- |
| `ChatService.command(input)` | `action` 支持 `send`、`new`、`stop`、`drawer`、`link-drawers`，分别用于发送、新对话、停止、切换事务和关联抽屉；返回当前状态 |
| `ChatService.state()` / `update` | 查询或推送 `phase`、`busy`、`messages`、当前模型、事务和用量信息 |
| `HarnessProvider.openConversation({ model, sessionId, resume })` | 创建或恢复指定模型会话 |
| `HarnessProvider.send(text)` | 将本轮内容交给后台会话 |
| `HarnessProvider.stop()` / `close()` | 取消当前执行或关闭后台连接 |
| Provider 的 `notification` / `stream` 事件 | 将会话事件和正文增量交回 ChatService，包含回复、工具事件与用量报告 |

[reply-format.cjs](apps/desktop/lib/reply-format.cjs)解析 `<voice>` 和 `<body>`，分别交给白云、语音与完整阅读；[usage-ledger.cjs](apps/desktop/lib/usage-ledger.cjs)汇总用量，[BudgetGuard](apps/desktop/lib/budget-guard.cjs)提供余额保护检查。

#### 5.2.2. 工具注册与执行

[harness-host-plugin.cjs](apps/desktop/lib/harness-host-plugin.cjs)在 Harness 中注册宿主工具，并连接审批、问题与流事件；[AgentService](apps/desktop/lib/agent-service.cjs)接收宿主请求，按当前会话、工作范围和操作类型执行。

```text
工具定义（名称 / 描述 / 参数）
    → Harness 调用工具
    → 宿主桥请求（action / sessionId / 参数）
    → AgentService 校验与分派
    → 执行结果返回工具；状态事件返回角色界面
```

插件内部使用 `register(name, description, parameters, action)` 组织工具定义，再通过 `defineTool` 注册。现有工具包括 `runtime_permissions` 权限查询、`prepare_self_upgrade` 与 `review_self_upgrade` 候选准备/审阅，以及电脑模式下的 `desktop_windows`、`desktop_inspect`、`desktop_action`。

桥接使用本机临时端口、Bearer 租约和会话标识，工具事件以 `sessionId`、`callId` 关联调用与结果。审批经 `approval/request` 交回宿主，由界面承接用户决定；连接结束时撤销租约并清理本轮等待。

#### 5.2.3. 结构化问题

[harness-question-bridge.cjs](apps/desktop/lib/harness-question-bridge.cjs)把 `ask_user_question` 请求交给 [QuestionService](apps/desktop/lib/question-service.cjs)。一批请求包含 `questions`，每题提供 `id`、`question`，以及可选的 `options`、`multiSelect`；答案返回为：

```json
{
  "answers": [
    { "id": "next-step", "selected": ["先整理清单"], "custom": "按日期排序" }
  ]
}
```

白云与阅读窗口通过 `questionDraft(value)` 保存草稿，通过 `answerQuestion(value)` 提交；请求、会话和草稿版本共同确定答案归属。单选、多选、自填与多题共用这一条链路，具体控件在 [questions.js](apps/desktop/ui/questions.js)。

<a id="sec53"></a>

### 5.3. 设定、记忆与资料接口 [⌃](#top)

#### 5.3.1. 记忆与事务

[MemoryService](apps/desktop/lib/memory-service.cjs)管理条目、抽屉、来源与修订，以 SQLite 保存长期记忆。主要调用如下：

| 接口 | 用途 |
| --- | --- |
| `saveDrawer(input, source)` | 创建或更新事务抽屉 |
| `saveEntry(input, source)` | 保存条目；输入包括 `drawerId`、`kind`、`content` 等，更新时携带条目 ID 和修订信息 |
| `search(options)` | 按抽屉、关键词及候选范围检索条目 |
| `history(id)` | 读取一条记忆的旧修订 |
| `forget(id, expectedRevision, source)` | 按当前修订执行遗忘 |
| `undoOperation(operationId, source)` | 撤销符合条件的整理操作 |

`source` 记录 `actor`、`ref` 等来源信息，修改以 `revision` 校验。模型端由 [harness-memory-bridge.cjs](apps/desktop/lib/harness-memory-bridge.cjs)提供 `memory_search`、`memory_candidate`、`memory_drawer`、`memory_manage`；[memory-manager.cjs](apps/desktop/lib/memory-manager.cjs)处理操作范围、修订和确认，再调用同一套 MemoryService。

[memory-context.cjs](apps/desktop/lib/memory-context.cjs)的 `snapshot(memory, options)` 按当前事务、关联抽屉和问题组织上下文，返回选用条目、来源与估算用量，供会话使用。

#### 5.3.2. 设定与话题

[GrowthService](apps/desktop/lib/growth-service.cjs)负责人物设定修订、尚在讨论的话题和事务归档。模型工具 `persona_update` 对应设定查询、增补与替换，`conversation_topic` 对应话题的绑定、暂存和归档。

设定修改通过 `personaCommand(lease, input, questions, response)` 展示差异并取得确认，话题操作通过 `topicCommand(...)` 处理；`state()` 与 `update` 供小本本刷新，`undoPersona(id, expectedRevision)` 用于撤销符合条件的设定修订。

#### 5.3.3. 完整资料

[DataService](apps/desktop/lib/data-service.cjs)管理 `.cpbackup` 备份、载入预览与恢复：`export(target)` 导出资料，`prepareImport(file)` 和 `prepareReset()` 返回待确认方案，`commit(token, confirmation)` 提交，`cancel(token)` 取消。

主进程在重启时调用 `applyPending` 完成已确认的资料切换，再打开各服务。资料文件范围由该服务统一定义，包含设置、记忆、聊天、统计与完成的自制音色；界面入口为 `dataCommand(input)`。

<a id="sec54"></a>

### 5.4. 角色显示与动作接口 [⌃](#top)

[资源清单](apps/desktop/lib/runtime-assets.cjs)只加载 B-r01 的 [model3](characters/default/model/b-r01.model3.json)、[参数契约](characters/default/model/b-r01/parameter-contract.json)、[渲染适配器](characters/default/web/b-r01.js)及其依赖。

| 入口 | 接口职责 |
| --- | --- |
| [NativeAvatar](apps/desktop/ui/native-avatar.mjs) | 加载 Core、模型、纹理和动作库，执行逐帧渲染，并处理暂停、恢复与资源释放 |
| [presence.mjs](apps/desktop/ui/presence.mjs) | 把鼠标、拖动、交流、倾听和任务状态送入角色驱动 |
| [InteractionMotionDriver](characters/default/web/interaction-driver.js) | `installLibrary(library)` 装载动作；`setExpression(id)`、`setState(id, options)`、`triggerGesture(id, options)` 选择表现 |
| 拖动与逐帧接口 | `beginDrag()`、`moveDrag(horizontalSpeed)`、`endDrag()` 接收拖动；`update(delta)` 返回本帧参数值 |
| 状态与音频输入 | 配套状态驱动接收鼠标与音频包络，和呼吸、眨眼、动作一起汇入同一条参数驱动链 |

```text
用户输入 / 会话与任务事件 / 实际音频包络
    → presence.mjs
    → 状态、动作与交互驱动
    → NativeAvatar 写入模型参数
    → Core 更新模型并渲染
```

[动作清单](characters/default/actions.json)连接状态与配方。修改动作或资源时要测试旧配方是否仍适用。歌唱服务与音频驱动见 [SingingService](apps/desktop/lib/singing/service.cjs) 和 [动作计算](apps/desktop/ui/singing/motion.mjs)。

<a id="packaging"></a>

#### 5.4.1. 回归测试与打包

在 Windows x64 的干净检出中安装锁定版 Electron，使用 Node.js 24 或更新版。先检查资源、动作和歌唱状态，再启动独立测试窗口。Python 测试使用安装了 pytest 和 NumPy 的虚拟环境。

```powershell
node tools/doctor.cjs
node tools/check-release.cjs
node --test tools/reactions.test.mjs tools/singing.test.cjs tools/singing/module.test.cjs
python -m pytest -q tools/singing/test_audio.py apps/desktop/optional-modules/cosyvoice3/test_worker.py
node tools/b-r01-native.cjs
node tools/b-r01-native.cjs --reduced
node tools/singing/motion-native.cjs b-r01
```

[打包脚本](tools/build-windows-release.cjs)只从干净的 Git 版本构建，检查发布白名单、B-r01 资源与歌唱依赖。传入仓库外的新输出目录。桌面 ZIP 生成后再用相应的 `release.json` 固定 Harness 安装插件的字节数和哈希。仓库内的插件与桌面程序分开发放。安装验证见[升级脚本](tools/release-smoke.cjs)，需要可用的 Playwright 与 1.0.1、1.1.0 两份本地构建。不要在个人数据目录运行迁移测试。

<a id="sec55"></a>

### 5.5. 语音识别与合成接口 [⌃](#top)

#### 5.5.1. 本地识别

[SpeechService](apps/desktop/lib/speech-service.cjs)通过 `start()`、`stopRecording()`、`cancel()` 和 `toggle()` 管理录音周期；`capture` 事件携带录音 ID 与开始/停止指令，界面通过 `speechCapture(input)` 交回录音或状态。

输入音频采用 **16 kHz、单声道、16-bit PCM WAV**，时长 0.4–60 秒。识别结果随 `update` 返回 `recordingId`、`phase`、`text` 等信息，再路由到普通聊天或当前问题草稿。资源准备入口为 [prepare-speech.cjs](apps/desktop/tools/prepare-speech.cjs)。

#### 5.5.2. 声音合成与播放

[TtsService](apps/desktop/lib/tts-service.cjs)通过 `speak({ text, messageId, conversationId, generationId, preview })` 接收口语稿，将声音后端封装为 `backend(input, signal)`：

| 后端操作 | 输入与输出 |
| --- | --- |
| `voices` | 返回 `{ voices: [{ name, culture, ... }] }`，供界面选择声音 |
| `synthesize` | 接收文本、音色、语速、风格等参数，整句模式返回 `{ audio: Base64_WAV }` |
| 分块合成 | 在后端能力协商后，通过分块回调交付音频，并按队列顺序播放 |
| 取消 | `AbortSignal` 关联当前合成请求，服务另通过 `stop()` 停止播放 |

[CosyVoiceModule](apps/desktop/lib/cosyvoice-module.cjs)负责自然语音 worker 的启动、预加载、请求关联和退出；worker 实现在 [optional-modules/cosyvoice3](apps/desktop/optional-modules/cosyvoice3)。Windows 声音由 `systemSpeech` 后端处理。

`audio`、`stop`、`update` 事件连接 [audio-output.js](apps/desktop/ui/audio-output.js)。播放器通过 `ttsPlayer(value)` 回报 `playbackId`、句子索引和播放结果；解码后的 PCM 包络按音频时钟驱动角色口型。音色文件与制作入口由 [VoiceProfiles](apps/desktop/lib/voice-profiles.cjs)管理。

<a id="sec56"></a>

### 5.6. 配置与 Harness 集成接口 [⌃](#top)

| 配置或入口 | 作用 |
| --- | --- |
| [product.json](product.json) | 宿主与集成入口读取的产品名称和版本信息，同时记录发布目标、通道与默认角色标识 |
| [character.json](characters/default/character.json) | 默认角色的 ID 与显示名 |
| [model-service.config.json](apps/desktop/model-service.config.json) | 当前 Provider 标识与会话、请求、token 限额 |
| `CUTE_PARTNER_HARNESS_DIR` | 指定 Harness 安装目录；Provider 据此定位本机运行框架 |
| `CUTE_PARTNER_HOME` | 插件复用已安装桌宠的根目录，目录内应含 `product.json` 和启动器 |
| `CompanionSettings`、`TtsService`、`BudgetGuard` | 分别校验与保存相处方式/工作范围、声音、余额保护设置 |
| [integrations/harness/index.cjs](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/integrations/harness/index.cjs) | 提供 `createController({ root, platform, run, node, installer })`，返回 `inspect()`、`install(options)` 和 `start(signal)` |

本版从 `characters/default` 加载角色资源；`product.json` 中的 `characterId` 记录角色标识，实际资源路径由加载代码确定。

Harness 集成入口通过本机安装记录或 `CUTE_PARTNER_HOME` 定位 Cute-Partner，注册 `cute_partner_status` 检查状态、`cute_partner_install` 展示安装计划并在确认后准备 Windows 基础程序、`cute_partner_start` 显式启动角色。安装器依据 `release.json` 校验固定发布包的大小与 SHA-256，不下载可选语音模型。启动后的角色使用自己的会话和资料，卸载集成入口保留独立程序。配套 `cordis.patch.yml` 与 `package.json` 定义集成入口。

**常用配置与保存位置。** 日常设置通过小本本保存，代码默认值与本机已保存设置共同决定启动状态；源码配置修改后重启生效。

| 配置 | 主要字段与范围 |
| --- | --- |
| `companion-settings.json` | `persona` 最多 8000 字符；`communicationMode` 为 `voice/text`；`voiceAutoSend` 控制识别后发送；`agentMode` 为 `chat/workspace/desktop`，`agentWorkspace` 为工作目录 |
| `speech-output-settings.json` | `enabled` 控制输出；`volume` 为 0–1，`rate` 为 -3–3；`style` 为 `natural/soft/happy/calm`，`streaming` 控制分块播放 |
| `budget-settings.json` | `enabled` 默认关闭，`minimumCny` 默认 1 元，可设为 0–1000000 元 |
| `model-service.config.json` | `monthlyRequests`、`monthlyReportedTokens` 为本地限额，0 表示关闭；`turnsPerConversation` 为 1–20 |
| `DSH_HOME` | 可指定 Harness 凭据所在目录，默认使用当前用户的 `.dsh`；密钥由 Harness 本机设置管理 |

上述三份个人设置保存在 `apps/desktop/.runtime/`，长期记忆在其中的 `memory/memory.sqlite`，聊天、自制音色与恢复包也由本机资料目录管理。默认工作文件目录为 `%LOCALAPPDATA%/CutePartner/workspace`，完整备份和恢复见[4.5. 导出、载入与重置](#sec45)。

<a id="sec57"></a>

---

欢迎基于 Cute-Partner 继续开发，也欢迎通过 **[Issue](https://github.com/suzuran0y/Cute-Partner/issues)** 交流使用问题与想法，通过 **[Pull Request](https://github.com/suzuran0y/Cute-Partner/pulls)** 提交代码、文档和资源说明的改进。无论是一次小修正，还是对已有接口的完善，都欢迎参与。

---

<a id="sec6"></a>

## 6. 项目信息 [⌃](#top)

<a id="sec61"></a>

### 6.1. 系统版本 [⌃](#top)

桌面程序、B-r01与歌唱模块代码一起提供。语音、换声和分离权重按需准备。

<table>
<tr>
<td width="60%" valign="top">
<table>
<thead>
<tr>
<th>项目</th>
<th>当前信息</th>
</tr>
</thead>
<tbody><tr>
<td>项目名称</td>
<td>Cute-Partner · 可爱的助手</td>
</tr>
<tr>
<td>项目版本</td>
<td><code>v1.1.0</code></td>
</tr>
<tr>
<td>默认角色</td>
<td>哦鲸鲸 · B-r01</td>
</tr>
<tr>
<td>支持 agent</td>
<td>DeepSeek Harness</td>
</tr>
<tr>
<td>更新日期</td>
<td>2026-12-17</td>
</tr>
</tbody></table>
</td>
<td width="40%" align="center" valign="middle">
<img src="docs/media/character-window.png" alt="待机中的 B-r01" width="260"><br><em>图 22 – 待机状态下的哦鲸鲸</em>
</td>
</tr>
</table>

产品版本统一定义于根目录 [product.json](product.json)，桌面宿主读取同一份信息，根包、桌面包与 Harness 集成 bundle 保持版本一致。

---

<a id="sec62"></a>

### 6.2. 测试环境 [⌃](#top)

1.1.0 的检查范围包括B-r01 加载、眼口与头发、歌唱播控、旧资料恢复和本地语音。组件可用性取决于设备和安装环境。在线模型、第三方曲库、计费与用户本人的麦克风效果需在相应环境单独验证。

本项目在以下本机环境中开发与测试：

| 项目 | 配置 |
| --- | --- |
| 操作系统 | Windows 11 x64 |
| DeepSeek Harness | Windows 桌面版 `0.2.1-rc.2` |
| 处理器 | Intel Core i9-14900HX |
| 内存 | 16 GB |
| 语言 | JavaScript（Node.js 24.22.1）；可选语音模块使用 Python 3.11 |

---

<a id="sec63"></a>

### 6.3. 后续规划 [⌃](#top)

下一步将优先整理角色预览、语音输入诊断和歌唱版本管理。

后续将围绕已有模块继续完善：

- **模型后端**：增加会话适配，延续现有交流、工具、问题与用量接口。
- **功能适配**：增加角色对其他程序的信息获取与反馈能力。

---

<a id="sec64"></a>

### 6.4. 使用与授权说明 [⌃](#top)

Cute-Partner 项目原创代码采用 **[MIT License](LICENSE)**。

© 2026 Suzuran0y
