# Sanmao Notify (三猫通知)

[![npm version](https://img.shields.io/npm/v/sanmao-notify.svg)](https://www.npmjs.com/package/sanmao-notify)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**中文桌面通知工具** —— 为 Claude Code、OpenAI Codex 和 Google Gemini CLI 提供跨平台中文桌面通知。

当 AI 编程助手完成任务、需要用户输入或发生重要事件时，自动发送系统原生桌面通知，让你无需盯着终端也能掌握 AI 工作状态。

## 特性

-  **跨平台支持**: macOS、Linux、Windows 全平台原生通知
-  **多工具集成**: Claude Code、OpenAI Codex、Google Gemini CLI
-  **全中文界面**: 所有通知、提示、文档均为中文
-  **中文语音播报**: 任务完成时自动语音播报 (macOS/Windows)
-  **声音提醒**: 可自定义通知声音
-  **事件过滤**: 精细控制哪些事件触发通知
-  **项目级配置**: 可为不同项目独立设置通知
-  **代理团队支持**: 子代理/队友事件通知

## 快速安装

### npm (推荐)

```bash
npm install -g sanmao-notify
sm on
```

### 一键安装脚本

**macOS / Linux / WSL:**
```bash
curl -sSL https://raw.githubusercontent.com/sanmao-notify/sanmao-notify/main/scripts/install.sh | bash
```

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/sanmao-notify/sanmao-notify/main/scripts/install-windows.ps1 | iex
```

## 快速开始

```bash
sm on              # 启用所有工具的桌面通知
sm test            # 发送测试通知，验证配置
sm status          # 查看完整状态
sm voice on        # 启用中文语音播报
sm sound on        # 启用通知声音
smp on             # 为当前项目启用通知
sm off             # 禁用所有通知
```

## 命令参考

### 基础命令

| 命令 | 说明 |
|------|------|
| `sm on [tool]` | 启用通知。可选指定工具: `claude`, `codex`, `gemini` |
| `sm off` | 禁用所有通知 |
| `sm test` | 发送测试通知 |
| `sm status` | 显示完整状态报告 |
| `sm info` | 显示系统平台信息 |
| `sm uninstall` | 完全卸载 (移除所有配置和钩子) |

### 提醒事件管理

| 命令 | 说明 |
|------|------|
| `sm alerts list` | 列出所有提醒类型及状态 |
| `sm alerts add <类型>` | 启用指定提醒类型 |
| `sm alerts remove <类型>` | 禁用指定提醒类型 |
| `sm alerts reset` | 重置为默认设置 |
| `sm alerts all-on` | 启用所有提醒 |
| `sm alerts all-off` | 禁用所有提醒 |

支持的提醒类型:

| 类型 | 名称 | 说明 |
|------|------|------|
| `idle_prompt` | 等待输入 | AI 完成任务后等待用户输入 |
| `permission_prompt` | 权限请求 | AI 需要工具使用权限 |
| `auth_success` | 认证成功 | 认证操作成功 |
| `elicitation_dialog` | 信息请求 | MCP 工具需要用户输入 |
| `SubagentStart` | 子代理启动 | 子代理任务开始 |
| `SubagentStop` | 子代理完成 | 子代理任务完成 |
| `TeammateIdle` | 队友空闲 | 队友代理进入等待 |
| `TaskCreated` | 任务创建 | 团队任务创建 |
| `TaskCompleted` | 任务完成 | 团队任务完成 |

### 声音与语音

| 命令 | 说明 |
|------|------|
| `sm sound on` | 启用通知声音 |
| `sm sound off` | 禁用通知声音 |
| `sm sound toggle` | 切换声音开关 |
| `sm voice on` | 启用中文语音播报 |
| `sm voice off` | 禁用中文语音播报 |
| `sm voice toggle` | 切换语音开关 |
| `sm voice status` | 查看语音支持状态 |
| `sm sound <文件路径>` | 设置自定义声音文件 |

### 项目级命令

| 命令 | 说明 |
|------|------|
| `smp on` | 为当前项目启用通知 |
| `smp off` | 为当前项目禁用通知 |
| `smp status` | 查看项目通知状态 |

## 工作原理

Sanmao-Notify 通过在各 AI 工具的配置文件中安装 **事件钩子 (hooks)** 来工作:

### Claude Code

修改 `~/.claude/settings.json`，添加以下钩子:

```json
{
  "hooks": {
    "Stop": [
      {
        "matcher": "",
        "hooks": [{ "type": "command", "command": "notify.sh Stop claude" }]
      }
    ],
    "Notification": [
      {
        "matcher": "idle_prompt",
        "hooks": [{ "type": "command", "command": "notify.sh idle_prompt claude" }]
      }
    ],
    "SubagentStop": [
      {
        "matcher": "",
        "hooks": [{ "type": "command", "command": "notify.sh SubagentStop claude" }]
      }
    ]
  }
}
```

### OpenAI Codex

修改 `~/.codex/config.toml`:

```toml
[hooks]
Stop = "bash /path/to/notify.sh Stop codex"
Notification = "bash /path/to/notify.sh idle_prompt codex"
```

### Google Gemini CLI

修改 `~/.gemini/settings.json`，结构类似 Claude Code。

## 平台实现

| 平台 | 通知技术 | 语音技术 |
|------|----------|----------|
| macOS | 原生通知中心 (osascript) | say -v Ting-Ting |
| Linux | notify-send (libnotify) | espeak-ng -v zh |
| Windows | Toast 通知 (PowerShell) | System.Speech (Huihui) |

## 项目结构

```
sanmao-notify/
├── bin/
│   ├── sm.js                 # sm 快捷别名
│   ├── smp.js                # smp 项目级命令
│   └── sanmao-notify.js     # 主 CLI 入口
├── lib/
│   ├── notify.js             # 核心通知发送引擎
│   ├── config.js             # 配置管理
│   ├── hooks.js              # Hook 安装/卸载
│   ├── platform.js           # 平台检测与适配
│   ├── sounds.js             # 声音管理
│   ├── voice.js              # 中文语音播报
│   ├── alerts.js             # 提醒类型管理
│   └── status.js             # 状态报告
├── scripts/
│   ├── notify.sh             # Unix 通知脚本
│   ├── notify.ps1            # Windows 通知脚本
│   ├── install.sh            # Unix 安装脚本
│   ├── install-windows.ps1   # Windows 安装脚本
│   ├── postinstall.js        # npm 安装后钩子
│   └── preuninstall.js       # npm 卸载前钩子
├── sounds/
│   └── default.mp3           # 默认通知声音
├── test/
│   └── basic.test.js         # 基础测试
├── package.json
├── LICENSE
└── README.md
```

## 系统要求

- **Node.js** >= 14.0.0
- **macOS**: 10.14+ (Mojave 及以上)
- **Linux**: 需要 `libnotify-bin` (用于 notify-send)
- **Windows**: Windows 10+ (支持 Toast 通知)

### 可选依赖

- **中文语音**: macOS 自带 Ting-Ting 语音; Windows 需要安装中文语音包
- **Linux 语音**: `espeak-ng` 或 `festival`
- **Linux 通知**: `libnotify-bin` (通常已预装)

## 环境变量

| 变量 | 说明 |
|------|------|
| `SANMAO_NOTIFY_DEBUG=1` | 启用调试输出 |
| `SANMAO_EVENT_RATE_LIMIT_SECONDS` | 事件节流间隔 (秒) |

## 常见问题

**Q: 通知没有出现？**
- 运行 `sm test` 测试通知功能
- 运行 `sm status` 检查状态
- 确认系统通知权限已开启

**Q: 语音播报是英文？**
- 运行 `sm voice status` 检查中文语音支持
- macOS: 确认 Ting-Ting 语音已下载
- Windows: 在设置中安装中文语音包

**Q: 只想在特定项目使用？**
- 在项目目录运行 `smp on` 启用项目级通知
- 使用 `smp off` 禁用

**Q: 如何完全卸载？**
- 运行 `sm uninstall` 自动清理
- 或手动: `npm uninstall -g sanmao-notify && rm -rf ~/.sanmao-notify`

## 许可证

[MIT](LICENSE)

---

**Sanmao-Notify** — 让 AI 编程助手用中文与你保持联系。
