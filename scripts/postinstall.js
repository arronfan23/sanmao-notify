#!/usr/bin/env node

/**
 * postinstall.js — npm postinstall 钩子
 *
 * 安装后自动执行:
 *   1. 创建配置目录
 *   2. 使通知脚本可执行
 *   3. 输出快速开始指南 (中文)
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.sanmao-notify');
const SOUNDS_DIR = path.join(CONFIG_DIR, 'sounds');

// ---- 创建配置目录 ----
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`  ✓ 已创建目录: ${dir}`);
  }
}

// ---- 使脚本可执行 (Unix) ----
function ensureExecutable(filePath) {
  if (os.platform() === 'win32') return;
  try {
    fs.chmodSync(filePath, 0o755);
  } catch (_) {
    // 忽略权限错误
  }
}

// ---- 创建默认配置文件 ----
function createDefaultConfig() {
  const configFile = path.join(CONFIG_DIR, 'config.json');
  if (!fs.existsSync(configFile)) {
    const defaultConfig = {
      enabled: true,
      tools: { claude: true, codex: true, gemini: true },
      alerts: {
        idle_prompt: true,
        permission_prompt: false,
        auth_success: false,
        elicitation_dialog: false,
        SubagentStart: false,
        SubagentStop: false,
        TeammateIdle: false,
        TaskCreated: false,
        TaskCompleted: false
      },
      sound: { enabled: false, file: null },
      voice: { enabled: false, language: 'zh-CN' },
      rate_limit_seconds: 3,
      event_rate_limit_seconds: 1
    };
    fs.writeFileSync(configFile, JSON.stringify(defaultConfig, null, 2), 'utf-8');
    console.log('  ✓ 已创建默认配置');
  }
}

// ---- 主流程 ----
console.log('');
console.log('  Sanmao-Notify (中文版) — 安装后设置');
console.log('');

ensureDir(CONFIG_DIR);
ensureDir(SOUNDS_DIR);
createDefaultConfig();

// 设置脚本可执行权限
const notifySh = path.resolve(__dirname, 'notify.sh');
const notifyPs1 = path.resolve(__dirname, 'notify.ps1');
if (fs.existsSync(notifySh)) ensureExecutable(notifySh);
if (fs.existsSync(notifyPs1)) {
  ensureExecutable(notifyPs1);
  // Windows: 确保 PowerShell 脚本为 UTF-8 BOM 编码（否则中文会乱码）
  if (os.platform() === 'win32') {
    try {
      const content = fs.readFileSync(notifyPs1);
      // BOM: EF BB BF
      if (content[0] !== 0xEF || content[1] !== 0xBB || content[2] !== 0xBF) {
        const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
        fs.writeFileSync(notifyPs1, Buffer.concat([bom, content]));
      }
    } catch (_) { /* 忽略 */ }
  }
}

// 输出快速开始指南 (中文)
console.log('');
console.log('  ╔══════════════════════════════════════╗');
console.log('  ║   Sanmao-Notify 已安装！           ║');
console.log('  ╚══════════════════════════════════════╝');
console.log('');
console.log('  快速开始:');
console.log('    sm on            启用所有工具的桌面通知');
console.log('    sm test          发送测试通知');
console.log('    sm status        查看完整状态');
console.log('    sm voice on      启用中文语音播报');
console.log('    sm sound on      启用通知声音');
console.log('    smp on           为当前项目启用通知');
console.log('    sm alerts list   查看提醒类型');
console.log('    sm off           禁用所有通知');
console.log('');
console.log('  支持的工具: Claude Code | OpenAI Codex | Google Gemini CLI');
console.log('  支持的系统: macOS | Linux | Windows');
console.log('');
