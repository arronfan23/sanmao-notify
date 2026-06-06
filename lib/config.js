/**
 * config.js — 配置管理
 *
 * 管理 sanmao-notify 的所有配置：
 *   - 全局开关 (启用/禁用)
 *   - 按工具启用/禁用
 *   - 提醒类型配置
 *   - 声音与语音设置
 *   - 项目级覆盖
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { globalConfigDir, globalMuteFile } = require('./platform');

// ---- 默认配置 ----

const DEFAULTS = {
  // 全局启用状态
  enabled: true,

  // 各工具独立启用状态
  tools: {
    claude: true,
    codex: true,
    gemini: true
  },

  // 提醒类型: 所有支持的事件列表
  alerts: {
    idle_prompt: true,         // AI 等待用户输入 *
    permission_prompt: false,   // AI 需要工具权限确认
    auth_success: false,        // 认证成功
    elicitation_dialog: false,  // MCP 工具需要输入
    SubagentStart: false,       // 子代理启动
    SubagentStop: false,        // 子代理完成 *
    TeammateIdle: false,        // 队友代理等待输入
    TaskCreated: false,         // 代理团队任务创建
    TaskCompleted: false        // 代理团队任务完成
  },

  // 声音设置
  sound: {
    enabled: false,
    file: null // null = 使用默认声音
  },

  // 语音设置
  voice: {
    enabled: false,
    language: 'zh-CN'  // 默认中文
  },

  // 节流设置 (秒)
  rate_limit_seconds: 3,

  // 事件速率限制 (秒)
  event_rate_limit_seconds: 1
};

// ---- 配置读写 ----

/** 获取配置文件路径 */
function configFilePath() {
  return `${globalConfigDir()}/config.json`;
}

/** 确保全局配置目录存在 */
function ensureConfigDir() {
  const dir = globalConfigDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/** 读取完整配置 (合并默认值) */
function readConfig() {
  ensureConfigDir();
  const file = configFilePath();
  let userConfig = {};
  if (fs.existsSync(file)) {
    try {
      userConfig = JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch (_) {
      // 配置文件损坏，使用空配置
    }
  }
  return deepMerge(DEFAULTS, userConfig);
}

/** 写入配置 (深度合并) */
function writeConfig(partial) {
  ensureConfigDir();
  const current = readConfig();
  const merged = deepMerge(current, partial);
  fs.writeFileSync(configFilePath(), JSON.stringify(merged, null, 2), 'utf-8');
  return merged;
}

/** 重置为默认配置 */
function resetConfig() {
  ensureConfigDir();
  fs.writeFileSync(configFilePath(), JSON.stringify(DEFAULTS, null, 2), 'utf-8');
  return DEFAULTS;
}

// ---- 便捷查询 ----

/** 检查全局是否启用 */
function isGloballyEnabled() {
  return !fs.existsSync(globalMuteFile());
}

/** 检查特定工具是否启用 */
function isToolEnabled(tool) {
  const config = readConfig();
  return config.enabled && config.tools[tool] !== false;
}

/** 检查特定提醒类型是否启用 */
function isAlertEnabled(alertType) {
  const config = readConfig();
  return config.alerts[alertType] === true;
}

/** 获取已启用的提醒类型列表 */
function getEnabledAlerts() {
  const config = readConfig();
  return Object.entries(config.alerts)
    .filter(([, enabled]) => enabled)
    .map(([type]) => type);
}

// ---- 项目级配置 ----

/** 检查项目是否启用了通知 (通过 .sanmao-notify 标记文件) */
function isProjectEnabled(projectDir) {
  if (!projectDir) return false;
  const markerFile = path.join(projectDir, '.sanmao-notify');
  return fs.existsSync(markerFile);
}

/** 为项目启用通知 */
function enableProject(projectDir) {
  if (!projectDir) throw new Error('未指定项目目录');
  const markerFile = path.join(projectDir, '.sanmao-notify');
  fs.writeFileSync(markerFile, 'enabled', 'utf-8');
}

/** 为项目禁用通知 */
function disableProject(projectDir) {
  if (!projectDir) throw new Error('未指定项目目录');
  const markerFile = path.join(projectDir, '.sanmao-notify');
  if (fs.existsSync(markerFile)) {
    fs.unlinkSync(markerFile);
  }
}

// ---- 辅助 ----

function deepMerge(base, override) {
  const result = { ...base };
  for (const key of Object.keys(override)) {
    if (
      override[key] &&
      typeof override[key] === 'object' &&
      !Array.isArray(override[key]) &&
      base[key] &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      result[key] = deepMerge(base[key], override[key]);
    } else {
      result[key] = override[key];
    }
  }
  return result;
}

module.exports = {
  DEFAULTS,
  readConfig,
  writeConfig,
  resetConfig,
  isGloballyEnabled,
  isToolEnabled,
  isAlertEnabled,
  getEnabledAlerts,
  isProjectEnabled,
  enableProject,
  disableProject,
  configFilePath,
  globalConfigDir,
  globalMuteFile
};
