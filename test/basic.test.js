#!/usr/bin/env node

/**
 * basic.test.js — sanmao-notify 基础功能测试
 *
 * 测试核心模块的导入、配置读写、通知构建等功能。
 * 运行: node test/basic.test.js
 */

'use strict';

const path = require('path');
const fs = require('fs');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    错误: ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || '断言失败');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `期望 "${expected}"，实际 "${actual}"`);
  }
}

// ---- 加载模块 ----

console.log('');
console.log('Sanmao-Notify 基础功能测试');
console.log('============================');
console.log('');

// 测试平台模块
console.log('【平台检测 (platform.js)】');

const platform = require('../lib/platform');

test('PLATFORM 是有效字符串', () => {
  assert(['darwin', 'linux', 'win32'].includes(platform.PLATFORM), `无效平台: ${platform.PLATFORM}`);
});

test('platformName() 返回中文名称', () => {
  const name = platform.platformName();
  assert(['macOS', 'Windows', 'Linux', 'WSL (Linux)'].some(n => name.includes(n)), `未知平台名: ${name}`);
});

test('isSupported() 返回 true', () => {
  assert(platform.isSupported(), '平台应受支持');
});

test('globalConfigDir() 返回 ~/.sanmao-notify', () => {
  const dir = platform.globalConfigDir();
  assert(dir.includes('.sanmao-notify'), `配置目录路径不正确: ${dir}`);
});

test('notifyCommand() 为每种平台返回命令', () => {
  const cmd = platform.notifyCommand('测试标题', '测试消息');
  assert(typeof cmd === 'string' && cmd.length > 0, '通知命令为空');
});

// 测试配置模块
console.log('');
console.log('【配置管理 (config.js)】');

const config = require('../lib/config');

test('DEFAULTS 包含所有必需字段', () => {
  assert('enabled' in config.DEFAULTS, '缺少 enabled');
  assert('tools' in config.DEFAULTS, '缺少 tools');
  assert('alerts' in config.DEFAULTS, '缺少 alerts');
  assert('sound' in config.DEFAULTS, '缺少 sound');
  assert('voice' in config.DEFAULTS, '缺少 voice');
});

// 测试提醒模块
console.log('');
console.log('【提醒管理 (alerts.js)】');

const alerts = require('../lib/alerts');

test('ALERT_TYPES 包含所有事件类型', () => {
  const requiredTypes = [
    'idle_prompt', 'permission_prompt', 'auth_success', 'elicitation_dialog',
    'SubagentStart', 'SubagentStop', 'TeammateIdle', 'TaskCreated', 'TaskCompleted'
  ];
  for (const t of requiredTypes) {
    assert(t in alerts.ALERT_TYPES, `缺少提醒类型: ${t}`);
  }
});

test('getAlertName() 返回中文名称', () => {
  const name = alerts.getAlertName('idle_prompt');
  assert(name === '等待输入', `期望"等待输入"，实际"${name}"`);
});

test('getAlertName() 对未知类型返回原始键', () => {
  assert(alerts.getAlertName('unknown_type') === 'unknown_type');
});

// 测试通知模块
console.log('');
console.log('【通知引擎 (notify.js)】');

const notify = require('../lib/notify');

test('EVENT_TITLES 包含所有事件的中文标题', () => {
  assert(typeof notify.EVENT_TITLES.Stop === 'string', '缺少 Stop 标题');
  assert(typeof notify.EVENT_TITLES.idle_prompt === 'string', '缺少 idle_prompt 标题');
  assert(notify.EVENT_TITLES.Stop.includes('Claude'), 'Stop 标题应包含 Claude');
  assert(notify.EVENT_TITLES.idle_prompt.includes('等待'), 'idle_prompt 标题应包含"等待"');
});

test('EVENT_MESSAGES 包含中文消息', () => {
  assert(typeof notify.EVENT_MESSAGES.Stop === 'string', '缺少 Stop 消息');
  assert(notify.EVENT_MESSAGES.Stop.includes('任务'), 'Stop 消息应包含"任务"');
  assert(notify.EVENT_MESSAGES.permission_prompt.includes('授权'), 'permission_prompt 消息应包含"授权"');
  assert(notify.EVENT_MESSAGES.SubagentStop.includes('子代理'), 'SubagentStop 消息应包含"子代理"');
});

test('buildTitle() 返回中文标题', () => {
  const title = notify.buildTitle('SubagentStop', { tool: 'claude' });
  assert(title.includes('子代理') || title.includes('CLAUDE'), `标题不正确: ${title}`);
});

test('buildMessage() 返回中文消息', () => {
  const msg = notify.buildMessage('SubagentStop', { projectName: '测试项目' });
  assert(msg.includes('测试项目'), '消息应包含项目名');
  assert(msg.includes('子代理'), '消息应包含"子代理"');
});

test('sendTestNotification() 返回结果对象', () => {
  const result = notify.sendTestNotification();
  assert(typeof result === 'object', '应返回对象');
  assert('sent' in result, '应包含 sent 字段');
});

// 测试钩子模块
console.log('');
console.log('【钩子管理 (hooks.js)】');

const hooks = require('../lib/hooks');

test('buildClaudeHooks() 返回所有事件钩子', () => {
  const claudeHooks = hooks.buildClaudeHooks();
  const events = Object.keys(claudeHooks);
  assert(events.includes('Stop'), '应包含 Stop 钩子');
  assert(events.includes('Notification'), '应包含 Notification 钩子');
  assert(events.includes('SubagentStop'), '应包含 SubagentStop 钩子');
  assert(events.includes('SubagentStart'), '应包含 SubagentStart 钩子');
});

test('detectTools() 返回工具检测结果', () => {
  const detected = hooks.detectTools();
  assert('claude' in detected, '应包含 claude');
  assert('codex' in detected, '应包含 codex');
  assert('gemini' in detected, '应包含 gemini');
});

// 测试语音模块
console.log('');
console.log('【语音播报 (voice.js)】');

const voice = require('../lib/voice');

test('VOICE_MESSAGES 包含所有事件的中文语音', () => {
  assert(typeof voice.VOICE_MESSAGES.Stop === 'object', '缺少 Stop 语音消息');
  assert(voice.VOICE_MESSAGES.Stop.zh.includes('任务完成'), 'Stop 中文语音应包含"任务完成"');
  assert(voice.VOICE_MESSAGES.test.zh.includes('测试'), 'Test 中文语音应包含"测试"');
});

test('getVoiceMessage() 返回正确语言的消息', () => {
  const zhMsg = voice.getVoiceMessage('Stop', 'zh');
  assert(zhMsg.includes('任务完成'), `中文消息不正确: ${zhMsg}`);

  const enMsg = voice.getVoiceMessage('Stop', 'en');
  assert(enMsg.includes('Task completed'), `英文消息不正确: ${enMsg}`);
});

// 测试声音模块
console.log('');
console.log('【声音管理 (sounds.js)】');

const sounds = require('../lib/sounds');

test('defaultSoundFile() 返回路径', () => {
  const file = sounds.defaultSoundFile();
  assert(file.endsWith('default.mp3'), `声音路径不正确: ${file}`);
});

// 测试状态模块
console.log('');
console.log('【状态报告 (status.js)】');

const status = require('../lib/status');

test('getStatusReport() 返回完整状态对象', () => {
  const report = status.getStatusReport();
  assert(typeof report === 'object', '应返回对象');
  assert('platform' in report, '应包含 platform');
  assert('global' in report, '应包含 global');
  assert('tools' in report, '应包含 tools');
  assert('alerts' in report, '应包含 alerts');
  assert('sound' in report, '应包含 sound');
  assert('voice' in report, '应包含 voice');
});

test('formatStatusReport() 返回格式化的中文文本', () => {
  const report = status.getStatusReport();
  const text = status.formatStatusReport(report);
  assert(text.includes('状态报告'), '应包含"状态报告"');
  assert(text.includes('系统平台'), '应包含"系统平台"');
  assert(text.includes('AI 工具集成'), '应包含"AI 工具集成"');
});

// ---- 测试结果 ----

console.log('');
console.log('============================');
console.log(`测试结果: ${passed} 通过, ${failed} 失败, ${passed + failed} 总计`);
console.log('');

if (failed > 0) {
  process.exit(1);
}

console.log('所有测试通过！');
process.exit(0);
