<a id="top"></a>

<div align="center">
  <img src="apps/desktop/assets/character-icon.png" width="256" alt="Cute-Partner app icon">
  <h1>Cute-Partner</h1>
  <p><strong>A hand with your work, a song for your break.</strong></p>

[![Version](https://img.shields.io/badge/version-1.1.0-black)](CHANGELOG.md)
[![Live2D](https://img.shields.io/badge/Live2D-Cubism-FF6699)](#sec54)
[![SQLite](https://img.shields.io/badge/memory-SQLite-003B57)](#sec22)
[![Harness](https://img.shields.io/badge/DeepSeek-%20Harness-536DFE)](#sec12)
[![Codex](https://img.shields.io/badge/OpenAI-Codex-27272A)](docs/codex-pet_EN.md)

[🇺🇸 English](README.md) | [🇨🇳 中文](README_CN.md)<br>
🚀 Latest Update (ongoing): [v1.1.0 — 2026-12-19](https://github.com/suzuran0y/Cute-Partner/issues/1)

</div>

---

**A Live2D companion for your Windows desktop.** Chat with 哦鲸鲸, save a memory or ask her to sort through your notes. When you take a break, pick a song for her to sing.

<table align="center">
  <tr>
    <td align="center" width="50%"><img src="docs/media/b-r01-pointer.gif" alt="Her eyes and head follow the pointer as it circles her. She blinks and swishes her tail." width="252"></td>
    <td align="center" width="50%"><img src="docs/media/character-codex-pet.gif" alt="Codex pet jumping" width="252"></td>
  </tr>
  <tr>
    <td align="center"><em>Figure 1 – Live2D character</em></td>
    <td align="center"><em>Figure 2 – Codex pet</em></td>
  </tr>
</table>

---

## Contents

- [1. Project Overview](#sec1)
  - [1.1. Purpose](#sec11)
  - [1.2. Architecture](#sec12)
  - [1.3. Use Cases](#sec13)
- [2. Features](#sec2)
  - [2.1. Character Design](#sec21)
  - [2.2. Persona and Memory](#sec22)
  - [2.3. Projects and Tasks](#sec23)
  - [2.4. Structured Interaction](#sec24)
  - [2.5. Personal Data](#sec25)
  - [2.6. Food Budget](#sec26)
  - [2.7. Voice](#sec27)
  - [2.8. Singing](#sec28)
- [3. Installation](#sec3)
  - [3.1. Project Structure](#sec31)
  - [3.2. Prerequisites](#sec32)
  - [3.3. Base Installation](#sec33)
  - [3.4. Optional Voice Components](#sec34)
  - [3.5. Singing components](#sec35)
- [4. Using Cute-Partner](#sec4)
  - [4.1. Your First Conversation](#sec41)
  - [4.2. Character Interface](#sec42)
  - [4.3. Notebook Guide](#sec43)
  - [4.4. Reading and Answering](#sec44)
  - [4.5. Export, Restore, and Reset](#sec45)
- [5. Development and Extension](#sec5)
  - [5.1. Host and UI Interfaces](#sec51)
  - [5.2. Model, Tool, and Question Interfaces](#sec52)
  - [5.3. Persona, Memory, and Data Interfaces](#sec53)
  - [5.4. Character Rendering and Motion Interfaces](#sec54)
  - [5.5. Speech Recognition and Synthesis Interfaces](#sec55)
  - [5.6. Configuration and Harness Integration](#sec56)
- [6. Project Information](#sec6)
  - [6.1. Version](#sec61)
  - [6.2. Test Environment](#sec62)
  - [6.3. Future Plans](#sec63)
  - [6.4. License](#sec64)

---

<a id="sec1"></a>

## 1. Project Overview [⌃](#top)

Cute-Partner combines a Live2D desktop character, voice, and persistent memory on Windows. It supports conversation and task execution.

The character window displays short replies, progress, and approval requests. The reader retains the full conversation and results. The Notebook manages the persona, user data, and permissions.

---

<a id="sec11"></a>

### 1.1. Purpose [⌃](#top)

Cute-Partner supports both companionship and practical collaboration. The character provides the interaction you see and use; the model understands requests, generates replies, and uses tools to help complete tasks.

```text
Cute-Partner
      │
      ├── Character: conversation, progress, and results
      │     ├── Companionship: Live2D animation, gaze, and reactions
      │     ├── Communication: text, cloud bubbles, full replies, optional voice
      │     ├── Decisions: questions, choices, proposed changes, and approvals
      │     └── Personal data: persona, memory, projects, revisions, and usage
      │
      └── Model: understanding, replies, and tasks
            ├── Conversation: persona and relevant saved memories
            ├── Organization: proposed persona edits, preferences, and project notes
            ├── Collaboration: planning, questions, and available tools
            └── Feedback: replies, questions, and tool progress sent to the character
```

The desktop application connects the two sides. It saves data, checks permissions, coordinates tools, and handles stopping. Proposed edits and task results are confirmed, saved, or checked according to the relevant rules before being presented through the character.

---

<a id="sec12"></a>

### 1.2. Architecture [⌃](#top)

The project has three layers: **character interaction**, **desktop application**, and **backend runtime**. They handle the conversation interface, local services, and model sessions with tools, respectively.

```text
┌──────────────────────────────────────────────────────────────────┐
│                      Character interaction                       │
│                                                                  │
│  Text / voice → Read replies → Answer / Approve / Stop           │
└────────────────────────────────┬─────────────────────────────────┘
                                 │ Controlled preload IPC
                                 ▼
┌──────────────────────────────────────────────────────────────────┐
│                       Desktop application                        │
│                       Cute-Partner (Electron)                    │
│                                                                  │
│  Sessions ── Questions and tool state ── Permissions             │
│      ├── Persona / SQLite memory / Projects                      │
│      ├── Local recognition / Natural speech (optional)           │
│      └── Character events → Live2D parameter drivers             │
└────────────────────────────────┬─────────────────────────────────┘
                                 │ Independent backend session
                                 ▼
┌──────────────────────────────────────────────────────────────────┐
│                         Backend runtime                          │
│                  DeepSeek Harness and model services             │
│                                                                  │
│  Replies · Tool calls · Structured questions · Usage reports     │
└──────────────────────────────────────────────────────────────────┘
```

The design is modular. The base application provides character rendering, memory, projects, and personal data management. Local speech recognition and natural speech resources can be added as needed.

Cute-Partner uses DeepSeek Harness for model sessions and tool calls. Display and pointer interactions work without an account. For chat and tasks, see [3.2.4. Configure Harness](#sec324).

Developers can extend character resources, speech, tools, or model adapters along the existing module boundaries. Source entry points and interfaces are covered in [5. Development and Extension](#sec5).

---

<a id="sec13"></a>

### 1.3. Use Cases [⌃](#top)

The desktop application supports personal conversations and work sessions.

<table>
<tr>
<th width="50%">Everyday company</th>
<th width="50%">Work assistant</th>
</tr>
<tr>
<td align="center" valign="top"><img src="docs/media/scenario-companionship.png" alt="Scene illustration: the character reading with a cup of tea" width="300"><br><em>Figure 3 – Everyday conversation</em></td>
<td align="center" valign="top"><img src="docs/media/scenario-work-assistant.png" alt="Scene illustration: the character helping at a computer" width="300"><br><em>Figure 4 – Work assistance</em></td>
</tr>
<tr>
<td valign="top">
<p><strong>Conversation and personalization</strong></p>
<p>Replies take the saved persona and relevant memories into account. The cloud displays a summary and the reader shows the full response.</p>
<p>Text input is available by default. Optional speech components support microphone input and spoken replies.</p>
</td>
<td valign="top">
<p><strong>Task execution and approvals</strong></p>
<p>The character can organize files, draft content, and run tasks within the selected scope. The interface displays questions and requests for approval. Users can interrupt a task or review the output.</p>
<p>Project drawers retain plans, decisions, and pending actions across sessions.</p>
</td>
</tr>
</table>

For the interface and controls, see [2. Features](#sec2) and [4. Using Cute-Partner](#sec4).

---

<a id="sec2"></a>

## 2. Features [⌃](#top)

Cute-Partner connects agent conversations and tools to a desktop character, bringing conversation, memory, and task progress into one experience. Text interaction, character rendering, memory, and personal data management form the base application; natural speech and custom voices are optional components.

This chapter explains how the character reacts, remembers information, and helps with work; how model output becomes interface content; and how personal data, usage, and optional voice features fit together.

---

<a id="sec21"></a><a id="sec211"></a>

### 2.1. Character Design [⌃](#top)

The design of 哦鲸鲸 draws on DeepSeek-chan, a personification of the DeepSeek whale. A pair of fins peeks through her violet-blue curls, and the blue whale on her white apron echoes the shape of her tail.

| Interaction | Windows companion (Live2D · B-r01) |
| --- | --- |
| Idle | She breathes gently, blinks and swishes her tail from time to time. Her fins and the tuft of hair on her head move independently. |
| Moving the pointer | Her eyes follow the pointer first, then her head turns. Her brows and cheeks shift with the turn, and her bangs settle after her head stops moving. |
| Tapping the character | Tapping her face brings a smile to her lips and slightly narrows her eyes. Tapping either fin or her tail moves only that part. |
| Speaking and singing | The corners of her mouth relax as she speaks, and her mouth opens wider as her voice grows louder. When she sings, her lips follow the vocals and she sways to the beat. |

The [Codex pet](docs/codex-pet_EN.md) loads separately and uses short animations to show when it is waiting for input, working or reviewing results.

<a id="sec212"></a>

<table align="center">
  <tr><th width="50%">1.0.1 · Original</th><th width="50%">1.1.0 · B-r01</th></tr>
  <tr>
    <td align="center"><img src="docs/media/character-pointer.gif" alt="The original character following the pointer" width="240"></td>
    <td align="center"><img src="docs/media/character-motion.gif" alt="B-r01 responding to a tap on the face, each ear fin and the tail" width="252"></td>
  </tr>
  <tr>
    <td align="center"><em>Figure 5 – Pointer tracking in version 1.0.1</em></td>
    <td align="center"><em>Figure 6 – Face, fin, and tail reactions in B-r01</em></td>
  </tr>
</table>

<a id="sec22"></a>

### 2.2. Persona and Memory [⌃](#top)

The **persona** describes the character's personality, habits, and background. You can write it yourself or import a text document. **Memory** stores information worth keeping for later. It starts empty, grows through conversation, and can also receive imported records through the settings interface.

Both are saved locally. During conversation, the application selects information relevant to the current scope and provides it to the model. The model can propose edits or organization, which the application processes with confirmation, source, and revision tracking.

```text
Information from conversation
    ├── Interaction and expression preferences → Persona
    ├── Explicit requests to remember → Save the original wording → Organize its scope
    └── Model-organized notes → Save routine changes; confirm conflicts or important edits
                              → Retrieve within scope in later conversations
```

#### 2.2.1. Interaction Preferences and Persona Revisions

<table>
<tr>
<td width="55%" align="center" valign="middle"><img src="docs/media/character-feedback-rounded.svg" alt="Character feedback about an update to her interaction preferences" width="260"><br><em>Figure 7 – Feedback on a persona revision</em></td>
<td width="45%" valign="top">
<p><strong>Persona revisions</strong></p>
<p>Preferences such as “Give the conclusion first, then the details” can be entered directly in the Notebook or proposed during a conversation.</p>
<p>The application displays a comparison before saving a proposed revision. Habits → 慢慢认识她 lists the current text, sources, and revision history, with an option to reverse a change.</p>
</td>
</tr>
</table>

#### 2.2.2. Your Information and Preferences

**Memory classification and corrections**

For example, “请记住：我喜欢清淡口味。” means “Please remember: I prefer lightly seasoned food.” An explicit memory request first saves the original wording, then organizes it. Personal information and preferences go under About You (关于你); information about a particular project can be placed in that project's drawer.

Entries retain sources and revisions so you can check what was saved and where it came from. You can correct, move, or forget an entry as its content or scope changes.

Memory continues to be organized through conversation. Routine classification happens automatically; conflicts and important changes are brought back to you for confirmation. Later conversations retrieve relevant memories around the current topic and project, helping preferences, plans, and decisions carry forward.

<a id="sec23"></a>

### 2.3. Projects and Tasks [⌃](#top)

A **project** groups related information, decisions, and pending actions under one goal. A **task** is an individual request. One project can contain multiple tasks across sessions.

#### 2.3.1. Projects: Keeping an Ongoing Goal

**Project drawers** retain plans, decisions, and pending actions for a specific goal.

For a photo album, a single drawer can retain selection criteria, the list of ten selected photos, and the current layout decisions.

Projects organize information. Creating a drawer does not grant additional file permissions.

#### 2.3.2. Tasks: From Request to Report

The user specifies the goal, working scope, and directory. The character requests any missing information or approvals, runs the relevant tools, checks the output, and reports the results.

```text
Choose scope and directory → Give a task → Answer / Approve
    → Execute tools → Check results → Character reports back
```

For a directory inventory, the user specifies the file scope and output format. The character returns the list and a summary. The project can retain the decisions for future requests.

<a id="sec24"></a>

### 2.4. Structured Interaction [⌃](#top)

A single turn may contain a short spoken response, a detailed result, and several questions. Cute-Partner sends each part to the right place, keeping brief exchanges light and longer information easy to read.

```text
Backend output
    ├── Reply
    │     ├── Short spoken text → Cloud → Optional speech → Audio-driven mouth movement
    │     └── Detailed body     → Conversation reader and history
    ├── Structured questions   → Single / Multiple / Other / Several questions → Answers
    ├── Approval requests      → Show operation → Your decision → Continue
    └── Tool events            → Progress / Results / Stop → UI and character state
```

#### 2.4.1. Spoken Text and Detailed Content

Replies organize spoken text and detailed content separately. A short response suitable for speech goes in `<voice>`; detailed lists, steps, or code go in `<body>`:

```xml
<voice>I'll make a list first and ask when I need your decision.</voice>
<body>Keep detailed explanations, lists, code, or results here for full reading.</body>
```

The cloud bubble receives the short spoken text. When voice output is enabled, the selected speech engine reads it aloud. The detailed body appears in the conversation reader for reading, copying, and review. Text and audio follow their own timing, while mouth movement follows the audio that is actually playing.

#### 2.4.2. Questions, Approvals, and Tool Results

Question requests become interactive controls supporting single choice, multiple choice, Other, and several questions in one batch. The cloud and reader share the same draft; typed and spoken answers can both feed into the current question.

Approvals, tool progress, and results return through their own events. A task can move naturally from a question to a decision, execution, and a report. You can review progress or request a stop along the way.

<a id="sec25"></a>

### 2.5. Personal Data [⌃](#top)

Your local personal data includes the persona and preferences, memories and projects, chat and question history, usage records, and completed custom voices. Export it as a `.cpbackup` file, preview a backup before restoring it, or move it to a compatible application instance.

```text
                    ┌── Export → .cpbackup → Keep / Transfer
Local personal data ├── Restore → Preview → Confirm replacement
                    └── Reset → Keep a recovery copy → Start again
```

Export saves the personal dataset together; restore replaces the current dataset with the backup. Account credentials, installed environments, downloaded resource packs, and files in your work projects are managed separately and are not included.

<a id="sec26"></a>

### 2.6. Food Budget [⌃](#top)

The Food Budget page displays the account balance and application usage over the last 24 hours. The chart supports hourly cost and token counts. The interface labels tokens as 米粒.

| Information | Meaning |
| --- | --- |
| Remaining food budget | Queries your account balance through DeepSeek's `GET https://api.deepseek.com/user/balance` endpoint |
| Last 24 hours | Summarizes usage reported to this application over the past 24 hours, as tokens or estimated cost |
| Hourly cost | Splits the past 24 hours into 24 bars; switching to the rice view shows hourly token usage instead |
| Budget Guard | Checks the balance before sending and during tasks; reaching your reserve threshold pauses model calls and shows a reminder |

Usage comes from Harness session reports. Cost is estimated using the application's pricing configuration. You can refresh the balance and inspect hourly details; the provider's bill determines the actual charge.

<a id="sec27"></a>

### 2.7. Voice [⌃](#top)

<table>
<tr>
<td width="52%" align="center" valign="middle"><img src="docs/media/notebook-voice-rounded.svg" alt="Notebook voice page: voice, volume, rate, style, and preview" width="430"><br><em>Figure 8 – Voice settings</em></td>
<td width="48%" valign="top">
<p><strong>Voice input and playback</strong></p>
<p>The speech module supports microphone input, speech synthesis, and synchronized mouth movements. Recognized text can be used for messages and answers.</p>
<p>On the Voice (语音) page, choose a Windows voice or a bundled/custom voice, adjust volume, rate, and expression style, then preview or stop playback. Natural speech also offers “Speak sooner” (早点开口), playing audio while synthesis continues.</p>
<p>Text conversations do not require speech components.</p>
</td>
</tr>
</table>

#### 2.7.1. Voice Components

| Component | Purpose |
| --- | --- |
| Windows system speech | Uses locally installed voices to read short spoken replies |
| Local speech recognition | Turns microphone input into chat text or question answers |
| CosyVoice3 natural speech | Generates speech with bundled or custom voices and expression styles |

Windows voices can be selected directly in the Notebook. Prepare recognition and natural speech separately as needed. See [3.4. Optional Voice Components](#sec34); once installed, voice selection, voice creation, and previews share the same page.

#### 2.7.2. Text to Speech

The same spoken reply can use either local speech route, joining the same playback and character animation path:

```text
               ┌── Windows speech → Installed voice / Rate ──────┐
Spoken reply ──┤                                                  ├── Playback / Stop → Mouth movement
               └── CosyVoice3 → Bundled or custom voice / Style ──┘
```

| Route | Experience |
| --- | --- |
| Windows system speech | Lightweight, quick to respond, and low in resource use; voice and intonation are more fixed and mechanical |
| CosyVoice3 natural speech | Supports custom voices and more natural expression, with additional model, GPU memory, and generation requirements |

CosyVoice3's **Speak sooner** option generates and plays audio in chunks at the default rate. Changing the rate uses whole-sentence synthesis. Chunk transitions may introduce pauses; enable or disable the option to suit your listening preference.

#### 2.7.3. Custom Voices

CosyVoice3 extracts voice conditioning from reference audio and its transcript. Once created, the application saves the reference and feature data for reuse. You can then choose the voice and apply styles such as Natural, Soft, or Happy.

```text
Reference audio (3–30 seconds) + Matching transcript
    → Check format, duration, and usable speech
    → Prepare standard reference audio and extract voice features
    → Save to voice list → Choose voice and style → Generate and preview new lines
```

Clear recordings and accurate transcripts help preserve the voice's characteristics. For the upstream approach and usage, see the [CosyVoice repository](https://github.com/QwenAudio/CosyVoice).

<table>
<tr>
<td width="55%" valign="middle">
<p><strong>The same line, spoken through the two routes:</strong></p>
<p>Sample text: <code>La la la, la la la.</code></p>
<p><strong>Windows system speech</strong><br>Microsoft Huihui Desktop<br><a href="docs/media/voice-lalala-windows.wav">Listen to WAV</a></p>
<p><strong>CosyVoice3 natural speech</strong><br>Bundled voice · Natural style<br><a href="docs/media/voice-lalala-natural.wav">Listen to WAV</a></p>
<p>Both audio samples were generated locally. The animation shows lip sync with the natural speech sample.</p>
</td>
<td width="45%" align="center" valign="middle"><img src="docs/media/character-speaking.gif" alt="Character mouth movement following natural speech playback" width="240"><br><em>Figure 9 – Lip sync with natural speech</em></td>
</tr>
</table>

---

<a id="sec28"></a>

### 2.8. Singing [⌃](#top)

The singing module supports three playback modes in a shared library.

| Mode | Audio | Character response |
| --- | --- | --- |
| Original (点播原曲) | The original recording, including its vocals and accompaniment | Motion follows the rhythm without lip sync to the original singer. |
| Singing (唱歌) | The character’s voice with an optional backing track and adjustable mix | The vocal drives mouth movement and the rhythm drives body motion. |
| Humming (哼唱) | An unaccompanied version in the selected character voice | Mouth movement follows the isolated vocal. This version also supports short idle performances. |

Rehearsal supports passage selection, pitch adjustment, and separate vocal and backing levels. Full-length singing and humming versions can be saved separately. When idle invitations are enabled, the character requests confirmation before starting an invited performance.

The first 110 seconds of the saved performance of 《超兽武装》 show the transition from the instrumental introduction to synchronized vocals and movement.

<p align="center">
  <a href="docs/media/singing-chaoshou.mp4"><img src="docs/media/singing-preview.png" alt="Play the character’s performance of 超兽武装" width="286"></a><br>
  <em>Figure 10 – Character performance of 《超兽武装》</em><br>
  <a href="docs/media/singing-chaoshou.mp4">▶ Play video</a> &nbsp; 00:00–01:50 · MP4
</p>

For the complete workflow, see [4.3.6. Library and practice](#perform).

<a id="sec3"></a>

## 3. Installation [⌃](#top)

Start with [3.2.1. Download for Windows](#sec321). If the ZIP is already extracted, continue to [3.2.4. Configure Harness](#sec324) for chat. Back up existing data using [3.2.3. Version Updates](#upgrade) before updating.

<a id="sec31"></a>

### 3.1. Project Structure [⌃](#top)

The tree below describes the source repository. The Windows ZIP includes the desktop runtime and carries only the README and license in the plugin directory.

```text
Cute-Partner/
    │
    ├── apps/desktop/                # Desktop application
    │   ├── main.cjs                 # Windows, service composition, and lifecycle
    │   ├── preload.cjs              # UI-to-host interface
    │   ├── server.cjs               # Local service and character resource access
    │   ├── launch.ps1               # Background launcher for the desktop shortcut
    │   ├── package.json             # Desktop dependencies and scripts
    │   ├── pnpm-lock.yaml           # Locked dependency versions
    │   ├── pnpm-workspace.yaml      # Desktop dependency installation settings
    │   ├── model-service.config.json # Model and call limits
    │   ├── lib/                     # Chat, memory, tools, speech, and data
    │   ├── ui/                      # Character, cloud, reader, and Notebook
    │   ├── assets/                  # Icons and bundled voice presets
    │   ├── optional-modules/        # Optional voice adapters
    │   └── tools/                   # Startup and component preparation
    │
    ├── characters/default/          # Default character: 哦鲸鲸
    │   ├── character.json           # Character ID and display name
    │   ├── parameter-contract.json  # Parameter contract
    │   ├── actions.json             # Action definitions
    │   ├── model/                   # Model, textures, motions, and expressions
    │   ├── preview.png              # Static preview
    │   └── web/                     # Character drivers, SDK, and Core
    │
    ├── Start-Cute-Partner.cmd           # Windows ZIP launcher
    ├── integrations/harness/        # Harness integration entry
    ├── tools/                       # Setup, component installation, and release tools
    │   ├── doctor.cjs               # Base environment checks
    │   ├── install-voice.ps1        # Optional natural speech installer
    │   ├── check-release.cjs        # Git upload candidate checks
    │   ├── release-resources.json   # Public resource sizes and hashes
    │   ├── build-market-index.cjs   # Harness integration index builder
    │   └── build-windows-release.cjs # Windows base application packager
    ├── docs/media/                  # Documentation images, GIFs, and audio
    ├── .gitignore                   # Excludes dependencies, personal data, and downloads
    ├── package.json                 # Project commands
    ├── pnpm-workspace.yaml          # Root script configuration
    ├── product.json                 # Product name, version, and default character
    ├── README_CN.md                 # Chinese documentation
    ├── README.md                 # English documentation
    └── LICENSE                      # MIT License
```

<a id="sec32"></a>

### 3.2. Prerequisites [⌃](#top)

Windows x64 users can download the ZIP directly. Both installation methods use the same package, including Electron and B-r01. Choose one method. Before migrating personal data, see [3.2.3. Version Updates](#upgrade).

| Goal | Steps |
| --- | --- |
| Display, tracking, tap reactions, dragging, and scaling | Extract and launch the ZIP as described in [3.2.1. Download for Windows](#sec321). |
| Chat, tasks, and AI-assisted rehearsal | Follow [3.2.4. Configure Harness](#sec324) after installing the base application. The Cute-Partner plugin is optional. |
| Check, install, or launch the character from Harness | Complete [3.2.4. Configure Harness](#sec324), then add the index in [3.2.2. Install from the Harness Plugin Market](#sec322). Existing ZIP installations can be reused. |

Windows system speech is available immediately. Microphone input requires the Harness desktop app and local recognition resources. See [3.4. Optional Voice Components](#sec34). Local playback and manual rehearsal work without a chat model. For audio tools and voice models, see [3.5. Singing components](#sec35).

<a id="sec321"></a>

#### 3.2.1. Download for Windows

1. Open **Assets** on [GitHub Releases](https://github.com/suzuran0y/Cute-Partner/releases). Download `Cute-Partner-1.1.0-win-x64.zip` and `release.json` from the same release. The automatic **Source code** archives contain source files only.
2. Open PowerShell in the download folder and compare the output below with `sha256` in `release.json`.

   ```powershell
   Get-FileHash -Algorithm SHA256 .\Cute-Partner-1.1.0-win-x64.zip
   ```

3. Extract the entire ZIP into a new writable folder. Double-click **Start-Cute-Partner.cmd** at the root. Launching the character requires no separate Node.js, pnpm, or Harness installation.
4. The first successful launch creates an 哦鲸鲸 desktop shortcut. Only the character appears at startup. Right-click the character and select 记小本本 or double-click the tray icon to open settings.
5. For chat, continue to [3.2.4. Configure Harness](#sec324). Local interaction is ready. Closing settings keeps the character on the desktop. Right-click and select 睡觉去吧 to quit completely.

<a id="sec322"></a>

#### 3.2.2. Install from the Harness Plugin Market

**Compatibility**　The plugin checks, installs, and launches the desktop app from Harness. The v1.1.0 plugin requires Harness `0.2.1-rc.2`. For a different version or a missing Discover tab, use [3.2.1. Download for Windows](#sec321). Verify the model connection separately using [3.2.4. Configure Harness](#sec324).

1. Open **Plugins → Experimental plugins → More** in Harness and enable **Custom plugin markets**. [This version](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.1-rc.2/packages/experimental/plugin-market-bundle/README.md) disables the market by default. Discover shows only the indexes added by the user.
2. Select **Plugins → Discover → Add index source**. If an index is already configured, manage sources from the market menu. Enter the following address under **Index URL**. This index points to v1.1.0.

   ```text
   https://raw.githubusercontent.com/suzuran0y/Cute-Partner/v1.1.0/integrations/harness/market-index.json
   ```

3. Select **Cute-Partner** and search for **可爱的助手 · Cute-Partner** (`dsh-cute-partner`). Verify the repository `suzuran0y/Cute-Partner` and version `1.1.0`, then install and enable the plugin. The base application requires separate confirmation.
4. In a Harness session with a working model, send the following request.

   > Check whether Cute-Partner is installed. If it is, launch it. Otherwise, show the download size and destination. Wait for my approval before installing and launching it.

5. On approval, the plugin downloads the GitHub Release ZIP, verifies its size and SHA-256, and installs it in a versioned folder under `%LOCALAPPDATA%\CutePartner`. Start a new conversation in the character window. The character uses an independent session. Removing the plugin preserves the application and personal data.

**Reuse an extracted ZIP**　Skip this section if you only need model access. To launch an existing copy through the plugin, set the Windows user environment variable `CUTE_PARTNER_HOME` to the absolute directory containing `product.json` and `Start-Cute-Partner.cmd`. Fully restart Harness and request another status check. This variable points to Cute-Partner. See [5.6. Configuration and Harness Integration](#sec56).

<a id="upgrade"></a>

#### 3.2.3. Version Updates

To update from 1.0.1 to 1.1.0, migrate personal data into a separate installation.

1. In 1.0.1, open Habits → 把小本本收好 and export a `.cpbackup` outside the application. Finish tasks, recording and playback. Quit from the tray. Keep the old folder and backup.
   - If 1.0.1 reports that SQLite cannot open the file, try a short writable backup path. If needed, exit and copy the complete old installation including hidden runtime data to a shorter path. Export from the copy and verify the preview before migration.
2. Install separately and check the new default character. In the same data section choose 载入备份, review the preview, type 载入备份 and confirm. Restoration replaces managed data in the destination. Wait for restart.
3. Check memory drawers, chat history, permissions, shortcuts, budget, scale and placement. The app uses B-r01 and ignores previous appearance settings.
4. Recheck optional speech components. The backup excludes those components, the song library, training files and third-party logins. Keep imported music separately. For rollback, quit the new app and use the original directory and its original backup. Avoid loading a newer backup into the older app.

<a id="sec324"></a>

#### 3.2.4. Configure Harness

**The ZIP connects directly to the installed Harness runtime.** The application opens an independent local session. There is no need to import the ZIP, install a plugin, or copy conversation history. Version 1.1.0 uses the official DeepSeek provider. The character has no settings for third-party API URLs or keys.

1. Get **DeepSeek Harness for Windows** from the [official download page](https://www.deepseek.com/en/download/). Install and open the desktop application. The character relies on components bundled with the desktop build. A standalone Web UI or CLI is insufficient.
2. Prepare an API key and available credit on the [DeepSeek Platform](https://platform.deepseek.com/). In Harness, open **Settings → Models** and save the key under the official DeepSeek provider. Keep the key out of chat messages, project files, and issue reports.
3. Select a DeepSeek model in Harness and send a test message. If the character is running, right-click it, select 睡觉去吧, and launch it again from `Start-Cute-Partner.cmd` or the desktop shortcut.
4. Send a text message from the character as described in [4.1. Your First Conversation](#sec41). A response in 和她聊聊 confirms the connection. Model requests consume account credit.

| Symptom | Check |
| --- | --- |
| The character appears but Harness is missing | Confirm that the desktop app is installed for the same Windows user. For a custom path, see [3.3.3. Custom Harness Location](#sec333). |
| Missing credentials or authentication failure | Check the official provider’s key, credit, and network. Test in Harness before retrying in the character window. |
| Harness responds but the character cannot open a session | Check the Windows user and credential directory. Record the error and Harness version. The tested baseline is `0.2.1-rc.2`. Bundled interfaces may differ in other versions. |
| No plugin listing or the Install button is disabled | Check the index URL, GitHub access, and plugin version requirements. The ZIP works independently of the market. |

<a id="sec325"></a>

#### 3.2.5. Tools for Source Installations

Install Node.js 24 on Windows x64 before running from source or installing optional components from the command line. Install Git if you plan to clone the repository or install natural speech.

1. Open PowerShell. If pnpm is missing, run the following command.

   ```powershell
   npm install -g pnpm@11.25.0
   ```

2. Check the Node.js and pnpm versions.

   ```powershell
   node --version
   pnpm --version
   ```

3. To run from source, follow [3.3.1. Prepare the Environment](#sec331) to install the desktop dependencies, including Electron 44.8.0.

<a id="sec326"></a>

#### 3.2.6. Natural Speech (Optional)

For CosyVoice3, also prepare **Git, Python 3.11, and a working NVIDIA CUDA environment**, with room for models, the Python environment, and download caches. The installer uses the CUDA 12.1 PyTorch route; the voice model files total approximately 5.43 GB.

For text or Windows system speech, continue directly with the base installation. Recognition and natural speech setup are covered in [3.4. Optional Voice Components](#sec34).

<a id="sec33"></a>

### 3.3. Base Installation [⌃](#top)

This section covers source installations. After installing the ZIP or using the plugin, continue to [4. Using Cute-Partner](#sec4). Run the following commands in PowerShell from the repository root containing `package.json`, `product.json`, `apps/`, and `characters/`.

<details>
<summary>Optional assistance from a local agent for source installation</summary>

To ask an agent with local terminal access to set up the project, give it the project directory and copy the instructions below. Replace the directory placeholder with your actual path:

```text
Please set up Cute-Partner. Project root: <enter the local project root>.

First read README.md, Chapter 3, "Installation". Check Windows, Node.js,
pnpm, Harness, and the default character resources. Follow 3.2 "Prerequisites"
and 3.3 "Base Installation" to complete the base setup.
I authorize installation of the dependencies required for the base application.
Preserve existing settings and personal data.

Voice components are outside this default installation. First get the character
display and text conversation working. If I separately request local speech
recognition or CosyVoice3, read 3.4 "Optional Voice Components", confirm which
components I want, and prepare their models and environments as described there.

Run pnpm run doctor to check the base files, then pnpm start to launch.
After the character first loads successfully, the app creates a desktop shortcut
named "哦鲸鲸" automatically. Help me send a short greeting to confirm a reply;
this uses my DeepSeek API credit.
I will configure the account and API key in Harness locally; I do not need to
send you my key. Locate and fix problems, then report the outcome and any steps
that still require my interaction.
```

</details>

<a id="sec331"></a>

#### 3.3.1. Prepare the Environment

- Get the source and resources

Extract the source package to a fixed location or clone the repository with Git, then open PowerShell at the repository root. The default model, textures, motions, expressions, icons, static preview, and matching Cubism Core are included in their respective directories.

```text
characters/default/
    ├── model/                         # Model, textures, motions, and expressions
    ├── preview.png                    # Static preview
    └── web/sdk/live2dcubismcore.min.js # Matching Core, about 223 KiB
```

- Install desktop dependencies

From the repository root, run:

```powershell
pnpm --dir apps/desktop install --frozen-lockfile
```

This installs the locked desktop dependencies and prepares the fixed Electron version. Character resources, icons, voice presets, and small runtime helpers come with the source; the installation command obtains Electron.

If `pnpm run doctor` still reports Electron as missing after installation, run its download script:

```powershell
node apps/desktop/node_modules/electron/install.js
```

<a id="sec332"></a>

#### 3.3.2. Startup Check

Check the base files first:

```powershell
pnpm run doctor
```

`doctor` reports `[present]` or `[missing]` for Node, Electron, Harness, the saved credentials file, character model, Core, icons, and preview. The Harness and credential checks are optional for local display. The presence of a credential file does not verify the key.

Once ready, launch from the repository root:

```powershell
pnpm start
```

<p>After the character first loads successfully, the application automatically creates a desktop shortcut named <strong>哦鲸鲸</strong> with the character icon. Double-click it for future launches, without opening a terminal.</p>
<p>If you move the project folder, run <code>pnpm start</code> once from the new location. The application updates the shortcut it created. If another shortcut already uses that name, a number is appended.</p>

Confirm that only the character is visible at startup. Right-click the character and open 记小本本 to check the display settings.

To verify chat, complete [3.2.4. Configure Harness](#sec324) and send a test message as described in [4.1. Your First Conversation](#sec41). Model requests consume account credit.

<a id="sec333"></a>

#### 3.3.3. Custom Harness Location

By default, Cute-Partner checks `%LOCALAPPDATA%\Programs\DeepSeek Harness`. For a custom installation, set `CUTE_PARTNER_HARNESS_DIR` to the directory containing both `DeepSeek Harness.exe` and `resources\app.asar`.

**Windows ZIP**　Quit the character using 睡觉去吧. Open PowerShell in the extracted folder. Replace the sample directory below with your actual installation path.

```powershell
$env:CUTE_PARTNER_HARNESS_DIR = 'D:\Apps\DeepSeek Harness'
Test-Path -LiteralPath "$env:CUTE_PARTNER_HARNESS_DIR\DeepSeek Harness.exe"
Test-Path -LiteralPath "$env:CUTE_PARTNER_HARNESS_DIR\resources\app.asar"
```

If both checks return `True`, run `.\Start-Cute-Partner.cmd` in the same window. The checks establish file presence only. Verify chat using [4.1. Your First Conversation](#sec41).

**Desktop shortcut**　The temporary variable applies to the current PowerShell session and its child processes. For persistent use, save it as a Windows user environment variable and sign out and back in.

**Source checkout**　After [3.3.1. Prepare the Environment](#sec331), run `pnpm run doctor` and `pnpm start` in the PowerShell session with the variable set.

<a id="sec34"></a>

### 3.4. Optional Voice Components [⌃](#top)

Windows system speech is available immediately. Local microphone recognition uses the SenseVoice worker in the Harness desktop installation. CosyVoice3 provides natural speech and custom voices. The two optional components can be installed independently.

The following `pnpm` commands also work with the ZIP. Install Node.js 24 and pnpm as described in [3.2.5. Tools for Source Installations](#sec325), then open PowerShell in the application folder containing `package.json`. The packaged character launcher does not need these tools.

#### 3.4.1. Prepare Resources and Environments

**① Local speech recognition**

Install the Windows desktop app in [3.2.4. Configure Harness](#sec324), then run the following command from the application root.

```powershell
pnpm speech:prepare
```

The preparation helper reads the speech resource manifest from your installed Harness version, verifies existing caches first, and obtains the required model, vocabulary, and VAD files. When it prints “本地 SenseVoice 已就绪” (local SenseVoice is ready), proceed with microphone settings.

**② CosyVoice3 natural speech**

See [3.2.6. Natural Speech (Optional)](#sec326) for hardware and software requirements. This command lists the installation location, dependencies, and steps.

```powershell
pnpm voice:plan
```

When the prerequisites and disk space are ready, install:

```powershell
pnpm voice:install
```

The installer prepares fixed source revisions, creates a separate Python venv, installs CUDA PyTorch and locked dependencies, downloads and checks models, and runs dependency, worker, and local synthesis/stop checks. It registers the voice module after those checks pass.

```text
Check environment → Prepare source and venv → Install dependencies and models
    → Validate / Test → Register module
```

Successful preparation and registration are reported in the terminal.

#### 3.4.2. Enable, Preview, or Ask an Agent

Reopen the character after preparing components, then configure them in the Notebook. If you are in text mode, right-click and choose Voice Mode (能说话了) before using microphone input or previews:

| Capability | Setup | Confirmation |
| --- | --- | --- |
| Windows voices | Enable output on Voice (语音), select a local system voice, and preview it | The sample is audible |
| Local recognition | Set the listening key and auto-send on Habits (习惯), switch to voice mode, press the key, and say a short phrase | Recognized text becomes a draft or is sent to the conversation |
| CosyVoice3 | Enable output on Voice (语音), select a bundled voice, and preview it | The module is ready and natural speech plays; adjust styles or create a voice afterward |

Windows voices use resources already installed on the machine. You can start with the first row without running the natural speech installer.

You can also ask an agent with local terminal access to prepare the environment. Give it the repository and use the instructions below, replacing the directory and component choices:

```text
Please prepare optional voice components for Cute-Partner.
Project root: <enter the local repository root>.
Components: <local recognition / CosyVoice3 natural speech / both>.

Read README.md, Chapter 3, "Installation", and the installation scripts first.
Check Node, pnpm, Harness, and character resources. For natural speech, also check
Git, Python 3.11, and NVIDIA/CUDA, then run pnpm voice:plan.
I authorize downloading dependencies and models for the selected components.
Use the project's specified separate directories and venv.

For recognition, use pnpm speech:prepare; for natural speech, pnpm voice:install.
Locate and fix failures while preserving existing environments and personal data.
Tell me clearly if an installation screen, account setting, or terms confirmation
requires my interaction. I will manage accounts and keys locally.

Follow 3.4.2 "Enable, Preview, or Ask an Agent" to verify the setup.
Report component locations, results, and any UI steps I still need to complete.
```

---

<a id="sec35"></a>

### 3.5. Singing components [⌃](#top)

The base application includes the library, player, motion driver, and scripts for source separation and voice conversion. Music files, FFmpeg, Python, and model weights are separate. Singing is disabled by default. See [4.3.6. Library and practice](#perform) for the workflow.

| Goal | What you need |
| --- | --- |
| Audio processing | Verify `ffmpeg -version` or set `CUTE_PARTNER_FFMPEG` to the executable. |
| Character vocals | Follow [3.4. Optional Voice Components](#sec34) for compatible CosyVoice3 and preview a saved character voice. Windows narration alone cannot convert singing. |
| Backing track | Run the following command from the installation folder to install Demucs and verify its weights. For source separation and passage selection, see [4.3.6. Library and practice](#perform). |
| Online sources | Enable only when needed. Account and track permissions depend on the service. Keep logins, downloads and recordings out of source control. |

```powershell
ffmpeg -version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\apps\desktop\optional-modules\singing\install-separation.ps1
```

Restart and try a short excerpt. Separation and conversion use GPU memory and disk space. Check the training page for missing components. Chat, gestures and original playback can run without loading conversion weights.

<a id="sec4"></a>

## 4. Using Cute-Partner [⌃](#top)

This chapter covers the character window, Notebook, reader, and personal data. Local interaction works independently. Conversation and tasks require a model connection.

<a id="sec41"></a>

### 4.1. Your First Conversation [⌃](#top)

For the first launch from the ZIP, double-click **Start-Cute-Partner.cmd**. After that, use the 哦鲸鲸 shortcut. From source, run `pnpm start` at the repository root. Right-click the character and choose 记小本本 to open settings.

Complete [3.2.4. Configure Harness](#sec324) before starting a conversation. New profiles start with empty memories and chat history.

1. **Set the interaction mode.** Select 打字交流 in the character menu. If the entry reads 能说话了, text mode is already active. In Notebook → Habits (记小本本 → 习惯), select Chat Only (只聊聊天) and save. DeepSeek Flash is the default. To change it, open Actions → Conversation model (动作 → 对话模型).
2. **Verify messaging.** Select 读读刚才 and send a test message in the reader (和她聊聊). The cloud displays a summary and the reader displays the full response.
3. **Check saved memories.** Send “Please remember that I prefer an early bedtime.” Check Notebook → Memory → About You (记忆 → 关于你) for the new record.
4. **Set task permissions.** Select a scope and directory under Habits and save the settings. For speech, see [3.4. Optional Voice Components](#sec34).

The initial check is complete when the character is visible, a response arrives, and the new memory is available.

<a id="sec42"></a>

### 4.2. Character Interface [⌃](#top)

The character appears on the desktop with an optional status label above her head. Replies appear in the cloud bubble. Right-click for the menu.

#### 4.2.1. Character Window

<table>
<tr>
<td width="60%" valign="top">
<p>Tapping the face triggers a smile. Both ear fins and the tail respond independently. The hair, bows, and dress do not trigger a smile.</p>
<p>Drag the character to move her, or right-click for the menu. <code>Ctrl+Alt+Shift+P</code> hides or shows her. The application keeps running while hidden; press the shortcut again to bring her back.</p>
<p>Use Notebook → Actions → 角色显示 to resize her, toggle the status above her head or bring her back on screen. Closing the panel leaves her on the desktop.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/b-r01.png" alt="B-r01" width="260"><br><em>Figure 11 – Default B-r01 appearance</em></p>
</td>
</tr>
</table>

#### 4.2.2. The Cloud Bubble

<table>
<tr>
<td width="60%" valign="top">
<p>The cloud is a nearby conversation interface for short replies, listening prompts, and task status. When she needs a decision, it expands into a question card. Choose options or fill in Other (其他), then select Answer Her (回答她). For several questions, fill them in one by one and submit together.</p>
<p>Full Text (全文) opens the reader; <code>×</code> closes the bubble. In text mode, hover over the character and press your listening shortcut to open the text box above her.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/character-cloud.png" alt="Cloud bubble with short reply, full-text link, and close control" width="320"><br><em>Figure 12 – Short reply and full-text link</em></p>
</td>
</tr>
</table>

#### 4.2.3. Context Menu

<table>
<tr>
<td width="60%" valign="top">
<p>Right-click the character for common actions. The tray menu also provides 显示/隐藏角色 to show or hide the character.</p>
<table>
<thead>
<tr>
<th>Menu entry</th>
<th>Action</th>
</tr>
</thead>
<tbody><tr>
<td>Notebook (记小本本)</td>
<td>Opens the Notebook with six pages for Habits, Memory, Voice, Food Budget, Actions, and Singing</td>
</tr>
<tr>
<td>Text / Voice Mode (打字交流 / 能说话了)</td>
<td>Switches the interaction mode; the label names the mode you can switch to</td>
</tr>
<tr>
<td>Read Recent (读读刚才)</td>
<td>Opens the reader for full replies, history, and text input</td>
</tr>
<tr>
<td>Food Budget (伙食费)</td>
<td>Opens balance, usage, and Budget Guard settings</td>
</tr>
<tr>
<td>Singing (唱歌)</td>
<td>Opens the Singing page to enable the module, manage tracks, and rehearse</td>
</tr>
<tr>
<td>Stay Here (过来待着)</td>
<td>Checked means always-on-top; click again to turn it off</td>
</tr>
<tr>
<td>Go to Sleep (睡觉去吧)</td>
<td>Quits the application</td>
</tr>
</tbody></table>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/character-menu-diagram.svg" alt="Seven character menu items, including Singing" width="240"><br><em>Figure 13 – Character context menu</em></p>
</td>
</tr>
</table>

<a id="sec43"></a>

### 4.3. Notebook Guide [⌃](#top)

Choose 记小本本 in the context menu. The notebook now has six pages.

```text
Her Notebook
    ├── Habits      → Persona, listening key, working scope, and backups
    ├── Memory      → About you, projects, topics in progress, and recent changes
    ├── Voice       → Voice selection, playback, and custom voices
    ├── Food Budget → Balance, usage and spending limits
    ├── Actions     → Display, scale, previews, recipes and chat model
    └── Singing     → Library, practice, versions, playback and invitations
```

The `i` controls provide sources, revisions, and additional explanations. Closing the Notebook hides the page while the character stays on the desktop.

#### 4.3.1. Habits

<table>
<tr>
<td width="60%" valign="top">
<p>The Habits page manages the persona, input preferences, permissions, and backups.</p>
<p><strong>Persona and preferences:</strong> Write personality, names, and communication preferences in Her Habits (她的小习惯), or import TXT, Markdown, or JSON through From File (从文件带来), then select Save Settings (保存设置). You can also start from Getting to Know Her (慢慢认识她) or tell her during chat. She shows proposed changes for confirmation. View Current Persona (查看最新设定) and Recent Persona Revisions (最近的设定修订) let you review content and undo the latest change.</p>
<p><strong>Listening and sending:</strong> By default, press and release <code>Ctrl</code> to start listening, then press it again to finish. Remap (重新映射) changes the key. Auto-send (说完就发给她) sends recognized text immediately when enabled; otherwise it stays as a draft for review. Save the settings afterward. Microphone input needs the recognition setup in <a href="#sec34">3.4. Optional Voice Components</a>.</p>
<p><strong>Working together:</strong> Under Where She Can Help (她能帮到哪里), choose Chat Only (只聊聊天), Files and Code (一起处理文件和代码), or Computer and Other Apps (帮我操作电脑与其他应用). For file work, choose a directory under 一起做事的地方 and save. The new scope applies to a new conversation. File mode works around that directory; computer mode can reach other directories and applications available to your Windows user. Pending decisions are shown for approval, and Pause for Now (先停一下) requests a stop.</p>
<p>The backup section (把小本本收好) provides export, restore, and reset. See <a href="#sec45">4.5. Export, Restore, and Reset</a>.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-habits-rounded.svg" alt="Habits page with persona, listening, and working-scope settings" width="320"><br><em>Figure 14 – Notebook preferences</em></p>
</td>
</tr>
</table>

#### 4.3.2. Memory

<table>
<tr>
<td width="60%" valign="top">
<p><strong>About You (关于你)</strong> turns important information from conversation into records you can browse and adjust:</p>
<table>
<thead>
<tr>
<th>Entry</th>
<th>What you can do</th>
</tr>
</thead>
<tbody><tr>
<td>About You (关于你)</td>
<td>Review preferences, information, and agreements; correct, move, mark as core, or forget</td>
</tr>
<tr>
<td>Projects (各件事)</td>
<td>Choose a project drawer and review its plans, decisions, and to-dos</td>
</tr>
<tr>
<td>Topics in Progress (还在聊的事)</td>
<td>Review topics still being discussed or waiting to be organized</td>
</tr>
<tr>
<td>Recent Changes (最近整理)</td>
<td>Review recent classification and edits, including changes available to undo</td>
</tr>
</tbody></table>
<p>Select <code>i</code> beside a record to review its source and previous versions. Entries can be corrected, moved between drawers, or removed.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-memory-rounded.svg" alt="Memory entries, sources, and correction controls under About You" width="320"><br><em>Figure 15 – Personal information and preferences</em></p>
</td>
</tr>
</table>

<table>
<tr>
<td width="60%" valign="top">
<p><strong>Projects (各件事)</strong> keeps an ongoing goal's information together. A weekend album, for example, can retain the photo-selection plan, later decisions, and remaining checks. Select the same project in the reader to continue. Save Text Copy (保存文字副本) creates a readable copy; use the backup in <a href="#sec45">4.5. Export, Restore, and Reset</a> to transfer the complete dataset.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-affair-rounded.svg" alt="Plans and to-dos in the photo album project drawer" width="320"><br><em>Figure 16 – Project plans and pending items</em></p>
</td>
</tr>
</table>

#### 4.3.3. Voice

<table>
<tr>
<td width="60%" valign="top">
<p>The <strong>Voice (语音)</strong> page controls how she speaks: voice selection, previews, expression styles, and custom voice creation.</p>
<h5>4.3.3.1. Selection and Playback</h5>
<ol>
<li>Enable voice output and choose an installed Windows voice or a prepared natural voice.</li>
<li>Adjust volume and rate, select Save Voice (保存声音), then Preview a Line (试听一句).</li>
<li>Natural speech supports Natural, Soft, Happy, and Calm styles. Speak Sooner (早点开口) generates and plays chunks at the default rate; changing the rate uses whole-sentence synthesis. Chunk transitions may sometimes pause.</li>
</ol>
<p>Everyday reading runs in voice mode. From text mode, right-click Voice Mode (能说话了). Stop Speaking (停止说话) stops audio; Stop Generation / Task (停止生成 / 任务) or Pause for Now (先停一下) controls the model task.</p>
<h5>4.3.3.2. Bundled and Custom Voices</h5>
<p>Bundled presets appear in the voice list and become usable after installing natural speech. To create your own, expand Create a Voice (制作一个音色):</p>
<ol>
<li>Select a <strong>clear, single-speaker recording of 3–30 seconds</strong> that you have permission to use. WAV, FLAC, and MP3 are supported.</li>
<li>Enter a voice name and the words actually spoken in the recording.</li>
<li>Select Generate and Save Voice (生成并保存音色), wait for completion, then choose and preview it from the list.</li>
</ol>
<p>Completed custom voices stay on this machine for reuse and are included in full personal-data backups.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-voice-rounded.svg" alt="Notebook voice selection, playback, and voice creation" width="320"><br><em>Figure 17 – Voice selection and playback settings</em></p>
</td>
</tr>
</table>

#### 4.3.4. Food Budget

<table>
<tr>
<td width="60%" valign="top">
<p><strong>Food Budget (伙食费)</strong> presents your account balance and her usage together.</p>
<p>Refresh Balance (刷新余额) queries the current CNY balance. Below it are this application's estimated cost over the last 24 hours and an hourly chart. The rotating button at the top right switches to Rice (米粒) for cumulative and recent token counts. The chart changes with the view; hover for details.</p>
<p>To keep a reserve, enable protection (开启保护) under Budget Guard (节食), enter the amount to retain (保留伙食费), and save. Reaching that amount or being unable to confirm the balance pauses model calls.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/notebook-usage-rounded.svg" alt="Food Budget page with balance, hourly usage, and protection settings" width="320"><br><em>Figure 18 – Balance and usage over 24 hours</em></p>
</td>
</tr>
</table>

<a id="poses"></a>

#### 4.3.5. Display and motion

Open Actions → 角色显示 to resize the pet (65%–130%), toggle the status or recover an offscreen window. Reload reinitializes B-r01.

The reaction preview supports editing, saving, enabling, and reverting presets. Reduced motion limits movement and disables the tap smile. For independent music motion settings, see [4.3.6. Library and practice](#perform). The conversation model applies to chat only.

<a id="perform"></a>

#### 4.3.6. Library and practice

Library, rehearsal, and version controls are under Notebook → Singing (唱歌). See [3.5. Singing components](#sec35) for requirements. The screenshots use sample data.

<a id="songs"></a>

##### Add music

Right-click her and open **Notebook → Singing (唱歌)**. Turn on 启用. The setting saves automatically. Disabling the module leaves the singing model unloaded.

1. Choose Local music (本地音乐) and select a folder. Clear the search box to browse or type part of a filename. The default is `apps/desktop/.runtime/singing/local-music/`. The info button shows both the default and current folders.
2. Use the download icon beside a result to add it to your library. Supported formats are MP3, WAV, FLAC, M4A, OGG and NCM. The library holds 500 songs, each up to 10 minutes and 80 MB.
3. Select a library entry and click 点播原曲 to verify playback. 唱歌 and 哼唱 use saved versions matching the current voice. If a version is unavailable, select 训练 to open the rehearsal page.

<p align="center">
  <img src="docs/media/singing-library.png" alt="Local search, library import, and playback" width="790"><br>
  <em>Figure 19 – Local search, library import, and playback</em>
</p>

<details>
<summary>NetEase Cloud Music, Audius and NCM files</summary>

Choose a source and enter a title to search automatically or press Enter. Use the info button beside a result to open its page. For NetEase, the app checks the registered client and common download locations. You can also choose a folder. Sign in through the official window for tracks that require an account. Availability depends on your account. The top info button shows sign-in and membership status. You can mark membership manually if lookup fails.

Original NCM files remain in the download folder. Processing authorized NCM files requires [ncmdump](https://github.com/taurusxin/ncmdump/releases/latest) and FFmpeg. Put `ncmdump.exe` under `apps/desktop/.runtime/components/singing-ncmdump/`, add it to PATH, or set `CUTE_PARTNER_NCMDUMP` to the executable. Online downloads can be disabled in module settings.

</details>

<a id="practice"></a>

##### Rehearse a passage

1. Open 训练. To keep the accompaniment, enable 分离人声，保留伴奏 and select 分离并定位. Demucs separates the entire track once and caches the stems. CosyVoice3 converts the lead vocal, then the app mixes the backing track back in.
2. Drag the timeline handles or enter start and end times in seconds. Select **3–20 seconds**. Figure 20 uses seconds 35–45. Lock the duration to move the selection as a unit.
3. Choose singing, humming or both and click 生成片段. The timeline buttons compare the same passage. A draft must cover the selection. Play beside the version menu starts at the beginning of that version.
4. You can open training, select passages and edit settings during playback or pause. Use 切换播放 to switch versions. Stop playback before separating stems or creating a draft.

<p align="center">
  <img src="docs/media/singing-practice.png" alt="Passage selection, mix controls, and version management" width="790"><br>
  <em>Figure 20 – Passage selection, mix controls, and version management</em>
</p>

<a id="mix"></a>

##### Adjust the mix

| What you hear or see | What to try |
| --- | --- |
| Her mouth moves during the intro | Enter the time of the first vocal or save the selection start as the vocal onset. Regenerate with separation to preserve the original intro |
| The backing masks her voice | Vocal gain ranges from 10% to 250% and backing from 0% to 100%. Try 120%–150% vocal and 35%–50% backing on the same passage |
| High notes sound strained | Adjust transposition in small steps. With separation, this changes the range used for conversion and restores the original key on output |
| The original singer is still audible | Complex arrangements may leave some bleed. Try a clearer vocal passage or lower the backing level |

AI rehearsal (AI 试唱) uses the configured Harness connection and consumes model credit. The model receives text feedback, parameter values, and selection times. Audio processing remains local. Reuse the current settings to compare another passage.

<a id="versions"></a>

##### Save versions

- **Save a preset.** Presets retain mix settings for future tracks. Drafts remain available for comparison during the current session. An excerpt cannot be saved as a full track.
- **Play a complete performance.** Choose 生成整首, listen, then click 保存整首. Choosing both produces two drafts that can be auditioned separately and saved together. Saving a singing-only draft also creates a solo version and requires cached stems or Demucs. Retry from the full draft after an error or cancellation.
- **Move to another computer.** Keep an authorized copy of your source files and music library. A `.cpbackup` excludes songs, stems, drafts and third-party sign-ins.

<a id="invite"></a>

##### Motion and invitations

Music motion initially follows Reduced motion. Enable it independently and adjust strength from 25% to 150%. Release the slider to hear and see the change. Backing accents drive nods and weight shifts. Vocals drive mouth movement. Versions with pitch data can also trigger fin and tail accents on high notes.

Idle events are off by default. Configure idle time, check interval, cooldown and quiet hours, then choose separate probabilities for humming and invitations. Their sum cannot exceed 100%. Humming lasts up to 20 seconds and uses saved solo versions matching the current voice. An invitation waits for approval. Declining or letting it expire prevents playback. A new conversation, listening, switching to text, hiding or pausing her interrupts music and practice.

With Harness configured, ask to play the original or ask her to sing it. The `character_singing` tool can list the library, search, download or request playback. Idle events make no external model calls.

<a id="sing-help"></a>

##### Troubleshoot singing

- **The original plays but she cannot sing.** Check that CosyVoice3 is installed and active, and audition a saved voice. Check component status on the training page. Restart and test a short passage.
- **Separation or saving fails.** Check FFmpeg, Demucs weights, free GPU memory and disk space. Stop playback and select a full-length draft.
- **A saved version is missing.** Check the current voice, song and library path. See [3.2.3. Version Updates](#upgrade). Only process and share songs and voices you have permission to use.

<a id="mic"></a>

**Audio troubleshooting.** Check communication mode and the shortcut first. For silence, check the hardware mute key, Windows default input and microphone permission. For low levels, move closer or adjust gain. For audible input without text, check SenseVoice. Turn off automatic sending when testing to review the draft first. If narration works but singing fails, check [3.5. Singing components](#sec35).

<a id="sec44"></a>

### 4.4. Reading and Answering [⌃](#top)

<table>
<tr>
<td width="60%" valign="top">
<p>The <strong>conversation reader (和她聊聊)</strong> is the full conversation window. Open it through <strong>Full Text (全文)</strong> in the cloud or <strong>Read Recent (读读刚才)</strong> in the context menu. Read long replies, lists, and code here, and use the input box to send text.</p>
<p>At the top, select the current project, create a drawer, or link other drawers to reference. Switch projects for another ongoing goal; use New Conversation (新对话) to start a fresh session. <code>Enter</code> sends and <code>Shift+Enter</code> inserts a new line. Select part of a reply and use Explain This Part (解释这一段) to prepare a follow-up.</p>
<p>Answer her questions in the cloud or use the reader for more space. Single choice, multiple choice, Other, and several questions share one draft across windows. Review the choices and extra text, then select <strong>Answer Her (回答她)</strong>. During execution, Stop Generation / Task (停止生成 / 任务) requests a stop.</p>
</td>
<td width="40%" align="center" valign="middle">
<p><img src="docs/media/reader-conversation-rounded.svg" alt="Full conversation reader with project selection and text input" width="320"><br><em>Figure 21 – Full-text reader and conversation window</em></p>
</td>
</tr>
</table>

<a id="sec45"></a>

### 4.5. Export, Restore, and Reset [⌃](#top)

Under Notebook → Habits → Backup (小本本 → 习惯 → 把小本本收好), save your accumulated data, move it to another instance, or start over.

**Migration note**　`.cpbackup` covers managed personal data and settings. It excludes music files, stems, practice drafts and third-party accounts. Keep a separate copy of authorized music. If a 1.0.1 export reports a staging database error, quit the app, preserve the original, copy the entire old installation to a short writable path, reopen it and retry export.

- Export data

Choose Export All Data (导出全部资料), select a destination, and the application creates a `.cpbackup` file. It includes saved settings, persona, memories and old revisions, projects, chat and question history, usage, and completed custom voices. Model accounts, installed components, and external work files remain separate and need their own preparation when moving computers.

Keep this backup as a copy of your shared information and voices. Save Text Copy (保存文字副本) on the Memory page is for reading; `.cpbackup` is for full restoration.

- Restore a backup

Choose Load Backup (载入备份), select a `.cpbackup`, and review the data counts, working scope, voice, and Budget Guard settings. To proceed, type the exact confirmation **`载入备份`** and confirm. The application restarts and restores the saved state.

Restore replaces current personal data. Before replacement, the application creates a recovery backup of the current dataset. Saved chats remain available to read, while model sessions are rebuilt before you give a new task.

- Start again

Choose Reset Everything (清空一切), type **`清空一切`** as prompted, and confirm. The current persona, memories, chats, usage, and custom voices move to the recovery area. After restarting, the application starts in chat-only mode with voice output off. Accounts, installed components, bundled voices, and external work files stay in place.

- Recover earlier data

Open this section's `i` and find Earlier Notebook (整理前的小本本). Choose Restore This Copy (恢复这份), then follow the preview and confirmation steps. The list shows the ten most recent recovery backups; Open Recovery Location (打开恢复备份位置) lets you select an older one.

---

<a id="sec5"></a>

## 5. Development and Extension [⌃](#top)

The application primarily uses JavaScript / CommonJS, with ES Modules for character rendering and a separate Python worker for natural speech. This chapter maps existing interfaces and data flow to their source entry points.

```text
UI actions (ui/)
    └── window.desktop (preload.cjs)
         └── Main-process dispatch and window checks (main.cjs)
              ├── ChatService → HarnessProvider → Model session
              ├── AgentService / QuestionService → Tools, approvals, and questions
              ├── MemoryService / GrowthService / DataService → Local personal data
              └── SpeechService / TtsService → Recognition, synthesis, and playback

State and result events → Relevant window → Cloud / Reader / Notebook / Character driver
```

These names refer to the current internal interfaces, composed by the host. Follow the source links and method names to locate each implementation.

<a id="sec51"></a>

### 5.1. Host and UI Interfaces [⌃](#top)

[preload.cjs](apps/desktop/preload.cjs) exposes methods as `window.desktop`. [main.cjs](apps/desktop/main.cjs) receives requests, checks the calling window, and dispatches them to services. The UI uses queries for initial state, commands for actions, and subscriptions for later updates.

| Area | Queries and actions | Subscriptions |
| --- | --- | --- |
| Conversation and drafts | `getChat()`, `chatCommand(input)`, `getDraft()`, `saveDraft(text)` | `onChat(callback)`, `onDraft(callback)` |
| Persona and memory | `getSettings()`, `settingsCommand(input)`, `getMemory()`, `memoryCommand(input)`, `getGrowth()`, `growthCommand(input)` | `onMemory(callback)`, `onGrowth(callback)` |
| Questions and tasks | `getQuestions()`, `questionDraft(value)`, `answerQuestion(value)`, `getAgent()`, `agentCommand(input)` | `onQuestions(callback)`, `onAgent(callback)` |
| Speech and recognition | `getTts()`, `saveTts(value)`, `ttsCommand(action, messageId)`, `getSpeech()`, `speechCommand(action)` | `onTts(callback)`, `onSpeech(callback)` |
| Data and usage | `getDataState()`, `dataCommand(input)`, `getFood()`, `refreshBalance()`, `saveBudget(value)` | `onBudget(callback)` |
| Windows and character | `openReader()`, `showPanel()`, `getPresence()`, `setScale(scale)`, `presenceCommand(command)` | `onPresence(callback)`, `onLifecycle(callback)` |

Methods are available only to their intended windows. For example, conversation windows send text, while the Notebook manages settings and data. Subscription methods return an unsubscribe function; call it when leaving the page.

Example: send text and receive conversation updates in the reader:

```javascript
const unsubscribe = window.desktop.onChat(state => {
  console.log(state.phase, state.messages);
});

const result = await window.desktop.chatCommand({
  action: 'send',
  text: 'Let us organize these files together.'
});

window.addEventListener('pagehide', unsubscribe, { once: true });
```

The cloud, reader, Notebook, and character windows are in the [ui directory](apps/desktop/ui). Their scripts and corresponding preload methods define the interaction entry points.

<a id="sec52"></a>

### 5.2. Model, Tool, and Question Interfaces [⌃](#top)

#### 5.2.1. Model Sessions

[ChatService](apps/desktop/lib/chat-service.cjs) owns the current model, project, messages, and session state. [HarnessProvider](apps/desktop/lib/harness-provider.cjs) connects to the Harness backend session.

| Interface | Input and result |
| --- | --- |
| `ChatService.command(input)` | `action` supports `send`, `new`, `stop`, `drawer`, and `link-drawers` for sending, new sessions, stopping, switching projects, and linking drawers; returns current state |
| `ChatService.state()` / `update` | Queries or publishes `phase`, `busy`, `messages`, model, project, and usage information |
| `HarnessProvider.openConversation({ model, sessionId, resume })` | Creates or resumes a session for the specified model |
| `HarnessProvider.send(text)` | Sends this turn's content to the backend session |
| `HarnessProvider.stop()` / `close()` | Cancels execution or closes the backend connection |
| Provider `notification` / `stream` events | Returns session events and incremental content, including replies, tools, and usage |

[reply-format.cjs](apps/desktop/lib/reply-format.cjs) parses `<voice>` and `<body>` for the cloud, speech, and reader. [usage-ledger.cjs](apps/desktop/lib/usage-ledger.cjs) aggregates usage; [BudgetGuard](apps/desktop/lib/budget-guard.cjs) performs balance protection checks.

#### 5.2.2. Tool Registration and Execution

[harness-host-plugin.cjs](apps/desktop/lib/harness-host-plugin.cjs) registers host tools in Harness and connects approvals, questions, and stream events. [AgentService](apps/desktop/lib/agent-service.cjs) receives host requests and executes them according to the session, working scope, and operation type.

```text
Tool definition (name / description / parameters)
    → Harness tool call
    → Host bridge request (action / sessionId / parameters)
    → AgentService validation and dispatch
    → Result to the tool; state events to the character UI
```

The plugin organizes definitions with `register(name, description, parameters, action)` and registers them through `defineTool`. Existing tools include `runtime_permissions`, the candidate preparation/review tools `prepare_self_upgrade` and `review_self_upgrade`, and, in computer mode, `desktop_windows`, `desktop_inspect`, and `desktop_action`.

The bridge uses a temporary local port, a Bearer lease, and session identifiers. Tool events associate calls and results through `sessionId` and `callId`. Approvals return to the host through `approval/request` for a UI decision. Closing the connection revokes the lease and clears pending work for that turn.

#### 5.2.3. Structured Questions

[harness-question-bridge.cjs](apps/desktop/lib/harness-question-bridge.cjs) forwards `ask_user_question` requests to [QuestionService](apps/desktop/lib/question-service.cjs). A request batch contains `questions`; each question has `id`, `question`, and optional `options` and `multiSelect`. Answers return in this form:

```json
{
  "answers": [
    { "id": "next-step", "selected": ["Make a list first"], "custom": "Sort by date" }
  ]
}
```

The cloud and reader save drafts with `questionDraft(value)` and submit through `answerQuestion(value)`. Request, session, and draft revisions determine which question an answer belongs to. Single choice, multiple choice, free text, and several questions use the same flow. The controls are implemented in [questions.js](apps/desktop/ui/questions.js).

<a id="sec53"></a>

### 5.3. Persona, Memory, and Data Interfaces [⌃](#top)

#### 5.3.1. Memory and Projects

[MemoryService](apps/desktop/lib/memory-service.cjs) manages entries, drawers, sources, and revisions, using SQLite for long-term memory.

| Interface | Purpose |
| --- | --- |
| `saveDrawer(input, source)` | Creates or updates a project drawer |
| `saveEntry(input, source)` | Saves an entry with fields such as `drawerId`, `kind`, and `content`; updates include the entry ID and revision information |
| `search(options)` | Searches by drawer, text, and whether candidate entries are included |
| `history(id)` | Reads an entry's older revisions |
| `forget(id, expectedRevision, source)` | Forgets an entry at the expected revision |
| `undoOperation(operationId, source)` | Reverses an eligible organization operation |

`source` records provenance such as `actor` and `ref`; edits check `revision`. On the model side, [harness-memory-bridge.cjs](apps/desktop/lib/harness-memory-bridge.cjs) provides `memory_search`, `memory_candidate`, `memory_drawer`, and `memory_manage`. [memory-manager.cjs](apps/desktop/lib/memory-manager.cjs) checks scope, revisions, and confirmation before calling the same MemoryService.

The `snapshot(memory, options)` function in [memory-context.cjs](apps/desktop/lib/memory-context.cjs) builds context around the current project, linked drawers, and query. It returns selected entries, sources, and estimated usage for the session.

#### 5.3.2. Persona and Topics

[GrowthService](apps/desktop/lib/growth-service.cjs) handles persona revisions, topics in progress, and project archiving. The `persona_update` tool supports querying, appending, and replacing the persona; `conversation_topic` handles binding, staging, and archiving topics.

`personaCommand(lease, input, questions, response)` presents proposed changes and obtains confirmation. `topicCommand(...)` handles topic operations. The Notebook refreshes through `state()` and `update`; `undoPersona(id, expectedRevision)` reverses an eligible persona revision.

#### 5.3.3. Complete Personal Data

[DataService](apps/desktop/lib/data-service.cjs) manages `.cpbackup` export, restore previews, and recovery. `export(target)` saves data; `prepareImport(file)` and `prepareReset()` return plans for confirmation; `commit(token, confirmation)` commits a plan, and `cancel(token)` cancels it.

On restart, the main process calls `applyPending` to apply a confirmed data switch before opening services. The service defines the included files: settings, memory, chats, usage, and completed custom voices. Its UI entry point is `dataCommand(input)`.

<a id="sec54"></a>

### 5.4. Character Rendering and Motion Interfaces [⌃](#top)

The [resource loader](apps/desktop/lib/runtime-assets.cjs) loads the B-r01 [model](characters/default/model/b-r01.model3.json), [parameter contract](characters/default/model/b-r01/parameter-contract.json), [render adapter](characters/default/web/b-r01.js) and their dependencies.

| Entry point | Responsibility |
| --- | --- |
| [NativeAvatar](apps/desktop/ui/native-avatar.mjs) | Loads Core, model, textures, and motion library; renders frames; handles pause, resume, and resource release |
| [presence.mjs](apps/desktop/ui/presence.mjs) | Sends mouse, drag, conversation, listening, and task state to the character driver |
| [InteractionMotionDriver](characters/default/web/interaction-driver.js) | `installLibrary(library)` loads motions; `setExpression(id)`, `setState(id, options)`, and `triggerGesture(id, options)` select behavior |
| Drag and frame methods | `beginDrag()`, `moveDrag(horizontalSpeed)`, and `endDrag()` receive dragging; `update(delta)` returns frame parameters |
| State and audio input | State drivers receive pointer and audio envelopes, combining them with breathing, blinking, and motion in one parameter pipeline |

```text
User input / Session and task events / Actual audio envelope
    → presence.mjs
    → State, motion, and interaction drivers
    → NativeAvatar writes model parameters
    → Core updates and renders the model
```

The [action catalog](characters/default/actions.json) connects states and recipes. Check saved recipe compatibility when changing assets. See [SingingService](apps/desktop/lib/singing/service.cjs) and [musical motion](apps/desktop/ui/singing/motion.mjs) for audio-driven performance.

<a id="packaging"></a>

#### 5.4.1. Regression checks and packaging

Use a clean Windows x64 checkout with the locked Electron runtime and Node.js 24 or later. Check resources, reactions and singing before running the isolated windows. Use a Python virtual environment with pytest and NumPy.

```powershell
node tools/doctor.cjs
node tools/check-release.cjs
node --test tools/reactions.test.mjs tools/singing.test.cjs tools/singing/module.test.cjs
python -m pytest -q tools/singing/test_audio.py apps/desktop/optional-modules/cosyvoice3/test_worker.py
node tools/b-r01-native.cjs
node tools/b-r01-native.cjs --reduced
node tools/singing/motion-native.cjs b-r01
```

The [builder](tools/build-windows-release.cjs) requires a clean Git revision and checks the allowlist, the B-r01 model pack and singing dependencies. Supply a new output directory outside the repository. Build the desktop ZIP first, then pin the separate Harness installer to the byte count and SHA-256 from its `release.json`. The [installation and migration check](tools/release-smoke.cjs) needs Playwright and local builds of 1.0.1 and 1.1.0. Use isolated directories for all migration tests.

<a id="sec55"></a>

### 5.5. Speech Recognition and Synthesis Interfaces [⌃](#top)

#### 5.5.1. Local Recognition

[SpeechService](apps/desktop/lib/speech-service.cjs) manages recording through `start()`, `stopRecording()`, `cancel()`, and `toggle()`. Its `capture` event carries a recording ID and a start/stop command; the UI returns audio or status through `speechCapture(input)`.

Input is **16 kHz, mono, 16-bit PCM WAV**, from 0.4 to 60 seconds. Recognition updates include `recordingId`, `phase`, and `text`, then route to ordinary conversation or the current question draft. Resources are prepared by [prepare-speech.cjs](apps/desktop/tools/prepare-speech.cjs).

#### 5.5.2. Synthesis and Playback

[TtsService](apps/desktop/lib/tts-service.cjs) receives spoken text through `speak({ text, messageId, conversationId, generationId, preview })` and wraps its speech backend as `backend(input, signal)`:

| Backend operation | Input and output |
| --- | --- |
| `voices` | Returns `{ voices: [{ name, culture, ... }] }` for the voice selector |
| `synthesize` | Accepts text, voice, rate, style, and related fields; whole-sentence mode returns `{ audio: Base64_WAV }` |
| Chunked synthesis | After backend capability negotiation, delivers audio through callbacks and plays it in queue order |
| Cancellation | `AbortSignal` cancels the current synthesis request; `stop()` separately stops playback |

[CosyVoiceModule](apps/desktop/lib/cosyvoice-module.cjs) manages worker startup, preloading, request association, and shutdown. The worker is in [optional-modules/cosyvoice3](apps/desktop/optional-modules/cosyvoice3). The `systemSpeech` backend handles Windows voices.

The `audio`, `stop`, and `update` events connect to [audio-output.js](apps/desktop/ui/audio-output.js). The player reports `playbackId`, sentence index, and playback results through `ttsPlayer(value)`. Decoded PCM envelopes drive the character's mouth on the audio clock. [VoiceProfiles](apps/desktop/lib/voice-profiles.cjs) manages voice files and creation entry points.

<a id="sec56"></a>

### 5.6. Configuration and Harness Integration [⌃](#top)

| Configuration or entry point | Purpose |
| --- | --- |
| [product.json](product.json) | Product name and version read by the host and integration; also records the release target, channel, and default character identifier |
| [character.json](characters/default/character.json) | Default character ID and display name |
| [model-service.config.json](apps/desktop/model-service.config.json) | Provider ID and session, request, and token limits |
| `CUTE_PARTNER_HARNESS_DIR` | Specifies the Harness installation directory used by the Provider |
| `CUTE_PARTNER_HOME` | Existing Cute-Partner folder for the plugin. This folder contains `product.json` and the launcher. |
| `CompanionSettings`, `TtsService`, `BudgetGuard` | Validate and save persona/working scope, speech, and balance protection settings |
| [integrations/harness/index.cjs](https://github.com/suzuran0y/Cute-Partner/blob/v1.1.0/integrations/harness/index.cjs) | Exposes `createController({ root, platform, run, node, installer })`, returning `inspect()`, `install(options)`, and `start(signal)` |

This version loads character resources from `characters/default`. The `characterId` field in `product.json` records the character identifier; the loading code defines the actual resource paths.

The integration locates Cute-Partner through its local installation record or `CUTE_PARTNER_HOME`. It registers `cute_partner_status` to inspect the installation, `cute_partner_install` to show the installation plan and prepare the Windows base application after confirmation, and `cute_partner_start` to launch the character. The installer checks the fixed release package's size and SHA-256 against `release.json`; optional voice models are not downloaded. The character uses its own sessions and personal data, and removing the integration retains the independent application. The accompanying `cordis.patch.yml` and `package.json` define the integration entry.

**Common settings and storage.** Save everyday settings in the Notebook. Code defaults and locally saved settings determine startup behavior; changes to source configuration take effect after restart.

| Configuration | Main fields and ranges |
| --- | --- |
| `companion-settings.json` | `persona`: up to 8000 characters; `communicationMode`: `voice/text`; `voiceAutoSend`: send after recognition; `agentMode`: `chat/workspace/desktop`; `agentWorkspace`: working directory |
| `speech-output-settings.json` | `enabled`: output switch; `volume`: 0–1; `rate`: -3–3; `style`: `natural/soft/happy/calm`; `streaming`: chunked playback |
| `budget-settings.json` | `enabled` defaults to false; `minimumCny` defaults to 1 CNY and accepts 0–1000000 CNY |
| `model-service.config.json` | `monthlyRequests` and `monthlyReportedTokens` are local limits, with 0 disabling them; `turnsPerConversation` accepts 1–20 |
| `DSH_HOME` | Sets the Harness credentials directory, defaulting to the current user's `.dsh`; keys are managed through Harness's local settings |

The three personal settings files are in `apps/desktop/.runtime/`. Long-term memory is in `memory/memory.sqlite` beneath it; chats, custom voices, and recovery backups are also managed under the local data directory. The default work directory is `%LOCALAPPDATA%/CutePartner/workspace`. For full backups and recovery, see [4.5. Export, Restore, and Reset](#sec45).

<a id="sec57"></a>

---

Further development is welcome. Use **[Issues](https://github.com/suzuran0y/Cute-Partner/issues)** to discuss problems and ideas, and **[Pull Requests](https://github.com/suzuran0y/Cute-Partner/pulls)** to improve code, documentation, or resource information. Small fixes and improvements to existing interfaces are all welcome.

---

<a id="sec6"></a>

## 6. Project Information [⌃](#top)

<a id="sec61"></a>

### 6.1. Version [⌃](#top)

The desktop distribution includes B-r01 and the singing code. Speech, conversion and separation weights are optional downloads.

<table>
<tr>
<td width="60%" valign="top">
<table>
<thead>
<tr>
<th>Item</th>
<th>Current information</th>
</tr>
</thead>
<tbody><tr>
<td>Project</td>
<td>Cute-Partner · 可爱的助手</td>
</tr>
<tr>
<td>Version</td>
<td><code>v1.1.0</code></td>
</tr>
<tr>
<td>Default character</td>
<td>哦鲸鲸 · B-r01</td>
</tr>
<tr>
<td>Supported agent</td>
<td>DeepSeek Harness</td>
</tr>
<tr>
<td>Updated</td>
<td>2026-12-17</td>
</tr>
</tbody></table>
</td>
<td width="40%" align="center" valign="middle">
<img src="docs/media/character-window.png" alt="B-r01 at rest" width="260"><br><em>Figure 22 – Character at rest</em>
</td>
</tr>
</table>

The root [product.json](product.json) defines the product version. The desktop host reads the same metadata, and the root package, desktop package, and Harness integration bundle use matching versions.

---

<a id="sec62"></a>

### 6.2. Test Environment [⌃](#top)

Version 1.1.0 checks cover B-r01 startup, eyes, mouth, hair, singing transport, data restoration and local speech. Verify microphone quality, online model responses, third-party music services and billing separately in your environment.

The project is developed and tested on this local configuration:

| Item | Configuration |
| --- | --- |
| Operating system | Windows 11 x64 |
| DeepSeek Harness | Windows desktop `0.2.1-rc.2` |
| Processor | Intel Core i9-14900HX |
| Memory | 16 GB |
| Languages | JavaScript (Node.js 24.22.1); Python 3.11 for optional natural speech |

---

<a id="sec63"></a>

### 6.3. Future Plans [⌃](#top)

Next steps include character previews, microphone diagnostics and song version management.

Further work will build on the existing modules:

- **Model backends:** add session adapters while keeping the existing conversation, tool, question, and usage interfaces.
- **Application integration:** expand how the character obtains information from and interacts with other applications.

---

<a id="sec64"></a>

### 6.4. License [⌃](#top)

Original Cute-Partner project code is licensed under the **[MIT License](LICENSE)**.
© 2026 Suzuran0y
