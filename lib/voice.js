/**
 * voice.js — 中文语音播报
 *
 * 使用系统自带 TTS 引擎进行中文语音播报:
 *   - macOS:   say -v Ting-Ting (系统中文语音)
 *   - Windows: System.Speech (Microsoft Huihui Desktop)
 *   - Linux:   espeak-ng -v zh 或 festival
 */

'use strict';

const { execSync } = require('child_process');
const { PLATFORM, voiceCommand } = require('./platform');
const { readConfig, writeConfig } = require('./config');

/** 各种事件对应的中文语音播报内容 */
const VOICE_MESSAGES = {
  Stop: {
    zh: '任务完成，请查看结果',
    en: 'Task completed, please check the result'
  },
  idle_prompt: {
    zh: 'AI 助手正在等待您的输入',
    en: 'AI assistant is waiting for your input'
  },
  permission_prompt: {
    zh: 'AI 助手需要您的授权',
    en: 'AI assistant needs your permission'
  },
  auth_success: {
    zh: '认证成功',
    en: 'Authentication successful'
  },
  elicitation_dialog: {
    zh: '工具需要您的输入',
    en: 'Tool requires your input'
  },
  SubagentStart: {
    zh: '子代理任务已开始',
    en: 'Subagent task started'
  },
  SubagentStop: {
    zh: '子代理任务已完成',
    en: 'Subagent task completed'
  },
  TeammateIdle: {
    zh: '队友正在等待下一步指令',
    en: 'Teammate is waiting for next instruction'
  },
  TaskCreated: {
    zh: '新任务已创建',
    en: 'New task created'
  },
  TaskCompleted: {
    zh: '任务已完成',
    en: 'Task completed'
  },
  test: {
    zh: '这是来自 Code Notify 中文版的测试通知',
    en: 'This is a test notification from Code Notify Chinese Edition'
  },
  welcome: {
    zh: 'Code Notify 中文版已启用，您将收到中文桌面通知',
    en: 'Code Notify Chinese Edition is now enabled'
  }
};

/** 获取指定事件类型的语音消息 */
function getVoiceMessage(eventType, lang) {
  const msg = VOICE_MESSAGES[eventType];
  if (!msg) return eventType;
  return msg[lang] || msg.zh;
}

/** 检查语音播报是否启用 */
function isVoiceEnabled() {
  const config = readConfig();
  return config.voice.enabled === true;
}

/** 启用语音播报 */
function enableVoice() {
  writeConfig({ voice: { enabled: true } });
}

/** 禁用语音播报 */
function disableVoice() {
  writeConfig({ voice: { enabled: false } });
}

/** 切换语音播报 */
function toggleVoice() {
  const config = readConfig();
  const newState = !config.voice.enabled;
  writeConfig({ voice: { enabled: newState } });
  return newState;
}

/** 设置语音语言 */
function setVoiceLanguage(lang) {
  if (!['zh-CN', 'en'].includes(lang)) {
    throw new Error(`不支持的语言: ${lang}。支持: zh-CN, en`);
  }
  writeConfig({ voice: { language: lang } });
}

/** 播报中文语音 */
function speak(eventType, options = {}) {
  if (!isVoiceEnabled() && !options.force) return;

  const config = readConfig();
  const lang = options.lang || config.voice.language || 'zh-CN';
  const langKey = lang === 'zh-CN' ? 'zh' : 'en';
  const text = options.text || getVoiceMessage(eventType, langKey);

  try {
    const cmd = voiceCommand(text);
    execSync(cmd, { stdio: 'ignore', timeout: 15000 });
  } catch (_) {
    // 语音播报失败不影响通知
  }
}

/** 检查系统是否支持中文语音 */
function checkVoiceSupport() {
  const support = { supported: false, voices: [] };

  try {
    switch (PLATFORM) {
      case 'darwin': {
        const output = execSync('say -v ?', { encoding: 'utf-8', timeout: 5000 });
        const zhVoices = output.split('\n')
          .filter(line => line.includes('zh') || line.includes('Ting-Ting'))
          .map(line => line.trim());
        support.supported = zhVoices.length > 0;
        support.voices = zhVoices;
        break;
      }
      case 'win32': {
        const result = execSync(
          'powershell -NoProfile -Command "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }"',
          { encoding: 'utf-8', timeout: 5000 }
        );
        const zhVoices = result.split('\n')
          .filter(line => line.toLowerCase().includes('hui') || line.toLowerCase().includes('chinese'))
          .map(line => line.trim());
        support.supported = zhVoices.length > 0;
        support.voices = zhVoices;
        break;
      }
      case 'linux': {
        try {
          execSync('which espeak-ng', { stdio: 'ignore', timeout: 3000 });
          support.supported = true;
          support.voices.push('espeak-ng -v zh');
        } catch (_) { /* ignore */ }
        try {
          execSync('which festival', { stdio: 'ignore', timeout: 3000 });
          support.supported = true;
          support.voices.push('festival');
        } catch (_) { /* ignore */ }
        break;
      }
    }
  } catch (_) {
    // 检测失败
  }

  return support;
}

module.exports = {
  VOICE_MESSAGES,
  getVoiceMessage,
  isVoiceEnabled,
  enableVoice,
  disableVoice,
  toggleVoice,
  setVoiceLanguage,
  speak,
  checkVoiceSupport
};
