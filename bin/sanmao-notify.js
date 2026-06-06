#!/usr/bin/env node

/**
 * sanmao-notify — 中文桌面通知 CLI (主入口)
 *
 * 为 Claude Code、OpenAI Codex 和 Google Gemini CLI 提供跨平台中文桌面通知。
 *
 * 用法:
 *   sm on [tool]        启用通知
 *   sm off              禁用通知
 *   sm test             发送测试通知
 *   sm status           查看状态
 *   sm alerts [action]  管理提醒类型
 *   sm sound [action]   管理声音设置
 *   sm voice [action]   管理语音设置
 */

'use strict';

const { program } = require('commander');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');

const { PLATFORM, platformName, checkDependencies } = require('../lib/platform');
const { readConfig, writeConfig, resetConfig, isGloballyEnabled, enableProject, disableProject, isProjectEnabled } = require('../lib/config');
const { installAllHooks, uninstallAllHooks, detectTools, checkHookStatus, installProjectHooks, uninstallProjectHooks } = require('../lib/hooks');
const { sendTestNotification, sendNotification } = require('../lib/notify');
const { getStatusReport, formatStatusReport } = require('../lib/status');
const { ALERT_TYPES, getAlertTypesByCategory, enableAlert, disableAlert, resetAlerts, enableAllAlerts, disableAllAlerts } = require('../lib/alerts');
const { enableSound, disableSound, toggleSound, setSoundFile, resetSound, isSoundEnabled } = require('../lib/sounds');
const { enableVoice, disableVoice, toggleVoice, isVoiceEnabled, checkVoiceSupport } = require('../lib/voice');

// ---- 命令行定义 ----

program
  .name('sanmao-notify')
  .alias('sm')
  .description(chalk.cyan('Sanmao-Notify — AI 编程助手中文桌面通知工具'))
  .version(require('../package.json').version);

// ---- sm on [tool] ----

program
  .command('on [tool]')
  .description('启用桌面通知。可选指定工具: claude, codex, gemini')
  .action((tool) => {
    // 移除静音标记文件
    const muteFile = require('../lib/platform').globalMuteFile();
    if (fs.existsSync(muteFile)) {
      fs.unlinkSync(muteFile);
    }

    // 更新配置
    writeConfig({ enabled: true });

    // 确定要安装的工具
    let toolsToInstall = { claude: true, codex: true, gemini: true };
    if (tool) {
      const validTools = ['claude', 'codex', 'gemini'];
      if (!validTools.includes(tool)) {
        console.log(chalk.red(`未知的工具: ${tool}`));
        console.log(`支持的工具: ${validTools.join(', ')}`);
        process.exit(1);
      }
      toolsToInstall = { claude: false, codex: false, gemini: false };
      toolsToInstall[tool] = true;
    }

    // 检测并安装钩子
    const detected = detectTools();
    const actuallyInstall = {};
    for (const t of Object.keys(toolsToInstall)) {
      actuallyInstall[t] = toolsToInstall[t] && (detected[t] || tool); // 如果明确指定工具，即使未检测到也尝试安装
    }

    const results = installAllHooks(actuallyInstall);

    // 输出结果
    console.log('');
    console.log(chalk.green('✓ 中文桌面通知已启用！'));
    console.log('');

    const toolNames = { claude: 'Claude Code', codex: 'OpenAI Codex', gemini: 'Google Gemini CLI' };
    for (const [t, installed] of Object.entries(results)) {
      if (installed) {
        console.log(`  ${chalk.green('✓')} ${toolNames[t]} — 钩子已安装`);
      }
    }

    if (Object.values(results).every(v => !v)) {
      console.log(chalk.yellow('  未检测到支持的 AI 工具。'));
      console.log('  请确保已安装 Claude Code、Codex 或 Gemini CLI。');
    }

    // 首次欢迎消息
    console.log('');
    console.log(chalk.yellow('  ⚠️  请重启 Claude Code 使 hooks 生效！'));
    console.log('');
    console.log(chalk.dim('  使用 "sm test" 发送测试通知'));
    console.log(chalk.dim('  使用 "sm status" 查看完整状态'));
    console.log('');

    // 发送测试通知
    setTimeout(() => {
      sendTestNotification();
    }, 500);
  });

// ---- sm off ----

program
  .command('off')
  .description('禁用所有桌面通知')
  .action(() => {
    // 创建静音标记文件
    const muteFile = require('../lib/platform').globalMuteFile();
    const dir = path.dirname(muteFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(muteFile, 'disabled', 'utf-8');

    writeConfig({ enabled: false });

    console.log('');
    console.log(chalk.yellow('✗ 中文桌面通知已禁用'));
    console.log('');
    console.log(chalk.dim('  使用 "sm on" 重新启用'));
    console.log('');
  });

// ---- sm test ----

program
  .command('test')
  .description('发送一条测试通知')
  .action(() => {
    console.log(chalk.cyan('正在发送测试通知...'));
    const result = sendTestNotification();
    if (result.sent) {
      console.log(chalk.green('✓ 测试通知已发送！请检查桌面通知。'));
    } else {
      console.log(chalk.red(`✗ 通知发送失败: ${result.reason}`));
    }
  });

// ---- sm status ----

program
  .command('status')
  .description('显示完整状态报告')
  .action(() => {
    const report = getStatusReport();
    console.log(formatStatusReport(report));
  });

// ---- sm alerts ----

program
  .command('alerts [action] [alertType]')
  .description('管理提醒类型配置')
  .action((action, alertType) => {
    switch (action) {
      case 'list':
      case undefined: {
        // 列出所有提醒类型
        const categories = getAlertTypesByCategory();
        console.log('');
        console.log(chalk.cyan('提醒事件配置:'));
        console.log('');
        for (const [category, alerts] of Object.entries(categories)) {
          console.log(chalk.bold(`  [${category}]`));
          for (const alert of alerts) {
            const icon = alert.enabled ? chalk.green('✓') : chalk.dim('✗');
            console.log(`    ${icon} ${alert.name} — ${chalk.dim(alert.description)}`);
          }
          console.log('');
        }
        console.log(chalk.dim('  sm alerts add <类型>     启用提醒'));
        console.log(chalk.dim('  sm alerts remove <类型>  禁用提醒'));
        console.log(chalk.dim('  sm alerts reset         重置为默认'));
        console.log(chalk.dim('  sm alerts all-on        启用全部'));
        console.log(chalk.dim('  sm alerts all-off       禁用全部'));
        console.log('');
        break;
      }
      case 'add': {
        if (!alertType) {
          console.log(chalk.red('请指定提醒类型。使用 "sm alerts list" 查看可用类型。'));
          process.exit(1);
        }
        try {
          enableAlert(alertType);
          const name = ALERT_TYPES[alertType]?.name || alertType;
          console.log(chalk.green(`✓ 已启用提醒: ${name}`));
        } catch (err) {
          console.log(chalk.red(`✗ ${err.message}`));
          process.exit(1);
        }
        break;
      }
      case 'remove': {
        if (!alertType) {
          console.log(chalk.red('请指定提醒类型。使用 "sm alerts list" 查看可用类型。'));
          process.exit(1);
        }
        try {
          disableAlert(alertType);
          const name = ALERT_TYPES[alertType]?.name || alertType;
          console.log(chalk.yellow(`✓ 已禁用提醒: ${name}`));
        } catch (err) {
          console.log(chalk.red(`✗ ${err.message}`));
          process.exit(1);
        }
        break;
      }
      case 'reset': {
        resetAlerts();
        console.log(chalk.green('✓ 提醒类型已重置为默认值'));
        break;
      }
      case 'all-on': {
        enableAllAlerts();
        console.log(chalk.green('✓ 已启用所有提醒类型'));
        break;
      }
      case 'all-off': {
        disableAllAlerts();
        console.log(chalk.yellow('✓ 已禁用所有提醒类型'));
        break;
      }
      default: {
        console.log(chalk.red(`未知操作: ${action}`));
        console.log('可用操作: list, add, remove, reset, all-on, all-off');
        process.exit(1);
      }
    }
  });

// ---- sm sound ----

program
  .command('sound [action]')
  .description('管理声音设置')
  .action((action) => {
    switch (action) {
      case 'on':
        enableSound();
        console.log(chalk.green('✓ 通知声音已启用'));
        break;
      case 'off':
        disableSound();
        console.log(chalk.yellow('✓ 通知声音已禁用'));
        break;
      case 'toggle':
        {
          const state = toggleSound();
          console.log(chalk.green(`✓ 通知声音已${state ? '启用' : '禁用'}`));
        }
        break;
      case 'status':
      case undefined: {
        const enabled = isSoundEnabled();
        console.log('');
        console.log(`  通知声音: ${enabled ? chalk.green('已启用') : chalk.dim('已禁用')}`);
        console.log('');
        break;
      }
      default: {
        // 尝试作为文件路径
        if (fs.existsSync(action)) {
          try {
            setSoundFile(action);
            console.log(chalk.green(`✓ 已设置自定义声音: ${action}`));
          } catch (err) {
            console.log(chalk.red(`✗ ${err.message}`));
            process.exit(1);
          }
        } else {
          console.log(chalk.red(`未知操作或文件不存在: ${action}`));
          console.log('可用操作: on, off, toggle, status');
          console.log('或指定声音文件路径: sm sound /path/to/sound.mp3');
        }
      }
    }
  });

// ---- sm voice ----

program
  .command('voice [action]')
  .description('管理中文语音播报设置')
  .action((action) => {
    switch (action) {
      case 'on':
        enableVoice();
        console.log(chalk.green('✓ 中文语音播报已启用'));
        break;
      case 'off':
        disableVoice();
        console.log(chalk.yellow('✓ 中文语音播报已禁用'));
        break;
      case 'toggle':
        {
          const state = toggleVoice();
          console.log(chalk.green(`✓ 中文语音播报已${state ? '启用' : '禁用'}`));
        }
        break;
      case 'status':
      case undefined: {
        const enabled = isVoiceEnabled();
        const support = checkVoiceSupport();
        console.log('');
        console.log(`  语音播报: ${enabled ? chalk.green('已启用') : chalk.dim('已禁用')}`);
        console.log(`  中文支持: ${support.supported ? chalk.green('✓ 支持') : chalk.yellow('✗ 不支持')}`);
        if (support.voices.length > 0) {
          console.log(`  可用语音: ${support.voices.join(', ')}`);
        }
        console.log('');
        break;
      }
      default: {
        console.log(chalk.red(`未知操作: ${action}`));
        console.log('可用操作: on, off, toggle, status');
        process.exit(1);
      }
    }
  });

// ---- sm info ----

program
  .command('info')
  .description('显示平台信息')
  .action(() => {
    console.log('');
    console.log(chalk.cyan('系统信息:'));
    console.log(`  平台:       ${platformName()}`);
    console.log(`  Node.js:    ${process.version}`);
    console.log(`  配置目录:   ${require('../lib/platform').globalConfigDir()}`);

    const deps = checkDependencies();
    if (deps.length > 0) {
      console.log('');
      console.log(chalk.yellow('  缺少依赖:'));
      deps.forEach(d => console.log(`    ✗ ${d}`));
    } else {
      console.log(`  依赖:       ${chalk.green('✓ 全部满足')}`);
    }
    console.log('');
  });

// ---- sm uninstall ----

program
  .command('uninstall')
  .description('完全卸载 sanmao-notify (移除所有配置和钩子)')
  .action(() => {
    console.log(chalk.yellow('正在卸载 Sanmao-Notify...'));
    uninstallAllHooks();
    console.log(chalk.green('✓ 已移除所有 AI 工具钩子'));

    // 删除配置目录
    const configDir = require('../lib/platform').globalConfigDir();
    if (fs.existsSync(configDir)) {
      const { execSync } = require('child_process');
      try {
        if (PLATFORM === 'win32') {
          execSync(`rmdir /s /q "${configDir}"`, { stdio: 'ignore' });
        } else {
          execSync(`rm -rf "${configDir}"`, { stdio: 'ignore' });
        }
      } catch (_) { /* ignore */ }
    }

    console.log(chalk.green('✓ Sanmao-Notify 已完全卸载'));
    console.log('');
    console.log(chalk.dim('  如需重新安装: npm install -g sanmao-notify'));
    console.log('');
  });

// ---- 默认行为 ----

program
  .action(() => {
    // 无参数时显示帮助
    program.outputHelp();
  });

// ---- 启动 ----

program.parse(process.argv);
