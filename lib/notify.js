/**
 * notify.js — 核心通知发送模块
 *
 * 根据事件类型发送桌面通知，支持:
 *   - 平台原生通知 (macOS/Linux/Windows)
 *   - 声音播放
 *   - 中文语音播报
 *   - 节流控制
 *   - 事件过滤 (根据用户配置的提醒类型)
 */

'use strict';

const { execSync } = require('child_process');
const { notifyCommand } = require('./platform');
const { readConfig, isGloballyEnabled, isAlertEnabled } = require('./config');
const { playSound, isSoundEnabled } = require('./sounds');
const { speak, isVoiceEnabled } = require('./voice');
const { getAlertName } = require('./alerts');

// ---- 节流控制 ----

/** 上次通知发送时间戳 (按事件类型) */
const lastNotifyTime = {};

/** 检查是否应该节流 */
function shouldThrottle(eventType) {
  const config = readConfig();
  const rateLimitSec = config.event_rate_limit_seconds || config.rate_limit_seconds || 1;
  const now = Date.now();
  const last = lastNotifyTime[eventType] || 0;

  if (now - last < rateLimitSec * 1000) {
    return true; // 节流
  }
  lastNotifyTime[eventType] = now;
  return false;
}

// ---- 通知标题与消息构建 ----

/** 事件类型对应的中文标题 */
const EVENT_TITLES = {
  Stop: 'Claude Code',
  idle_prompt: 'AI 助手等待中',
  permission_prompt: '权限请求',
  auth_success: '认证成功',
  elicitation_dialog: '输入请求',
  SubagentStart: '子代理已启动',
  SubagentStop: '子代理已完成',
  TeammateIdle: '队友等待中',
  TaskCreated: '任务已创建',
  TaskCompleted: '任务已完成',
  test: '测试通知',
  default: 'Sanmao-Notify'
};

/** 事件类型对应的中文消息模板 */
const EVENT_MESSAGES = {
  Stop: '任务已完成，请查看终端输出',
  idle_prompt: 'AI 助手已完成当前任务，正在等待您的下一步指令',
  permission_prompt: 'AI 助手需要您的授权来执行工具操作',
  auth_success: '认证操作已成功完成',
  elicitation_dialog: 'MCP 工具需要您提供额外信息',
  SubagentStart: '子代理已开始执行任务',
  SubagentStop: '子代理任务执行完毕',
  TeammateIdle: '队友代理已进入空闲状态，等待任务分配',
  TaskCreated: '新的团队任务已创建',
  TaskCompleted: '团队任务已完成',
  test: '如果您看到这条通知，说明 sanmao-notify 已成功配置！',
  default: '来自 AI 编程助手的通知'
};

/** 构建通知标题 */
function buildTitle(eventType, context = {}) {
  const tool = context.tool || '';
  const toolPrefix = tool ? `[${tool.toUpperCase()}] ` : '';
  const title = EVENT_TITLES[eventType] || EVENT_TITLES.default;
  return `${toolPrefix}${title}`;
}

/** 构建通知消息 */
function buildMessage(eventType, context = {}) {
  const baseMsg = EVENT_MESSAGES[eventType] || EVENT_MESSAGES.default;
  let msg = baseMsg;

  // 附加项目信息
  if (context.projectName) {
    msg = `【${context.projectName}】${msg}`;
  }

  // 附加会话信息
  if (context.sessionId) {
    const shortId = context.sessionId.slice(0, 8);
    msg += ` (会话: ${shortId}...)`;
  }

  return msg;
}

// ---- 核心通知发送 ----

/**
 * 发送通知
 * @param {string} eventType - 事件类型
 * @param {object} context - 上下文信息 { tool, projectName, sessionId, cwd }
 * @param {object} options - 发送选项 { force, skipThrottle }
 */
function sendNotification(eventType, context = {}, options = {}) {
  // 检查全局启用状态
  if (!options.force && !isGloballyEnabled()) {
    return { sent: false, reason: '全局已禁用' };
  }

  // 检查提醒类型是否启用 (Stop 事件始终允许)
  if (eventType !== 'Stop' && !options.force && !isAlertEnabled(eventType)) {
    return { sent: false, reason: `提醒类型 "${getAlertName(eventType)}" 未启用` };
  }

  // 节流检查
  if (!options.skipThrottle && shouldThrottle(eventType)) {
    return { sent: false, reason: '节流限制' };
  }

  // 构建通知内容
  const title = options.title || buildTitle(eventType, context);
  const message = options.message || buildMessage(eventType, context);

  // 发送桌面通知
  let notifyResult = { sent: false };
  try {
    const cmd = notifyCommand(title, message, {
      subtitle: context.tool ? `AI 工具: ${context.tool}` : undefined,
      urgency: eventType === 'Stop' ? 'normal' : 'low',
      appId: 'Sanmao-Notify'
    });
    execSync(cmd, { stdio: 'ignore', timeout: 10000 });
    notifyResult = { sent: true, command: cmd };
  } catch (err) {
    return { sent: false, reason: `通知发送失败: ${err.message}` };
  }

  // 播放声音
  if (isSoundEnabled() && eventType === 'Stop') {
    try {
      playSound();
      notifyResult.sound = true;
    } catch (_) {
      notifyResult.sound = false;
    }
  }

  // 中文语音播报
  if (isVoiceEnabled() && (eventType === 'Stop' || eventType === 'SubagentStop')) {
    try {
      speak(eventType, { force: false });
      notifyResult.voice = true;
    } catch (_) {
      notifyResult.voice = false;
    }
  }

  return notifyResult;
}

/**
 * 发送测试通知
 */
function sendTestNotification() {
  return sendNotification('test', {}, { force: true, skipThrottle: true });
}

/**
 * 从钩子输入中解析上下文
 * 钩子通过 stdin 传递 JSON 数据
 */
function parseHookInput(inputJson) {
  try {
    const data = typeof inputJson === 'string' ? JSON.parse(inputJson) : inputJson;
    return {
      cwd: data.cwd || process.cwd(),
      sessionId: data.session_id || '',
      projectName: data.cwd ? require('path').basename(data.cwd) : 'unknown',
      tool: data.tool || '',
      event: data.event || ''
    };
  } catch (_) {
    return {
      cwd: process.cwd(),
      sessionId: '',
      projectName: 'unknown',
      tool: '',
      event: ''
    };
  }
}

/**
 * 处理钩子事件 (从 shell 脚本调用)
 */
function handleHookEvent(eventType, tool, stdinData) {
  const context = parseHookInput(stdinData);
  context.tool = tool || context.tool;
  context.event = eventType;

  // 发送通知
  const result = sendNotification(eventType, context);

  // 也通过 stdout 输出状态 (用于 shell 脚本调试)
  if (process.env.SANMAO_NOTIFY_DEBUG) {
    console.log(JSON.stringify(result));
  }

  return result;
}

module.exports = {
  sendNotification,
  sendTestNotification,
  parseHookInput,
  handleHookEvent,
  EVENT_TITLES,
  EVENT_MESSAGES,
  buildTitle,
  buildMessage
};
