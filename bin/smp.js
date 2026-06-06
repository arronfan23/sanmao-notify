#!/usr/bin/env node

/**
 * smp — 项目级 sanmao-notify 管理命令
 *
 * 为当前项目启用/禁用中文桌面通知 (不使用全局配置)。
 * 用法: smp on | smp off | smp status
 */

'use strict';

const chalk = require('chalk');
const path = require('path');
const { enableProject, disableProject, isProjectEnabled } = require('../lib/config');
const { installProjectHooks, uninstallProjectHooks } = require('../lib/hooks');
const { sendTestNotification } = require('../lib/notify');

const command = process.argv[2] || 'status';
const projectDir = process.cwd();

switch (command) {
  case 'on':
    console.log('');
    console.log(chalk.cyan(`为当前项目启用中文桌面通知...`));
    console.log(chalk.dim(`  项目目录: ${projectDir}`));

    enableProject(projectDir);
    installProjectHooks(projectDir);

    console.log(chalk.green('✓ 项目级中文通知已启用'));
    console.log('');
    console.log(chalk.dim('  此设置仅对当前项目生效'));
    console.log(chalk.dim('  使用 "smp off" 禁用项目通知'));
    console.log(chalk.dim('  使用 "smp status" 查看状态'));
    console.log('');

    // 发送测试通知
    setTimeout(() => {
      sendTestNotification();
    }, 500);
    break;

  case 'off':
    disableProject(projectDir);
    uninstallProjectHooks(projectDir);
    console.log('');
    console.log(chalk.yellow('✓ 项目级中文通知已禁用'));
    console.log('');
    break;

  case 'status':
    {
      const enabled = isProjectEnabled(projectDir);
      console.log('');
      console.log(`  项目目录: ${chalk.dim(projectDir)}`);
      console.log(`  项目通知: ${enabled ? chalk.green('✓ 已启用') : chalk.dim('✗ 未启用')}`);
      console.log('');
      console.log(chalk.dim('  使用 "smp on" 启用项目通知'));
      console.log(chalk.dim('  使用 "smp off" 禁用项目通知'));
      console.log('');
    }
    break;

  case '--help':
  case '-h':
  case 'help':
    console.log('');
    console.log(chalk.cyan('Sanmao Notify — 项目级命令'));
    console.log('');
    console.log('用法: smp <命令>');
    console.log('');
    console.log('命令:');
    console.log('  on       为当前项目启用桌面通知');
    console.log('  off      为当前项目禁用桌面通知');
    console.log('  status   查看当前项目的通知状态');
    console.log('  --help   显示此帮助信息');
    console.log('');
    break;

  default:
    console.log(chalk.red(`未知命令: ${command}`));
    console.log('用法: smp on | smp off | smp status');
    console.log('使用 "smp --help" 查看帮助');
    process.exit(1);
}
