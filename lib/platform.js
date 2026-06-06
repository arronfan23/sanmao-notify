/**
 * platform.js — 跨平台检测与适配
 *
 * 检测当前操作系统并提供对应的通知发送能力。
 *   - macOS:   osascript (原生通知中心)
 *   - Linux:   notify-send (libnotify / D-Bus)
 *   - Windows: PowerShell Toast 通知
 */

'use strict';

const os = require('os');

const PLATFORM = os.platform(); // 'darwin' | 'linux' | 'win32'
const IS_WSL = (() => {
  if (PLATFORM !== 'linux') return false;
  try {
    const release = os.release().toLowerCase();
    return release.includes('microsoft') || release.includes('wsl');
  } catch (_) {
    return false;
  }
})();

/** 用户友好的平台名称（中文） */
function platformName() {
  if (PLATFORM === 'darwin') return 'macOS';
  if (PLATFORM === 'win32') return 'Windows';
  if (IS_WSL) return 'WSL (Linux)';
  return 'Linux';
}

/** 检查当前平台是否受支持 */
function isSupported() {
  return ['darwin', 'linux', 'win32'].includes(PLATFORM);
}

/** 获取用于发送通知的 shell 命令 */
function notifyCommand(title, message, options = {}) {
  const escapedTitle = escapeShell(title);
  const escapedMessage = escapeShell(message);
  const subtitle = options.subtitle ? escapeShell(options.subtitle) : '';
  const sound = options.sound || 'default';
  const urgency = options.urgency || 'normal';

  switch (PLATFORM) {
    case 'darwin': {
      // macOS — 使用 osascript 调用原生通知中心
      // 对 osascript 内的双引号字符串进行转义
      const appleScriptTitle = escapeAppleScriptString(title);
      const appleScriptMessage = escapeAppleScriptString(message);
      let script = `display notification "${appleScriptMessage}" with title "${appleScriptTitle}"`;
      if (subtitle) {
        const appleScriptSubtitle = escapeAppleScriptString(options.subtitle);
        script += ` subtitle "${appleScriptSubtitle}"`;
      }
      if (sound && sound !== 'default') {
        const appleScriptSound = escapeAppleScriptString(sound);
        script += ` sound name "${appleScriptSound}"`;
      }
      // 对 osascript -e 参数进行 shell 安全包装
      return `osascript -e ${escapeShellArg(script)}`;
    }
    case 'linux': {
      // Linux / WSL — 使用 notify-send
      let cmd = `notify-send -u ${urgency}`;
      if (options.icon) cmd += ` -i "${options.icon}"`;
      if (options.timeout) cmd += ` -t ${options.timeout}`;
      cmd += ` "${escapedTitle}" "${escapedMessage}"`;
      return cmd;
    }
    case 'win32': {
      // Windows — 使用 PowerShell Toast 通知
      return buildPowerShellToast(escapedTitle, escapedMessage, subtitle, options);
    }
    default:
      throw new Error(`不支持的操作系统: ${PLATFORM}`);
  }
}

/** Windows PowerShell Toast 通知构建器 */
function buildPowerShellToast(title, message, subtitle, options) {
  const appId = options.appId || 'Sanmao-Notify';
  const fullMessage = subtitle ? `${subtitle}\n${message}` : message;

  // 对单引号进行 PowerShell 转义（单引号字符串中 '' 表示一个字面单引号）
  const psTitle = escapePowerShellString(title);
  const psMessage = escapePowerShellString(fullMessage);
  const psAppId = escapePowerShellString(appId);

  // 使用 PowerShell 调用 Windows.UI.Notifications API
  const ps = `
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null;
$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent(1);
$textNodes = $template.GetElementsByTagName("text");
$textNodes.Item(0).InnerText = '${psTitle}';
$textNodes.Item(1).InnerText = '${psMessage}';
$toast = [Windows.UI.Notifications.ToastNotification]::new($template);
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${psAppId}');
$notifier.Show($toast);
`.replace(/\n/g, ' ').replace(/\s+;/g, ';').trim();

  // 使用 Base64 编码避免 cmd.exe/bash 转义问题
  const psBytes = Buffer.from(ps, 'utf-16le');
  const psBase64 = psBytes.toString('base64');
  return `powershell -NoProfile -EncodedCommand ${psBase64}`;
}

/** 获取用于播放声音的命令 */
function soundCommand(soundFile) {
  switch (PLATFORM) {
    case 'darwin':
      return `afplay "${soundFile}"`;
    case 'linux':
      return `paplay "${soundFile}" 2>/dev/null || aplay "${soundFile}" 2>/dev/null || true`;
    case 'win32':
      return `powershell -NoProfile -Command "(New-Object Media.SoundPlayer '${soundFile}').PlaySync()"`;
    default:
      return 'true';
  }
}

/** 获取用于语音播报的命令（中文 TTS） */
function voiceCommand(text) {
  const escapedText = escapeShell(text);
  switch (PLATFORM) {
    case 'darwin':
      // macOS 使用 say 命令，指定中文语音
      return `say -v Ting-Ting "${escapedText}" 2>/dev/null || say "${escapedText}"`;
    case 'linux':
      // Linux 使用 espeak-ng 或 festival
      return `espeak-ng -v zh "${escapedText}" 2>/dev/null || festival --tts 2>/dev/null <<< "${escapedText}" || true`;
    case 'win32':
      // Windows 使用 SpeechSynthesizer，指定中文语音
      return `powershell -NoProfile -Command "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice('Microsoft Huihui Desktop'); $s.Speak('${escapedText}')"`;
    default:
      return 'true';
  }
}

/** 检查依赖是否已安装 */
function checkDependencies() {
  const missing = [];
  switch (PLATFORM) {
    case 'darwin':
      // macOS 自带 osascript，无需额外依赖
      break;
    case 'linux':
      try {
        require('child_process').execSync('which notify-send', { stdio: 'ignore' });
      } catch (_) {
        missing.push('notify-send (libnotify-bin)');
      }
      break;
    case 'win32':
      // Windows 自带 PowerShell，无需额外依赖
      break;
  }
  return missing;
}

/** 获取通知脚本路径 */
function notifyScriptPath() {
  const ext = PLATFORM === 'win32' ? '.ps1' : '.sh';
  return `${__dirname}/../scripts/notify${ext}`;
}

/** 获取全局配置目录 */
function globalConfigDir() {
  const home = os.homedir();
  return `${home}/.sanmao-notify`;
}

/** 获取全局静音标记文件路径 */
function globalMuteFile() {
  return `${globalConfigDir()}/.disabled`;
}

/** 获取各 AI 工具的配置文件路径 */
function toolConfigPaths() {
  const home = os.homedir();
  const configs = {};

  // Claude Code
  if (PLATFORM === 'win32') {
    configs.claude = [
      `${home}/.claude/settings.json`,
      `${home}/.config/.claude/settings.json`,
      `${home}/AppData/Roaming/Claude/settings.json`
    ];
  } else {
    configs.claude = [`${home}/.claude/settings.json`];
  }

  // Codex
  configs.codex = [`${home}/.codex/config.toml`];

  // Gemini CLI
  configs.gemini = [`${home}/.gemini/settings.json`];

  return configs;
}

/** 获取项目级配置文件路径 */
function projectConfigPath(projectDir) {
  return `${projectDir}/.claude/settings.local.json`;
}

// ---- 辅助函数 ----

/**
 * Shell 字符串转义 (双引号上下文)
 * 用于 Linux notify-send 的双引号参数
 */
function escapeShell(str) {
  if (!str) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/`/g, '\\`')
    .replace(/!/g, '\\!');
}

/**
 * 将字符串安全地包装为 shell 单引号参数
 * 使用标准 shell 技巧: '文本' 中任何 ' 替换为 '\''
 */
function escapeShellArg(str) {
  if (!str) return "''";
  const escaped = String(str).replace(/'/g, "'\\''");
  return `'${escaped}'`;
}

/**
 * AppleScript 字符串转义 (双引号上下文)
 * 用于 osascript display notification 的双引号字符串参数
 */
function escapeAppleScriptString(str) {
  if (!str) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, ' ')
    .replace(/\r/g, '');
}

/**
 * PowerShell 字符串转义 (单引号上下文)
 * 在 PowerShell 单引号字符串中，'' 表示一个字面单引号
 */
function escapePowerShellString(str) {
  if (!str) return '';
  return String(str)
    .replace(/'/g, "''")
    .replace(/\n/g, ' ')
    .replace(/\r/g, '');
}

module.exports = {
  PLATFORM,
  IS_WSL,
  platformName,
  isSupported,
  notifyCommand,
  soundCommand,
  voiceCommand,
  checkDependencies,
  notifyScriptPath,
  globalConfigDir,
  globalMuteFile,
  toolConfigPaths,
  projectConfigPath,
  escapeShell,
  escapeShellArg,
  escapeAppleScriptString,
  escapePowerShellString
};
