#!/usr/bin/env node

/**
 * preuninstall.js — npm preuninstall 钩子
 *
 * 卸载前自动清理:
 *   1. 移除所有 AI 工具中的钩子
 *   2. 清理配置目录 (可选)
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('');
console.log('  Sanmao-Notify — 正在卸载...');
console.log('');

try {
  const hooks = require('../lib/hooks');
  // 移除所有工具的钩子
  hooks.uninstallAllHooks();
  console.log('  ✓ 已移除所有 AI 工具钩子');
} catch (err) {
  console.log('  ⚠ 钩子清理失败:', err.message);
}

// 注意: 保留 ~/.sanmao-notify/ 配置目录以便重新安装时恢复设置
// 用户可手动删除: rm -rf ~/.sanmao-notify
console.log('');
console.log('  配置目录保留在: ~/.sanmao-notify/');
console.log('  如需完全删除: rm -rf ~/.sanmao-notify');
console.log('  重新安装: npm install -g sanmao-notify && sm on');
console.log('');
