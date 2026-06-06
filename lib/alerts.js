/**
 * alerts.js — 提醒类型管理
 *
 * 管理哪些事件触发桌面通知。事件类型:
 *   - idle_prompt:         AI 等待用户输入 (默认启用)
 *   - permission_prompt:   AI 需要工具权限确认
 *   - auth_success:        认证成功
 *   - elicitation_dialog:  MCP 工具需要输入
 *   - SubagentStart:       子代理启动
 *   - SubagentStop:        子代理完成
 *   - TeammateIdle:        队友代理空闲等待
 *   - TaskCreated:         代理团队任务创建
 *   - TaskCompleted:       代理团队任务完成
 */

'use strict';

const { readConfig, writeConfig } = require('./config');

/** 所有可用的提醒类型及其中文描述 */
const ALERT_TYPES = {
  idle_prompt: {
    key: 'idle_prompt',
    name: '等待输入',
    description: 'AI 完成任务后等待用户输入时通知',
    category: '基础',
    defaultEnabled: true
  },
  permission_prompt: {
    key: 'permission_prompt',
    name: '权限请求',
    description: 'AI 需要工具使用权限时通知',
    category: '基础',
    defaultEnabled: false
  },
  auth_success: {
    key: 'auth_success',
    name: '认证成功',
    description: '认证操作成功时通知',
    category: '基础',
    defaultEnabled: false
  },
  elicitation_dialog: {
    key: 'elicitation_dialog',
    name: '信息请求',
    description: 'MCP 工具需要用户输入时通知',
    category: '基础',
    defaultEnabled: false
  },
  SubagentStart: {
    key: 'SubagentStart',
    name: '子代理启动',
    description: '子代理任务开始时通知',
    category: '代理团队',
    defaultEnabled: false
  },
  SubagentStop: {
    key: 'SubagentStop',
    name: '子代理完成',
    description: '子代理任务完成时通知',
    category: '代理团队',
    defaultEnabled: false
  },
  TeammateIdle: {
    key: 'TeammateIdle',
    name: '队友空闲',
    description: '队友代理进入等待状态时通知',
    category: '代理团队',
    defaultEnabled: false
  },
  TaskCreated: {
    key: 'TaskCreated',
    name: '任务创建',
    description: '团队任务创建时通知',
    category: '代理团队',
    defaultEnabled: false
  },
  TaskCompleted: {
    key: 'TaskCompleted',
    name: '任务完成',
    description: '团队任务完成时通知',
    category: '代理团队',
    defaultEnabled: false
  }
};

/** 获取提醒类型的中文名称 */
function getAlertName(alertType) {
  return ALERT_TYPES[alertType]?.name || alertType;
}

/** 获取提醒类型的中文描述 */
function getAlertDescription(alertType) {
  return ALERT_TYPES[alertType]?.description || '';
}

/** 获取按类别分组的提醒类型列表 */
function getAlertTypesByCategory() {
  const categories = {};
  for (const [key, info] of Object.entries(ALERT_TYPES)) {
    if (!categories[info.category]) {
      categories[info.category] = [];
    }
    categories[info.category].push({
      key,
      name: info.name,
      description: info.description,
      enabled: isAlertEnabled(key)
    });
  }
  return categories;
}

/** 检查指定提醒类型是否启用 */
function isAlertEnabled(alertType) {
  const config = readConfig();
  return config.alerts[alertType] === true;
}

/** 启用提醒类型 */
function enableAlert(alertType) {
  if (!ALERT_TYPES[alertType]) {
    throw new Error(`未知的提醒类型: ${alertType}`);
  }
  const config = readConfig();
  config.alerts[alertType] = true;
  writeConfig({ alerts: config.alerts });
  return true;
}

/** 禁用提醒类型 */
function disableAlert(alertType) {
  if (!ALERT_TYPES[alertType]) {
    throw new Error(`未知的提醒类型: ${alertType}`);
  }
  const config = readConfig();
  config.alerts[alertType] = false;
  writeConfig({ alerts: config.alerts });
  return true;
}

/** 重置所有提醒类型为默认值 */
function resetAlerts() {
  const defaults = {};
  for (const [key, info] of Object.entries(ALERT_TYPES)) {
    defaults[key] = info.defaultEnabled;
  }
  writeConfig({ alerts: defaults });
  return defaults;
}

/** 启用所有提醒类型 */
function enableAllAlerts() {
  const all = {};
  for (const key of Object.keys(ALERT_TYPES)) {
    all[key] = true;
  }
  writeConfig({ alerts: all });
  return all;
}

/** 禁用所有提醒类型 */
function disableAllAlerts() {
  const all = {};
  for (const key of Object.keys(ALERT_TYPES)) {
    all[key] = false;
  }
  writeConfig({ alerts: all });
  return all;
}

module.exports = {
  ALERT_TYPES,
  getAlertName,
  getAlertDescription,
  getAlertTypesByCategory,
  isAlertEnabled,
  enableAlert,
  disableAlert,
  resetAlerts,
  enableAllAlerts,
  disableAllAlerts
};
