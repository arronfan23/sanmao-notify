/**
 * status.js — 状态报告
 *
 * 提供 sm status 命令的详细状态输出，包括:
 *   - 全局启用状态
 *   - 各工具钩子安装状态
 *   - 提醒类型配置
 *   - 声音/语音设置
 *   - 平台信息
 */

'use strict';

const os = require('os');
const { PLATFORM, IS_WSL, platformName, globalConfigDir, checkDependencies } = require('./platform');
const { readConfig, isGloballyEnabled } = require('./config');
const { checkHookStatus } = require('./hooks');
const { isSoundEnabled, getSoundFile } = require('./sounds');
const { isVoiceEnabled, checkVoiceSupport } = require('./voice');
const { getAlertTypesByCategory } = require('./alerts');

/** 生成完整状态报告 */
function getStatusReport() {
  const config = readConfig();
  const hookStatus = checkHookStatus();
  const alertCategories = getAlertTypesByCategory();
  const deps = checkDependencies();
  const voiceSupport = checkVoiceSupport();
  const toolsDetected = [];

  if (hookStatus.claude.configPaths.length > 0) toolsDetected.push('Claude Code');
  if (hookStatus.codex.configPaths.length > 0) toolsDetected.push('Codex');
  if (hookStatus.gemini.configPaths.length > 0) toolsDetected.push('Gemini CLI');

  return {
    // 基本信息
    platform: {
      os: platformName(),
      arch: os.arch(),
      node: process.version,
      wsl: IS_WSL,
      hostname: os.hostname()
    },

    // 全局状态
    global: {
      enabled: isGloballyEnabled() && config.enabled,
      muteFile: !isGloballyEnabled(),
      configDir: globalConfigDir(),
      version: require('../package.json').version
    },

    // 工具钩子状态
    tools: {
      claude: {
        detected: hookStatus.claude.configPaths.length > 0,
        installed: hookStatus.claude.installed,
        configPaths: hookStatus.claude.configPaths
      },
      codex: {
        detected: hookStatus.codex.configPaths.length > 0,
        installed: hookStatus.codex.installed,
        configPaths: hookStatus.codex.configPaths
      },
      gemini: {
        detected: hookStatus.gemini.configPaths.length > 0,
        installed: hookStatus.gemini.installed,
        configPaths: hookStatus.gemini.configPaths
      }
    },

    // 提醒类型
    alerts: alertCategories,

    // 声音
    sound: {
      enabled: isSoundEnabled(),
      file: getSoundFile()
    },

    // 语音
    voice: {
      enabled: isVoiceEnabled(),
      supported: voiceSupport.supported,
      voices: voiceSupport.voices,
      language: config.voice.language
    },

    // 依赖
    dependencies: {
      missing: deps
    },

    // 检测到的工具摘要
    detectedTools: toolsDetected
  };
}

/** 格式化状态报告为可读文本 */
function formatStatusReport(report) {
  const lines = [];
  const indent = '  ';

  lines.push('');
  lines.push('═══════════════════════════════════════');
  lines.push('  Sanmao-Notify 状态报告 (中文版)');
  lines.push('═══════════════════════════════════════');
  lines.push('');

  // 平台
  lines.push('【系统平台】');
  lines.push(`${indent}操作系统:   ${report.platform.os}${report.platform.wsl ? ' (WSL)' : ''}`);
  lines.push(`${indent}架构:       ${report.platform.arch}`);
  lines.push(`${indent}Node.js:    ${report.platform.node}`);
  lines.push(`${indent}主机名:     ${report.platform.hostname}`);
  lines.push('');

  // 全局状态
  lines.push('【全局状态】');
  const statusIcon = report.global.enabled ? '✓ 已启用' : '✗ 已禁用';
  lines.push(`${indent}状态:       ${statusIcon}`);
  lines.push(`${indent}版本:       v${report.global.version}`);
  lines.push(`${indent}配置目录:   ${report.global.configDir}`);
  lines.push('');

  // 工具钩子
  lines.push('【AI 工具集成】');
  for (const [tool, info] of Object.entries(report.tools)) {
    const toolNames = { claude: 'Claude Code', codex: 'OpenAI Codex', gemini: 'Google Gemini CLI' };
    const detected = info.detected ? '✓ 已检测' : '✗ 未检测';
    const installed = info.installed ? '✓ 已安装钩子' : '✗ 未安装钩子';
    lines.push(`${indent}${toolNames[tool]}:`);
    lines.push(`${indent}${indent}${detected}`);
    if (info.detected) lines.push(`${indent}${indent}${installed}`);
  }
  lines.push('');

  // 提醒类型
  lines.push('【提醒事件配置】');
  for (const [category, alerts] of Object.entries(report.alerts)) {
    lines.push(`${indent}[${category}]`);
    for (const alert of alerts) {
      const icon = alert.enabled ? '✓' : '✗';
      lines.push(`${indent}${indent}${icon} ${alert.name} — ${alert.description}`);
    }
  }
  lines.push('');

  // 声音
  lines.push('【声音设置】');
  lines.push(`${indent}状态:       ${report.sound.enabled ? '✓ 已启用' : '✗ 已禁用'}`);
  if (report.sound.file) {
    lines.push(`${indent}声音文件:   ${report.sound.file}`);
  }
  lines.push('');

  // 语音
  lines.push('【语音播报】');
  lines.push(`${indent}状态:       ${report.voice.enabled ? '✓ 已启用' : '✗ 已禁用'}`);
  lines.push(`${indent}中文支持:   ${report.voice.supported ? '✓ 支持' : '✗ 不支持'}`);
  lines.push(`${indent}语言:       ${report.voice.language}`);
  if (report.voice.voices.length > 0) {
    lines.push(`${indent}可用语音:   ${report.voice.voices.join(', ')}`);
  }
  lines.push('');

  // 依赖
  if (report.dependencies.missing.length > 0) {
    lines.push('【缺少依赖】');
    for (const dep of report.dependencies.missing) {
      lines.push(`${indent}✗ ${dep}`);
    }
    lines.push('');
  }

  lines.push('═══════════════════════════════════════');
  lines.push('');

  return lines.join('\n');
}

module.exports = {
  getStatusReport,
  formatStatusReport
};
