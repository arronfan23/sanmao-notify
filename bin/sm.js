#!/usr/bin/env node

/**
 * sm — sanmao-notify 的快捷别名
 *
 * 等同于运行 sanmao-notify 命令。
 * 用法: sm on | sm off | sm test | sm status | sm alerts | sm sound | sm voice
 */

'use strict';

// 直接委托给主 CLI
require('./sanmao-notify.js');
